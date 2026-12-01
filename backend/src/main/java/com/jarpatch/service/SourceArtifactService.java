package com.jarpatch.service;

import com.jarpatch.common.JarPatchConstants;
import com.jarpatch.model.ProjectRecord;
import com.jarpatch.repository.CompiledArtifactRepository;
import com.jarpatch.repository.CompiledArtifactRepository.SourceArtifact;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;

/**
 * 为编辑过的反编译源码规划 class 的新增、替换、删除和恢复。
 * 编译与保存均在项目锁内使用同一规划器，原始归档和独立目录补丁提供撤回基线。
 *
 * @author 黄杰
 */
@Service
class SourceArtifactService {
    private static final String CLASS = ".class";
    private static final String JAVA = ".java";
    private final WorkspaceService workspace;
    private final CompileArtifactCommitter committer;
    private final CompiledArtifactRepository artifacts;
    private final NestedArchiveReplacementService nestedArchives;

    /** 使用固定导入原件和已登记的覆盖记录准备可回滚的文件提交。 */
    SourceArtifactService(WorkspaceService workspace, CompileArtifactCommitter committer,
                          CompiledArtifactRepository artifacts, NestedArchiveReplacementService nestedArchives) {
        this.workspace = workspace;
        this.committer = committer;
        this.artifacts = artifacts;
        this.nestedArchives = nestedArchives;
    }

    /** 保存本次计划，调用方在文件提交成功后将归属与任务结果放入同一事务。 */
    record Plan(Map<String, Set<String>> removed, List<SourceArtifact> changes, Map<String, Path> nestedOriginals) { }

    /** 编译时补齐要删除的旧产物；撤回时将恢复字节放入同一套提交目录。 */
    Plan plan(ProjectRecord project, Map<String, List<String>> sources, Map<String, Path> outputs,
              Path staging, boolean restore) throws IOException {
        var plan = new Plan(new HashMap<>(), new ArrayList<>(), new HashMap<>());
        var previous = artifacts.sourceArtifacts(project.getId());
        var patched = new HashSet<>(artifacts.patchPaths(project.getId()));
        Path original = workspace.projectRoot(project).resolve(JarPatchConstants.WORKSPACE_ORIGINAL_DIR)
                .resolve(Path.of(project.getOriginalPath()).getFileName());
        try (ZipFile outer = new ZipFile(original.toFile())) {
            for (var group : sources.entrySet()) {
                String target = group.getKey();
                Path output = outputs.get(target);
                if (JarPatchConstants.COMPILE_TARGET_MAIN.equals(target)) {
                    prepareGroup(project, target, group.getValue(), output, restore, previous, patched, plan,
                            outer, null, CompileService.mainArchivePrefix(project));
                } else {
                    Path nestedOriginal = Files.createTempFile(staging, "original-", ".jar");
                    Path approved = nestedArchives.approvedSnapshot(project, target);
                    if (approved != null) {
                        Files.copy(approved, nestedOriginal, StandardCopyOption.REPLACE_EXISTING);
                    } else {
                        ZipEntry entry = outer.getEntry(target);
                        if (entry == null) {
                            throw new IOException("原始归档中缺少 " + target);
                        }
                        try (var input = outer.getInputStream(entry)) {
                            Files.copy(input, nestedOriginal, StandardCopyOption.REPLACE_EXISTING);
                        }
                    }
                    if (restore) {
                        plan.nestedOriginals().put(target, nestedOriginal);
                    }
                    try (ZipFile originalZip = new ZipFile(nestedOriginal.toFile());
                         ZipFile current = new ZipFile(workspace.resolveExtracted(project, target).toFile())) {
                        prepareGroup(project, target, group.getValue(), output, restore, previous, patched, plan,
                                originalZip, current, "");
                    }
                }
            }
        }
        return plan;
    }

    /** 所有条目均恢复时再还原嵌套 JAR 原件，保留其签名所依赖的精确归档字节。 */
    void restoreOriginalContainers(ProjectRecord project, Plan plan) throws IOException {
        for (var entry : plan.nestedOriginals().entrySet()) {
            Path current = workspace.resolveExtracted(project, entry.getKey());
            boolean identical;
            try (ZipFile original = new ZipFile(entry.getValue().toFile());
                 ZipFile live = new ZipFile(current.toFile())) {
                identical = original.size() == live.size() && original.stream().allMatch(item ->
                        ExportValidationService.sameEntry(item, live.getEntry(item.getName())));
            }
            if (identical) {
                Files.move(entry.getValue(), current, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
            }
        }
    }

    /** 仅检查选中源码所在包。独立反编译文件优先拥有自己的同名 class。 */
    private void prepareGroup(ProjectRecord project, String target, List<String> sources, Path output,
                              boolean restore, Map<String, SourceArtifact> previous, Set<String> patched,
                              Plan plan, ZipFile original, ZipFile current, String prefix) throws IOException {
        Map<String, String> owners = new LinkedHashMap<>();
        Set<String> packages = new HashSet<>();
        for (String source : sources) {
            String entry = JavaVersionService.resolveClassEntry(target, source);
            owners.put(entry, source);
            packages.add(packagePath(entry));
        }
        String sourceRoot = JarPatchConstants.TREE_SOURCE_PREFIX + (current == null ? ""
                : JarPatchConstants.SOURCE_NESTED_JAR_DIR + "/" + target + "/");
        String artifactPrefix = current == null ? prefix : target + JarPatchConstants.ARCHIVE_ENTRY_SEPARATOR;
        Map<String, Path> emitted = new LinkedHashMap<>();
        for (Path path : committer.collectClassFiles(output)) {
            emitted.put(PatchDirectoryPlanner.entryPath(output, path), path);
        }
        Set<String> candidates = new HashSet<>(emitted.keySet());
        Set<String> sourceSet = Set.copyOf(sources);
        for (SourceArtifact row : previous.values()) {
            if (sourceSet.contains(row.source())) {
                candidates.add(row.path().substring(artifactPrefix.length()));
            }
        }
        Path root = committer.classRoot(project);
        collectCurrentEntries(root, current, packages, candidates);

        for (String name : candidates) {
            Path local = output.resolve(name).normalize();
            if (!local.startsWith(output) || !output.relativize(local).toString().replace('\\', '/').equals(name)) {
                throw new IOException("非法 class 条目：" + name);
            }
            String artifact = artifactPrefix + name;
            SourceArtifact row = previous.get(artifact);
            String source = owners.get(name);
            boolean standalone = source == null && Files.isRegularFile(workspace.resolveBaseline(project,
                    sourceRoot + name.substring(0, name.length() - CLASS.length()) + JAVA));
            if (standalone && !emitted.containsKey(name)) {
                continue;
            }
            Path builtFile = emitted.get(name);
            byte[] built = builtFile == null ? null : Files.readAllBytes(builtFile);
            byte[] live = current == null ? readFile(root.resolve(name)) : readEntry(current, name);
            if (source == null && row != null && sourceSet.contains(row.source())) {
                source = row.source();
            }
            if (source == null && (built != null || live != null)) {
                source = owners.get(CompileService.sourceClassEntry(name, built != null ? built : live));
            }
            if (built != null && (source == null || standalone || !packages.contains(packagePath(name)))) {
                throw new IOException("新产物与其他源码冲突或找不到归属：" + artifact);
            }
            if (source == null || row != null && !source.equals(row.source())) {
                if (built != null) {
                    throw new IOException("产物已归属其他源码：" + artifact);
                }
                continue;
            }
            if (patched.contains(artifact) && row == null && built == null) {
                continue;
            }
            byte[] base;
            if (row != null) {
                base = row.original();
            } else if (patched.contains(artifact)) {
                base = live;
            } else {
                base = readEntry(original, prefix + name);
            }
            byte[] desired = restore ? base : built;
            if (desired == null && live != null) {
                plan.removed().computeIfAbsent(target, ignored -> new HashSet<>()).add(name);
            } else if (restore && desired != null && !Arrays.equals(live, desired)) {
                Files.createDirectories(local.getParent());
                Files.write(local, desired);
            }
            if (!restore && (built != null || base != null)) {
                plan.changes().add(new SourceArtifact(artifact, source, base,
                        built == null ? null : FileContentService.sha256(built)));
            }
        }
        if (!restore && !emitted.keySet().containsAll(owners.keySet())) {
            throw new IOException("源码未生成预期的同名 class，请检查包名和类名：" + sources);
        }
    }

    /** 收集本批源码所在包中的现存 class，借助字节码确认归属后才会删除。 */
    private void collectCurrentEntries(Path root, ZipFile current, Set<String> packages, Set<String> candidates)
            throws IOException {
        if (current == null) {
            for (String pkg : packages) {
                Path dir = root.resolve(pkg);
                if (Files.isDirectory(dir)) {
                    try (var files = Files.list(dir)) {
                        files.filter(Files::isRegularFile).map(path -> pkg + path.getFileName())
                                .filter(name -> name.endsWith(CLASS)).forEach(candidates::add);
                    }
                }
            }
        } else {
            current.stream().map(ZipEntry::getName).filter(name -> name.endsWith(CLASS)
                    && packages.contains(packagePath(name))).forEach(candidates::add);
        }
    }

    /** 提取带末尾分隔符的包路径，默认包返回空字符串。 */
    private static String packagePath(String name) {
        return name.substring(0, name.lastIndexOf('/') + 1);
    }

    /** 返回现存主 class 字节，新增条目使用 null 表示。 */
    private static byte[] readFile(Path path) throws IOException {
        return Files.isRegularFile(path) ? Files.readAllBytes(path) : null;
    }

    /** 读取指定归档条目，区分不存在与零长度。 */
    private static byte[] readEntry(ZipFile zip, String name) throws IOException {
        ZipEntry entry = zip.getEntry(name);
        if (entry == null) {
            return null;
        }
        try (InputStream input = zip.getInputStream(entry)) {
            return input.readAllBytes();
        }
    }
}
