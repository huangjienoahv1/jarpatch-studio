package com.jarpatch.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.jarpatch.common.ApiResponse;
import com.jarpatch.common.JarPatchConstants;
import com.jarpatch.model.ProjectRecord;
import com.jarpatch.repository.CompiledArtifactRepository;
import com.jarpatch.repository.FileChangeRepository;
import org.objectweb.asm.ClassReader;
import org.objectweb.asm.tree.ClassNode;
import org.objectweb.asm.tree.analysis.Analyzer;
import org.objectweb.asm.tree.analysis.AnalyzerException;
import org.objectweb.asm.tree.analysis.BasicVerifier;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Properties;
import java.util.Set;
import java.util.UUID;

/**
 * 受本机认证和项目锁保护的字节码工作台。候选只在确认应用后通过目录补丁事务提交。
 * @author 黄杰
 */
@RestController
public record BytecodeWorkbench(ProjectService projects, WorkspaceService workspace, CompileArtifactCommitter committer,
                                ProjectOperationLockService locks, PatchDirectoryService patches,
                                CandidateCompiler compiler, ObjectMapper json, CompiledArtifactRepository artifacts,
                                FileContentService files, FileChangeRepository fileChanges) {
    private static final String ABSENT = "absent";
    private static final String RESOURCE = "jarpatch-resource-v2";
    private static final String FORMAT = "jarpatch-class-v1";
    private static final int MAX_ENTRIES = 1000;
    private static final int MAX_TOTAL = 8 * 1024 * 1024;

    /** 分开处理预览、文件导出与实际提交。 */
    enum Action { CLASSES, SEARCH, INSPECT, MISSING, CFR, VINEFLOWER, DIFF, METHOD, COMPILE, ASSIST, REVIEW, EXPORT, APPLY, SNAPSHOT, BUNDLE, PATCHES, CALLERS, CALLEES, GRADE, JAVA_BODY, RESTORE_METHOD, REVIEW_BATCH, APPLY_BATCH, ROLLBACK }
    /** 指定目标版本、待编译文字或待复核补丁。 */
    record Request(Action action, BytecodeCatalog.Key key, String text, String method, String hash, Patch patch, List<Patch> batch) {}
    /** 类补丁按归档与类名定位，资源补丁使用可编辑文件树路径及原编码。 */
    record Patch(String format, BytecodeCatalog.Key key, String before, String after, byte[] data, List<String> stubs, String resource, String encoding) {}

    /** 锁内重新确认项目及输入，避免分析期间混入不同批次的 class。 */
    @PostMapping("/api/projects/{id}/bytecode")
    public ApiResponse<Object> execute(@PathVariable("id") String id, @RequestBody Request request,
            @RequestHeader(value = "X-Task-Id", required = false) String taskId) throws IOException, InterruptedException {
        return ApiResponse.success(locks.runExclusive(id, () -> process(requireProject(id), request, taskId)));
    }

    /** 取得锁后再次读取项目以排除已清理工作区。 */
    private ProjectRecord requireProject(String id) {
        var project = projects.findById(id).orElseThrow(() -> new IllegalArgumentException(JarPatchConstants.MESSAGE_PROJECT_NOT_FOUND));
        if (project.getWorkspaceCleanedAt() != null) throw new IllegalStateException(JarPatchConstants.MESSAGE_WORKSPACE_ALREADY_CLEANED);
        return project;
    }

    /** 检索工作区或处理一个明确的归档目标，临时编译目录在操作结束时释放。 */
    private Object process(ProjectRecord project, Request r, String taskId) throws IOException, InterruptedException {
        Path root = workspace.extractedDir(project);
        Path classes = committer.classRoot(project);
        Path original = workspace.projectRoot(project).resolve(JarPatchConstants.WORKSPACE_ORIGINAL_DIR)
                .resolve(Path.of(project.getOriginalPath()).getFileName());
        var catalog = new BytecodeCatalog(root, classes, original);
        if (r.action == Action.CLASSES || r.action == Action.SEARCH) {
            return catalog.search(r.text == null ? "" : r.text.strip(), r.action == Action.SEARCH);
        }
        if (r.action == Action.PATCHES) {
            var versions = artifacts.activePatchPaths(project.getId());
            return Map.of("versions", versions, "approval", committer.patchApproval(project, versions));
        }
        if (r.action == Action.BUNDLE) {
            String prefix = PatchDirectoryPlanner.entryPath(root, classes);
            if (!prefix.isEmpty()) prefix += "/";
            List<Patch> batch = new ArrayList<>();
            long total = 0;
            for (String path : artifacts.findCommittedPaths(project.getId())) {
                int split = path.indexOf(JarPatchConstants.ARCHIVE_ENTRY_SEPARATOR);
                String archive = split < 0 ? BytecodeCatalog.MAIN : path.substring(0, split);
                String entry = split < 0 ? path.substring(prefix.length()) : path.substring(split + JarPatchConstants.ARCHIVE_ENTRY_SEPARATOR.length());
                if (!entry.endsWith(".class")) throw new IOException("非 class 产物 " + path);
                var target = new BytecodeCatalog.Key(archive, entry.substring(0, entry.length() - 6));
                byte[] before = catalog.optional(target, true);
                byte[] after = catalog.read(target, false);
                if (Arrays.equals(before, after)) continue;
                total += after.length;
                if (total > MAX_TOTAL || batch.size() >= MAX_ENTRIES) throw new IOException("补丁超过 8 MB 或 1000 个类");
                batch.add(patch(target, before, after, List.of()));
            }
            var archives = fileChanges.archiveReplacements(project.getId());
            for (String path : fileChanges.findPaths(project.getId())) {
                if (archives.containsKey(path)) throw new IOException("补丁集不支持整包替换，请单独交付 " + path);
                if (!path.startsWith(JarPatchConstants.TREE_EXTRACTED_PREFIX) && !NestedXmlService.isEntryPath(path)) continue;
                var state = files.resourceState(project, path, fileChanges.findEncoding(project.getId(), path).orElse(null));
                if (Arrays.equals(state.baseline(), state.current())) continue;
                total += state.current().length;
                if (total > MAX_TOTAL || batch.size() >= MAX_ENTRIES) throw new IOException("补丁超过 8 MB 或 1000 项");
                batch.add(resource(path, state.encoding(), state.baseline(), state.current()));
            }
            if (batch.isEmpty()) throw new IOException("尚无已写回的类或资源差异");
            return save(project, batch, ".jpatch");
        }
        if (r.action == Action.REVIEW_BATCH || r.action == Action.APPLY_BATCH || r.action == Action.ROLLBACK) {
            return batch(project, catalog, r, taskId);
        }
        if (r.action == null) throw new IllegalArgumentException("请指定工作台操作");
        var key = r.key;
        if (key == null) throw new IllegalArgumentException("请先选择目标类");
        byte[] data = catalog.read(key, false);
        var node = BytecodeCatalog.parse(data);
        String hash = PatchDirectoryPlanner.digest(data);
        if (!node.name.equals(key.name())) throw new IOException("class 路径和内部名不一致");
        if (r.hash != null && !hash.equals(r.hash)) throw new IOException("目标已变化，请重新选择");
        if (r.action == Action.INSPECT || r.action == Action.SNAPSHOT) {
            var result = Map.of("key", key, "hash", hash, "members", BytecodeCatalog.members(node),
                    "references", BytecodeCatalog.references(node), "bytecode", BytecodeCatalog.trace(data));
            return r.action == Action.SNAPSHOT ? save(project, result, ".json") : result;
        }
        if (r.action == Action.CALLERS || r.action == Action.CALLEES) {
            return catalog.calls(key, r.method, r.action == Action.CALLERS);
        }
        if (r.action == Action.MISSING) {
            return compiler.missing(node, ArchiveService.classpath(root, classes));
        }
        if (r.action == Action.DIFF) {
            byte[] before = catalog.optional(key, true);
            if (before == null) return Map.of("original", "", "current", BytecodeCatalog.trace(data),
                    "changes", List.of("新增类 " + key.name()), "impact", List.of(),
                    "references", BytecodeCatalog.references(node), "stubs", List.of());
            return report(catalog, before, data, List.of());
        }
        if (r.action == Action.EXPORT && r.patch == null) {
            byte[] base = catalog.optional(key, true);
            return save(project, patch(key, base, data, List.of()), ".jpatch");
        }
        Path temp = Files.createTempDirectory("jarpatch-candidate-");
        try {
            Patch candidate = r.patch;
            String cp = ArchiveService.classpath(root, classes);
            if (r.action == Action.GRADE) {
                return List.of(compiler.grade(temp, node, data, cp, false), compiler.grade(temp, node, data, cp, true));
            }
            if (r.action == Action.JAVA_BODY || r.action == Action.RESTORE_METHOD) {
                var current = CandidateCompiler.complete(data);
                byte[] updated = r.action == Action.JAVA_BODY ? compiler.javaBody(temp, current, cp, r.method, r.text)
                        : compiler.transplant(current, CandidateCompiler.complete(catalog.read(key, true)), r.method);
                candidate = patch(key, data, updated, List.of());
            }
            if (r.action == Action.CFR || r.action == Action.VINEFLOWER || r.action == Action.COMPILE
                    || r.action == Action.ASSIST || r.action == Action.METHOD) {
                if (r.action == Action.CFR || r.action == Action.VINEFLOWER) {
                    return compiler.decompile(temp, node.name, data, cp, r.action == Action.VINEFLOWER);
                }
                List<String> stubs = new ArrayList<>();
                byte[] output = r.action == Action.METHOD ? compiler.method(data, cp, r.method, r.text)
                        : compiler.compile(temp, node, cp, r.text, r.action == Action.ASSIST, stubs);
                candidate = patch(key, data, output, stubs);
            }
            verify(candidate, key, data);
            if (r.action == Action.EXPORT) return save(project, candidate, ".jpatch");
            if (r.action == Action.APPLY) {
                // 单类应用通过目录补丁入口在实际写回前统一校验。
                return apply(project, temp, List.of(candidate), taskId);
            }
            var result = report(catalog, data, candidate.data, candidate.stubs);
            result.put("links", checkLinks(catalog, cp, List.of(candidate), List.of(data), List.of(), false));
            result.put("patch", candidate);
            return result;
        } finally {
            committer.deleteTree(temp);
        }
    }

    /** 将独立候选绑定到原始摘要，跨环境应用时要求逐字节相同的目标。 */
    private Patch patch(BytecodeCatalog.Key key, byte[] before, byte[] after, List<String> stubs) {
        return new Patch(FORMAT, key, digest(before), digest(after), after, stubs, null, null);
    }

    /** 不存在与空文件严格区分。 */
    private String digest(byte[] data) {
        return data == null ? ABSENT : PatchDirectoryPlanner.digest(data);
    }

    /** 将资源绑定到工作区树路径及原始字节。 */
    private Patch resource(String path, String encoding, byte[] before, byte[] after) {
        return new Patch(RESOURCE, null, digest(before), digest(after), after, List.of(), path, encoding);
    }

    /** 区分原有外部依赖与本次引入的错误，新增未解析引用禁止写回。 */
    private List<String> checkLinks(BytecodeCatalog catalog, String cp, List<Patch> items, List<byte[]> originals,
                                    List<Patch> withdrawals, boolean enforce) throws IOException {
        var validator = new PatchLinkValidator(cp);
        for (int i = 0; i < items.size(); i++) {
            var item = items.get(i);
            validator.add(item.key, originals.get(i), item.data);
        }
        for (var item : withdrawals) validator.add(item.key, item.data, null);
        return validator.verify(catalog, enforce, () -> { });
    }

    /** 检查单类补丁内容、版本、成员代码栈和目标摘要，不执行目标类。 */
    private void verify(Patch patch, BytecodeCatalog.Key key, byte[] current) throws IOException {
        if (patch == null || !FORMAT.equals(patch.format) || !key.equals(patch.key) || patch.data == null
                || patch.stubs == null || patch.data.length > BytecodeCatalog.MAX_CLASS || patch.data.length < 10
                || !digest(current).equals(patch.before)
                || !PatchDirectoryPlanner.digest(patch.data).equals(patch.after)
                || current != null && !Arrays.equals(current, 0, 8, patch.data, 0, 8)
                || !new ClassReader(patch.data).getClassName().equals(key.name())) {
            throw new IOException("补丁格式、目标、版本或摘要不一致");
        }
        ClassNode node = new ClassNode();
        new ClassReader(patch.data).accept(node, 0);
        for (var method : node.methods) {
            try {
                new Analyzer<>(new BasicVerifier()).analyze(node.name, method);
            } catch (AnalyzerException ex) {
                throw new IOException("方法栈检查失败 " + method.name + method.desc, ex);
            }
        }
    }

    /** 比较 JVM 签名和访问标志，保留重载差异。 */
    private List<String> changes(ClassNode oldNode, ClassNode newNode, Set<String> affected) {
        var oldMembers = BytecodeCatalog.members(oldNode);
        var newMembers = BytecodeCatalog.members(newNode);
        var changes = new ArrayList<String>();
        oldMembers.forEach((key, flags) -> {
            if (!flags.equals(newMembers.get(key))) {
                changes.add("移除或修饰符改变 " + key);
                if (!key.startsWith("class ")) affected.add(oldNode.name + "." + key);
            }
        });
        newMembers.keySet().stream().filter(k -> !oldMembers.containsKey(k)).forEach(k -> changes.add("新增 " + k));
        return changes;
    }

    /** 生成变更清单及可能受影响的静态调用点，避免把外部依赖推断当成运行验证。 */
    private Map<String, Object> report(BytecodeCatalog catalog, byte[] before, byte[] after, List<String> stubs)
            throws IOException {
        var oldNode = BytecodeCatalog.parse(before);
        var newNode = BytecodeCatalog.parse(after);
        var affected = new HashSet<String>();
        var changes = changes(oldNode, newNode, affected);
        var added = BytecodeCatalog.references(newNode);
        added.removeAll(new HashSet<>(BytecodeCatalog.references(oldNode)));
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("original", BytecodeCatalog.trace(before));
        result.put("current", BytecodeCatalog.trace(after));
        result.put("changes", changes);
        result.put("references", added);
        result.put("impact", catalog.impact(affected));
        result.put("stubs", stubs);
        return result;
    }

    /** 对整批文件复核基线，任一冲突即停止。逆向补丁以正向应用后的摘要为前置条件。 */
    private Object batch(ProjectRecord project, BytecodeCatalog catalog, Request request, String taskId)
            throws IOException, InterruptedException {
        if (request.batch == null || request.batch.isEmpty() || request.batch.size() > MAX_ENTRIES) {
            throw new IOException("请选择 1～1000 个补丁条目");
        }
        List<Patch> reverse = new ArrayList<>();
        List<String> summary = new ArrayList<>();
        var affected = new HashSet<String>();
        var seen = new HashSet<BytecodeCatalog.Key>();
        var resources = new LinkedHashMap<String, FileContentService.ResourceState>();
        var updates = new LinkedHashMap<String, byte[]>();
        var removed = new LinkedHashMap<String, Set<String>>();
        var staged = new ArrayList<Patch>();
        var checks = new ArrayList<Patch>();
        var withdrawals = new ArrayList<Patch>();
        var originals = new ArrayList<byte[]>();
        long total = 0;
        long reverseSize = 0;
        for (Patch item : request.batch) {
            if (item == null) throw new IOException("空补丁");
            total += item.data == null ? 0 : item.data.length;
            if (total > MAX_TOTAL) throw new IOException("补丁超过 8 MB");
            if (RESOURCE.equals(item.format)) {
                if (item.key != null || item.resource == null || item.data == null || resources.containsKey(item.resource)) {
                    throw new IOException("资源为空或重复");
                }
                var state = files.resourceState(project, item.resource, item.encoding);
                if (!digest(state.current()).equals(item.before) || !digest(item.data).equals(item.after)) {
                    throw new IOException("资源版本或摘要冲突 " + item.resource);
                }
                resources.put(item.resource, state);
                updates.put(item.resource, item.data);
                summary.add("资源 " + item.resource + "   " + item.before + " → " + item.after);
                if (request.action == Action.ROLLBACK) {
                    reverseSize += state.current().length;
                    reverse.add(resource(item.resource, state.encoding(), item.data, state.current()));
                }
            } else {
                if (item.key == null || !seen.add(item.key)) throw new IOException("目标为空或重复");
                byte[] current = catalog.optional(item.key, false);
                String archive = item.key.archive();
                String name = item.key.name() + ".class";
                String label = archive + "!" + name;
                if (item.data == null) {
                    boolean main = BytecodeCatalog.MAIN.equals(archive);
                    String path = (main ? CompileService.mainArchivePrefix(project)
                            : archive + JarPatchConstants.ARCHIVE_ENTRY_SEPARATOR) + name;
                    if (!FORMAT.equals(item.format) || !ABSENT.equals(item.after) || current == null
                            || !digest(current).equals(item.before) || catalog.optional(item.key, true) != null
                            || !artifacts.patchPaths(project.getId()).contains(path)
                            || artifacts.sourceArtifacts(project.getId()).containsKey(path)) {
                        throw new IOException("只能撤回补丁新增且未被源码接管的类 " + label);
                    }
                    removed.computeIfAbsent(main ? PatchDirectoryPlanner.MAIN : archive, k -> new HashSet<>()).add(name);
                    var withdrawal = patch(item.key, current, current, List.of());
                    staged.add(withdrawal);
                    withdrawals.add(withdrawal);
                    summary.add("撤回新增类 " + label);
                } else {
                    verify(item, item.key, current);
                    staged.add(item);
                    checks.add(item);
                    originals.add(current);
                    summary.add((current == null ? "新增 " : "替换 ") + label + "   " + item.before + " → " + item.after);
                    if (current != null) summary.addAll(changes(BytecodeCatalog.parse(current), BytecodeCatalog.parse(item.data), affected));
                    if (!item.stubs.isEmpty()) summary.add("外部依赖待确认 " + item.stubs);
                }
                if (request.action == Action.ROLLBACK) {
                    reverseSize += current == null ? 0 : current.length;
                    reverse.add(patch(item.key, item.data, current, List.of()));
                }
            }
            if (reverseSize > MAX_TOTAL) throw new IOException("逆向补丁超过 8 MB");
        }
        if (request.action == Action.ROLLBACK) return save(project, reverse, ".jpatch");
        Path temp = Files.createTempDirectory("jarpatch-batch-");
        try {
            String confirmation = null;
            if (!staged.isEmpty()) {
                stage(temp, staged);
                confirmation = checkTargets(project, temp);
                String cp = ArchiveService.classpath(workspace.extractedDir(project), committer.classRoot(project));
                summary.addAll(checkLinks(catalog, cp, checks, originals, withdrawals, request.action == Action.APPLY_BATCH));
            }
            if (request.action == Action.REVIEW_BATCH) {
                for (String row : catalog.impact(affected)) summary.add("可能受影响 " + row);
                return summary;
            }
            return patches.applyMixed(project, temp, confirmation, taskId, removed, resources, updates, files);
        } finally {
            committer.deleteTree(temp);
        }
    }

    /** 目标目录与文件名全部由程序生成，补丁内容不参与本机路径拼接。 */
    private void stage(Path temp, List<Patch> batch) throws IOException {
        Properties targets = new Properties();
        for (int i = 0; i < batch.size(); i++) {
            Patch patch = batch.get(i);
            String folder = "target" + i;
            targets.setProperty(folder, patch.key.archive());
            Files.write(Files.createDirectory(temp.resolve(folder)).resolve("candidate.class"), patch.data);
        }
        try (var writer = Files.newBufferedWriter(temp.resolve(PatchDirectoryTargets.FILE_NAME))) {
            targets.store(writer, null);
        }
    }

    /** 在同一项目锁下检查签名、已编辑源码与多版本规则，返回当次确认摘要。 */
    private String checkTargets(ProjectRecord project, Path temp) throws IOException {
        var preview = patches.preview(project, temp.toString());
        if (!preview.applicable()) throw new IOException("补丁无法应用 " + preview.entries());
        return preview.confirmation();
    }

    /** 在可重入项目锁内交由目录补丁事务统一备份、写回和回滚。 */
    private Object apply(ProjectRecord project, Path temp, List<Patch> batch, String taskId) throws IOException, InterruptedException {
        stage(temp, batch);
        return patches.apply(project, temp.toString(), checkTargets(project, temp), taskId);
    }

    /** 将快照或候选写入独立文件，不覆盖现有交付物。 */
    private String save(ProjectRecord project, Object value, String suffix) throws IOException {
        Path folder = Files.createDirectories(workspace.exportDir(project));
        if (!folder.toRealPath().startsWith(workspace.projectRoot(project).toRealPath())) throw new IOException("导出目录越界");
        Path path = folder.resolve(UUID.randomUUID() + suffix);
        byte[] content = json.writeValueAsBytes(value);
        if (suffix.equals(".jpatch") && content.length > 12 * 1024 * 1024) throw new IOException("补丁文件超过 12 MB");
        Files.write(path, content, StandardOpenOption.CREATE_NEW);
        return path.toString();
    }
}
