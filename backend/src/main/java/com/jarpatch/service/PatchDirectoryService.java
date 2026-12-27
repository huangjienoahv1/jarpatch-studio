package com.jarpatch.service;

import com.jarpatch.common.JarPatchConstants;
import com.jarpatch.model.JdkCompilerInfo;
import com.jarpatch.model.OperationResult;
import com.jarpatch.model.PatchDirectoryPreview;
import com.jarpatch.model.ProjectRecord;
import com.jarpatch.model.TaskRecord;
import com.jarpatch.repository.CompiledArtifactRepository;
import com.jarpatch.service.PatchDirectoryPlanner.Input;
import com.jarpatch.service.PatchDirectoryPlanner.Plan;
import com.jarpatch.service.PatchDirectoryPlanner.Target;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * 应用已预览的本地类补丁。在项目操作锁内复核输入，将 javac 产物和现成 class 暂存后统一写回。
 * 产物清单与任务成功状态同时落库，失败或取消时由编译产物提交器恢复工作区。
 *
 * @author 黄杰
 */
@Service
public class PatchDirectoryService {

    private static final Logger LOGGER = LoggerFactory.getLogger(PatchDirectoryService.class);
    private static final String TASK_TYPE = "PATCH_DIRECTORY";
    private static final String MESSAGE_START = "开始应用补丁目录";
    private static final String MESSAGE_STAGE = "验证并暂存补丁文件";
    private static final String MESSAGE_COMPILE = "按目标类版本编译补丁源码";
    private static final String MESSAGE_COMPILE_LOMBOK = "检测到 Lombok，使用内置注解处理器编译补丁源码";
    private static final String MESSAGE_COMPILE_LIBRARIES = "使用本地补丁编译依赖，JAR 数量：";
    private static final String MESSAGE_JOINT_VERSION_CONFLICT = "分模块源码须使用相同目标 Java 版本，请按版本拆分或提供已编译的 class";
    private static final String MESSAGE_COMMIT = "校验成功，准备统一写回 class";
    private static final String MESSAGE_SUCCESS = "补丁已应用，点击「导出」生成新包";
    private static final String MESSAGE_FAILED = "应用补丁失败";
    private static final String STAGING_PREFIX = ".patch-directory-";
    private static final String LOMBOK_RESOURCE = "/patch-compiler/lombok.jar";
    private static final String LOMBOK_STAGING_CONFIG = "config.stopBubbling = true\n";
    private static final int MAX_LINK_WARNINGS = 10;
    private static final int PROGRESS_STAGE = 15;
    private static final int PROGRESS_COMPILE = 35;
    private static final int PROGRESS_COMMIT = 75;
    private static final int MINIMUM_RELEASE = 7;
    private static final int MINIMUM_COMPILER_RELEASE = 9;

    private final WorkspaceService workspaceService;
    private final ProjectOperationLockService projectOperationLockService;
    private final PatchDirectoryPlanner planner;
    private final CompileArtifactCommitter committer;
    private final CompiledArtifactRepository artifacts;
    private final TaskService taskService;
    private final JdkService jdkService;
    private final CompileProcessRunner compiler;
    private final ClockService clockService;
    private final TransactionTemplate transactionTemplate;

    /** 创建补丁目录服务，接入现有项目锁、编译、提交及任务记录。 */
    public PatchDirectoryService(WorkspaceService workspaceService,
                                 ProjectOperationLockService projectOperationLockService,
                                 PatchDirectoryPlanner planner, CompileArtifactCommitter committer,
                                 CompiledArtifactRepository artifacts, TaskService taskService,
                                 JdkService jdkService, CompileProcessRunner compiler,
                                 ClockService clockService, TransactionTemplate transactionTemplate) {
        this.workspaceService = workspaceService;
        this.projectOperationLockService = projectOperationLockService;
        this.planner = planner;
        this.committer = committer;
        this.artifacts = artifacts;
        this.taskService = taskService;
        this.jdkService = jdkService;
        this.compiler = compiler;
        this.clockService = clockService;
        this.transactionTemplate = transactionTemplate;
    }

    /**
     * 在同一项目锁下生成只读预览。
     *
     * @param project 已导入的包
     * @param directory 用户选择的本机目录
     * @return 匹配清单和确认标识
     */
    public PatchDirectoryPreview preview(ProjectRecord project, String directory) throws IOException {
        return projectOperationLockService.runExclusiveIo(project.getId(),
                () -> planner.inspect(project, directory, () -> { }).preview());
    }

    /**
     * 应用已确认的预览，将 class 提交到 extracted 并记录导出待校验条目。
     *
     * @param project 当前项目
     * @param directory 预览时用户选择的本机目录
     * @param confirmation 预览内容确认标识
     * @param taskId 预创建的可取消任务 ID
     * @return 成功写回的包内 class 清单
     */
    public OperationResult apply(ProjectRecord project, String directory, String confirmation, String taskId)
            throws IOException, InterruptedException {
        try {
            return projectOperationLockService.runExclusive(project.getId(),
                    () -> applyWithinLock(project, directory, confirmation, taskId));
        } catch (IllegalStateException exception) {
            if (JarPatchConstants.MESSAGE_PROJECT_OPERATION_IN_PROGRESS.equals(exception.getMessage())) {
                taskService.failRejectedTask(taskId, project.getId(), exception.getMessage());
            }
            throw exception;
        }
    }

    /** 重新匹配、暂存并编译全部输入，之后才允许写入工作区。 */
    private OperationResult applyWithinLock(ProjectRecord project, String directory, String confirmation,
                                            String taskId) throws IOException, InterruptedException {
        TaskRecord task = taskService.prepare(taskId, project.getId(), TASK_TYPE, MESSAGE_START);
        Path staging = null;
        boolean preserveBackup = false;
        try {
            taskService.running(task, PROGRESS_STAGE, MESSAGE_STAGE);
            Plan plan = planner.inspect(project, directory, () -> taskService.ensureNotCancelled(task.getId()));
            if (confirmation == null || !confirmation.equals(plan.preview().confirmation())) {
                throw new IllegalArgumentException(PatchDirectoryPlanner.MESSAGE_STALE);
            }
            staging = Files.createTempDirectory(workspaceService.compiledDir(project), STAGING_PREFIX);
            Map<String, TargetFiles> targets = stageFiles(staging, plan, task);
            List<Path> dependencies = plan.compilerInputs().stageDependencies(staging,
                    () -> taskService.ensureNotCancelled(task.getId()));
            compileSources(project, task, staging, targets, plan, dependencies);
            Map<String, Path> outputs = new LinkedHashMap<>();
            targets.forEach((name, target) -> outputs.put(name, target.output()));
            validateLinks(project, outputs, dependencies, task);
            List<String> paths = collectPaths(project, outputs);
            OperationResult result = new OperationResult();
            result.setTaskId(task.getId());
            result.setChangedFiles(paths);
            result.setMessage(MESSAGE_SUCCESS);

            taskService.running(task, PROGRESS_COMMIT, MESSAGE_COMMIT);
            var commit = committer.prepare(project, outputs, staging.resolve("backup"));
            try {
                committer.apply(project, outputs, () -> taskService.isCancelled(task.getId()));
                transactionTemplate.executeWithoutResult(status -> {
                    artifacts.addPatchArtifacts(project.getId(), paths, clockService.now());
                    taskService.success(task, MESSAGE_SUCCESS);
                });
            } catch (IOException | RuntimeException exception) {
                try {
                    committer.restore(commit);
                } catch (IOException | RuntimeException recoveryFailure) {
                    preserveBackup = true;
                    IOException failure = new IOException("补丁回滚失败，备份保留在 " + staging, recoveryFailure);
                    failure.addSuppressed(exception);
                    throw failure;
                }
                throw exception;
            }
            return result;
        } catch (IOException | InterruptedException | RuntimeException exception) {
            if (!taskService.isCancelled(task.getId())) {
                taskService.failed(task, MESSAGE_FAILED + JarPatchConstants.MESSAGE_DETAIL_SEPARATOR
                        + exception.getMessage());
            }
            throw exception;
        } finally {
            if (staging != null && !preserveBackup) {
                try {
                    committer.deleteTree(staging);
                } catch (IOException exception) {
                    LOGGER.warn("无法清理补丁暂存目录 {}", staging, exception);
                }
            }
        }
    }

    /** 复核所有暂存产物，覆盖直接导入的 class、javac 生成的内部类和同批跨模块引用。 */
    private void validateLinks(ProjectRecord project, Map<String, Path> outputs, List<Path> dependencies, TaskRecord task)
            throws IOException {
        Path root = workspaceService.extractedDir(project);
        Path classes = committer.classRoot(project);
        Path original = workspaceService.projectRoot(project).resolve(JarPatchConstants.WORKSPACE_ORIGINAL_DIR)
                .resolve(Path.of(project.getOriginalPath()).getFileName());
        var catalog = new BytecodeCatalog(root, classes, original);
        var cp = new ArrayList<String>();
        cp.add(ArchiveService.classpath(root, classes));
        dependencies.stream().map(Path::toString).forEach(cp::add);
        var validator = new PatchLinkValidator(String.join(File.pathSeparator, cp));
        Runnable checkCancelled = () -> taskService.ensureNotCancelled(task.getId());
        for (var group : outputs.entrySet()) {
            String archive = PatchDirectoryPlanner.MAIN.equals(group.getKey()) ? BytecodeCatalog.MAIN : group.getKey();
            for (Path file : committer.collectClassFiles(group.getValue())) {
                checkCancelled.run();
                String entry = PatchDirectoryPlanner.entryPath(group.getValue(), file);
                var key = new BytecodeCatalog.Key(archive, entry.substring(0, entry.length() - PatchDirectoryPlanner.CLASS_SUFFIX.length()));
                validator.add(key, catalog.optional(key, false), PatchDirectoryPlanner.readBounded(file));
            }
        }
        var warnings = validator.verify(catalog, true, checkCancelled);
        if (!warnings.isEmpty()) taskService.running(task, PROGRESS_COMMIT, "原有依赖问题共 " + warnings.size()
                + " 项：" + String.join("，", warnings.stream().limit(MAX_LINK_WARNINGS).toList()));
    }

    /** 混合补丁在工作台项目锁内复用目录规划器，统一备份 class、资源与 XML 所在子包。 */
    List<String> applyMixed(ProjectRecord project, Path directory, String confirmation, String taskId,
                            Map<String, Set<String>> removed, Map<String, FileContentService.ResourceState> resources,
                            Map<String, byte[]> updates, FileContentService files) throws IOException {
        var task = taskService.prepare(taskId, project.getId(), TASK_TYPE, MESSAGE_START);
        Path staging = null;
        boolean keep = false;
        try {
            staging = Files.createTempDirectory(workspaceService.compiledDir(project), STAGING_PREFIX);
            Map<String, Path> outputs = new LinkedHashMap<>();
            if (confirmation != null) {
                var plan = planner.inspect(project, directory.toString(), () -> taskService.ensureNotCancelled(task.getId()));
                if (!plan.preview().applicable() || !confirmation.equals(plan.preview().confirmation())) {
                    throw new IllegalArgumentException(PatchDirectoryPlanner.MESSAGE_STALE);
                }
                stageFiles(staging, plan, task).forEach((name, group) -> outputs.put(name, group.output()));
            }
            var deletes = new ArrayList<String>();
            for (var group : removed.entrySet()) {
                for (String entry : group.getValue()) {
                    Files.delete(outputs.get(group.getKey()).resolve(entry));
                    deletes.add((PatchDirectoryPlanner.MAIN.equals(group.getKey()) ? CompileService.mainArchivePrefix(project)
                            : group.getKey() + JarPatchConstants.ARCHIVE_ENTRY_SEPARATOR) + entry);
                }
            }
            List<String> paths = collectPaths(project, outputs);
            var backup = committer.prepare(project, outputs, removed, staging.resolve("backup"));
            int index = 0;
            for (var state : resources.values()) backup.include(state.file(), staging.resolve("resource-" + index++));
            try {
                committer.apply(project, outputs, removed, () -> taskService.isCancelled(task.getId()));
                transactionTemplate.executeWithoutResult(status -> {
                    artifacts.addPatchArtifacts(project.getId(), paths, clockService.now());
                    for (String path : deletes) artifacts.removeAddition(project.getId(), path);
                    for (var entry : resources.entrySet()) {
                        taskService.ensureNotCancelled(task.getId());
                        try {
                            files.writeResource(project, entry.getKey(), entry.getValue(), updates.get(entry.getKey()));
                        } catch (IOException failure) {
                            throw new UncheckedIOException(failure);
                        }
                    }
                    taskService.success(task, MESSAGE_SUCCESS);
                });
            } catch (RuntimeException | IOException failure) {
                try {
                    committer.restore(backup);
                } catch (RuntimeException | IOException recovery) {
                    keep = true;
                    recovery.addSuppressed(failure);
                    throw new IOException("混合补丁回滚失败，备份保留在 " + staging, recovery);
                }
                throw failure;
            }
            var result = new ArrayList<>(paths);
            result.addAll(deletes);
            result.addAll(resources.keySet());
            return result;
        } catch (RuntimeException | IOException failure) {
            if (!taskService.isCancelled(task.getId())) taskService.failed(task, MESSAGE_FAILED + " " + failure.getMessage());
            throw failure;
        } finally {
            if (!keep && staging != null) {
                try {
                    committer.deleteTree(staging);
                } catch (IOException failure) {
                    LOGGER.warn("无法清理混合补丁暂存目录 {}", staging, failure);
                }
            }
        }
    }

    /** 将预览文件按写回目标分组，暂存源码时保留 Lombok 配置所依赖的目录层级。 */
    private Map<String, TargetFiles> stageFiles(Path staging, Plan plan, TaskRecord task) throws IOException {
        Map<String, TargetFiles> groups = new LinkedHashMap<>();
        for (Map.Entry<Input, Target> match : plan.matches().entrySet()) {
            taskService.ensureNotCancelled(task.getId());
            Input input = match.getKey();
            Target target = match.getValue();
            TargetFiles group = groups.get(target.group());
            if (group == null) {
                Path groupDir = Files.createTempDirectory(staging, "target-");
                group = new TargetFiles(Files.createDirectory(groupDir.resolve("classes")),
                        groupDir.resolve("sources"), new LinkedHashMap<>());
                plan.compilerInputs().stageLombokConfigs(group.sources());
                groups.put(target.group(), group);
            }
            String entry = input.identity().entry();
            byte[] bytes = PatchDirectoryPlanner.readConfirmed(input);
            if (input.source()) {
                Path source = group.sources().resolve(plan.compilerInputs().sourceBase().relativize(input.path()));
                Files.createDirectories(source.getParent());
                Files.writeString(source, PatchDirectoryPlanner.sourceText(bytes));
                group.sourceTargets().put(entry, target.major());
            } else {
                Path output = group.output().resolve(entry);
                Files.createDirectories(output.getParent());
                Files.write(output, bytes);
            }
        }
        return groups;
    }

    /**
     * 在独立暂存区按目标版本编译。声明目标的补丁只调用一次 javac，允许同批源码互相引用。
     * 使用 Lombok 时显式加载应用内置的处理器。
     * 同批导入的 class 优先进入 classpath，显式编译依赖排列在原包之后。
     * 编译产物通过校验后才移到待提交目录。
     */
    private void compileSources(ProjectRecord project, TaskRecord task, Path staging, Map<String, TargetFiles> groups,
                                Plan plan, List<Path> dependencies)
            throws IOException, InterruptedException {
        if (groups.values().stream().allMatch(group -> group.sourceTargets().isEmpty())) {
            return;
        }
        taskService.running(task, PROGRESS_COMPILE, MESSAGE_COMPILE);
        JdkCompilerInfo javac = jdkService.findCompiler();
        Path extracted = workspaceService.extractedDir(project);
        String originalClasspath = ArchiveService.classpath(extracted, committer.classRoot(project));
        if (!dependencies.isEmpty()) {
            taskService.running(task, PROGRESS_COMPILE, MESSAGE_COMPILE_LIBRARIES + dependencies.size());
        }
        Path lombokJar = null;
        List<String> sourceGroups = groups.entrySet().stream().filter(entry -> !entry.getValue().sourceTargets().isEmpty())
                .map(Map.Entry::getKey).toList();
        List<List<String>> compileSets = plan.jointCompilation()
                ? List.of(sourceGroups) : sourceGroups.stream().map(List::of).toList();
        for (List<String> compileSet : compileSets) {
            taskService.ensureNotCancelled(task.getId());
            Map<String, SourceProduct> expected = new LinkedHashMap<>();
            List<Path> sources = new ArrayList<>();
            for (String target : compileSet) {
                TargetFiles group = groups.get(target);
                group.sourceTargets().forEach((entry, major) -> expected.put(entry, new SourceProduct(group.output(), major)));
                try (var stream = Files.walk(group.sources())) {
                    stream.filter(Files::isRegularFile)
                            .filter(path -> path.getFileName().toString().endsWith(PatchDirectoryPlanner.JAVA_SUFFIX))
                            .sorted().forEach(sources::add);
                }
            }
            List<Integer> classVersions = expected.values().stream().map(SourceProduct::major).distinct().toList();
            if (classVersions.size() != 1) {
                throw new IllegalArgumentException(plan.jointCompilation()
                        ? MESSAGE_JOINT_VERSION_CONFLICT : JarPatchConstants.MESSAGE_CLASS_VERSION_CONFLICT);
            }
            int release = PatchDirectoryPlanner.javaRelease(classVersions.get(0));
            if (release < MINIMUM_RELEASE || javac.getFeatureVersion() < Math.max(release, MINIMUM_COMPILER_RELEASE)) {
                throw new IllegalArgumentException("当前 JDK 无法按原包目标 Java " + release + " 编译");
            }
            boolean usesLombok = usesLombok(sources, task);
            if (usesLombok && lombokJar == null) {
                taskService.running(task, PROGRESS_COMPILE, MESSAGE_COMPILE_LOMBOK);
                lombokJar = stageLombok(staging);
            }
            List<String> classpath = new ArrayList<>();
            compileSet.forEach(target -> classpath.add(groups.get(target).output().toString()));
            groups.forEach((target, files) -> {
                if (!compileSet.contains(target)) {
                    classpath.add(files.output().toString());
                }
            });
            if (!plan.jointCompilation() && !PatchDirectoryPlanner.MAIN.equals(compileSet.get(0))) {
                classpath.add(workspaceService.resolveExtracted(project, compileSet.get(0)).toString());
            }
            classpath.add(originalClasspath);
            dependencies.stream().map(Path::toString).forEach(classpath::add);
            Path output = Files.createTempDirectory(staging, "javac-");
            boolean hasPackageInfo = sources.stream().anyMatch(
                    path -> PatchDirectoryPlanner.PACKAGE_INFO_SOURCE.equals(path.getFileName().toString()));
            List<String> command = compiler.prepareCommand(javac.getJavacPath(), output, release,
                    String.join(File.pathSeparator, classpath), sources, usesLombok ? lombokJar : null, hasPackageInfo);
            String compilerMessage = compiler.run(command, staging, () -> taskService.isCancelled(task.getId()));
            if (!compilerMessage.isBlank()) {
                taskService.running(task, PROGRESS_COMPILE, compilerMessage);
            }
            mergeSourceOutput(output, expected);
        }
    }

    /** 检查已验证并暂存的源码，避免读取用户在预览后另外修改的文件。 */
    private boolean usesLombok(List<Path> sources, TaskRecord task) throws IOException {
        for (Path source : sources) {
            taskService.ensureNotCancelled(task.getId());
            if (PatchDirectoryPlanner.usesLombok(Files.readString(source))) {
                return true;
            }
        }
        return false;
    }

    /** 提取应用内的处理器供本次 javac 使用，并阻止 Lombok 继承暂存区上层目录的配置。 */
    private Path stageLombok(Path staging) throws IOException {
        try (InputStream resource = PatchDirectoryService.class.getResourceAsStream(LOMBOK_RESOURCE)) {
            if (resource == null) {
                throw new IOException("当前安装包缺少内置 Lombok，请重新构建或安装 JarPatch Studio");
            }
            Path jar = staging.resolve("lombok.jar");
            Files.copy(resource, jar);
            Files.writeString(staging.resolve(PatchCompilationInputs.LOMBOK_CONFIG_FILE), LOMBOK_STAGING_CONFIG);
            return jar;
        }
    }

    /** 核对 javac 必须产出已确认的类，另外只接受该类所生成的内部 class。 */
    private void mergeSourceOutput(Path output, Map<String, SourceProduct> expectedProducts) throws IOException {
        Set<String> compiled = new LinkedHashSet<>();
        for (Path file : committer.collectClassFiles(output)) {
            var identity = PatchDirectoryPlanner.classIdentity(Files.readAllBytes(file));
            String entry = PatchDirectoryPlanner.entryPath(output, file);
            SourceProduct expected = expectedProducts.get(entry);
            if (expected == null) {
                expected = findSourceOwner(expectedProducts, entry);
            }
            if (!identity.entry().equals(entry) || expected == null || expected.major() != identity.major()) {
                throw new IllegalArgumentException("源码生成了预览范围以外或版本不符的 class：" + entry);
            }
            compiled.add(entry);
            Path target = expected.destination().resolve(entry);
            Files.createDirectories(target.getParent());
            Files.move(file, target);
        }
        for (String expected : expectedProducts.keySet()) {
            if (!compiled.contains(expected)) {
                throw new IllegalArgumentException("源码没有生成预览所对应的 class：" + expected);
            }
        }
    }

    /** 将编译生成的内部 class 归属到同包、已确认的源码。 */
    private SourceProduct findSourceOwner(Map<String, SourceProduct> expectedProducts, String entry) {
        for (int index = entry.lastIndexOf('$'); index > entry.lastIndexOf('/'); index = entry.lastIndexOf('$', index - 1)) {
            SourceProduct owner = expectedProducts.get(entry.substring(0, index) + PatchDirectoryPlanner.CLASS_SUFFIX);
            if (owner != null) {
                return owner;
            }
        }
        return null;
    }

    /** 计算待写回和导出校验的真实 class 路径，并检查主包目标的文件系统边界。 */
    private List<String> collectPaths(ProjectRecord project, Map<String, Path> outputs) throws IOException {
        Path extracted = workspaceService.extractedDir(project);
        Path root = committer.classRoot(project);
        Path realRoot = extracted.toRealPath();
        List<String> result = new ArrayList<>();
        for (Map.Entry<String, Path> target : outputs.entrySet()) {
            for (Path file : committer.collectClassFiles(target.getValue())) {
                String entry = PatchDirectoryPlanner.entryPath(target.getValue(), file);
                if (PatchDirectoryPlanner.MAIN.equals(target.getKey())) {
                    Path destination = root.resolve(entry);
                    String location = PatchDirectoryPlanner.entryPath(extracted, destination);
                    Path expected = realRoot.resolve(location);
                    if (!hasExpectedParent(destination.getParent(), realRoot, expected.getParent())
                            || Files.exists(destination, LinkOption.NOFOLLOW_LINKS)
                            && (!Files.isRegularFile(destination, LinkOption.NOFOLLOW_LINKS)
                            || !destination.toRealPath().toString().equals(expected.toString()))) {
                        throw new IllegalArgumentException("工作区实际路径与目标 class 不一致：" + location);
                    }
                    result.add(location);
                } else {
                    result.add(target.getKey() + JarPatchConstants.ARCHIVE_ENTRY_SEPARATOR + entry);
                }
            }
        }
        return result.stream().sorted().toList();
    }

    /** 新包路径允许尚未创建的目录，但已有的最近上级必须仍在预期的真实工作区位置。 */
    private boolean hasExpectedParent(Path parent, Path realRoot, Path expected) throws IOException {
        if (!expected.startsWith(realRoot)) {
            return false;
        }
        while (!Files.exists(parent, LinkOption.NOFOLLOW_LINKS)) {
            parent = parent.getParent();
            expected = expected.getParent();
        }
        return Files.isDirectory(parent, LinkOption.NOFOLLOW_LINKS) && parent.toRealPath().toString().equals(expected.toString());
    }

    /** 单一写回目标对应的独立暂存目录与源码预期版本。 */
    private record TargetFiles(Path output, Path sources, Map<String, Integer> sourceTargets) {
    }

    /** javac 产物的归属与预期字节码版本。 */
    private record SourceProduct(Path destination, int major) {
    }
}
