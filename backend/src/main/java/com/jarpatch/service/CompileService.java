package com.jarpatch.service;

import com.jarpatch.common.JarPatchConstants;
import com.jarpatch.common.PackageType;
import com.jarpatch.model.JavaVersionInfo;
import com.jarpatch.model.JdkCompilerInfo;
import com.jarpatch.model.OperationResult;
import com.jarpatch.model.ProjectRecord;
import com.jarpatch.model.TaskRecord;
import com.jarpatch.repository.FileChangeRepository;
import com.jarpatch.repository.CompiledArtifactRepository;
import com.jarpatch.service.CompileProcessRunner.CompilationFailedException;
import com.jarpatch.service.DecompiledSourceRecovery.RecoveredSource;
import org.springframework.asm.ClassReader;
import org.springframework.asm.ClassVisitor;
import org.springframework.asm.Opcodes;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.BooleanSupplier;

/**
 * Java 修改文件严格编译与提交服务。
 * <p>
 * 编译入口来自 /api/projects/{id}/compile。服务从原始 class 读取目标 Java 版本，同版本且类名唯一的
 * 跨包修改可以一起编译。随后使用已验证 javac 和 --release 把所有
 * 产物写入本次 staging 目录；对可确认的反编译强转问题，仅使用修复副本复编。全部目标编译
 * 成功后才备份并统一写回 extracted，任一失败或
 * 取消都会恢复本次提交前文件。
 * </p>
 *
 * @author 黄杰
 */
@Service
public class CompileService {

    private static final String TASK_TYPE_COMPILE = "COMPILE";
    private static final String NESTED_JAR_SOURCE_PREFIX = JarPatchConstants.SOURCE_NESTED_JAR_DIR
            + JarPatchConstants.ZIP_SEPARATOR;
    private static final String NESTED_JAR_SOURCE_MARKER = "." + JarPatchConstants.JAR_EXTENSION
            + JarPatchConstants.ZIP_SEPARATOR;
    private static final String COMPILE_STAGING_PREFIX = ".staging-";
    private static final String INPUT_DIR = "inputs";
    private static final String OUTPUT_DIR = "outputs";
    private static final String BACKUP_DIR = "backup";
    private static final String RECOVERY_DIR = "recovery";
    private static final String JOINT_DIR = "joint";
    private static final String TARGET_OUTPUT_PREFIX = "target-";
    private static final String CLASS_SUFFIX = "." + JarPatchConstants.CLASS_EXTENSION;
    private static final String MESSAGE_RECOVER_TYPES = "编译副本修复已确认的反编译类型失真，重新编译";
    private static final String MESSAGE_RECOVERY_FAILED = "编译副本重试失败";
    private static final int MINIMUM_RELEASE_COMPILER_VERSION = 9;
    private static final String MESSAGE_COMPILE_START = "开始编译修改过的 Java 文件";
    private static final String MESSAGE_COMPILE_LOCATE_JAVAC = "定位并执行 javac -version";
    private static final String MESSAGE_JAVAC_RELEASE_REQUIRED = "当前 javac 不支持 --release，请配置 Java 9 或更高版本的完整 JDK";
    private static final String MESSAGE_COMPILE_ALL_TARGETS = "按原始 class 版本编译全部目标";
    private static final String MESSAGE_COMPILE_JOINT = "联合编译主包和嵌套 JAR 中同版本的修改源码";
    private static final String MESSAGE_COMPILE_PREPARE_COMMIT = "全部目标编译成功，准备统一提交";
    private static final String MESSAGE_COMPILE_COMPLETE = "编译完成";
    private static final String MESSAGE_COMPILE_SUCCESS = "编译完成，全部 class 已统一写入 extracted";
    private static final String MESSAGE_COMPILE_FAILED = "编译失败";
    private static final String MESSAGE_JAVAC_PREFIX = "javac ";
    private static final String MESSAGE_TARGET_JAVA_PREFIX = "，目标 Java ";
    private static final int PROGRESS_LOCATE_JAVAC = 15;
    private static final int PROGRESS_COMPILE_TARGETS = 30;
    private static final int PROGRESS_PREPARE_COMMIT = 75;

    private final SourceArtifactService sourceArtifacts;
    private final TransactionTemplate transaction;
    private final WorkspaceService workspaceService;
    private final FileChangeRepository fileChangeRepository;
    private final TaskService taskService;
    private final JdkService jdkService;
    private final JavaVersionService javaVersionService;
    private final CompiledArtifactRepository compiledArtifactRepository;
    private final ClockService clockService;
    private final CompileProcessRunner compileProcessRunner;
    private final DecompiledSourceRecovery decompiledSourceRecovery;
    private final CompileArtifactCommitter compileArtifactCommitter;
    private final ProjectOperationLockService projectOperationLockService;

    /**
     * 创建严格编译服务。
     *
     * @param workspaceService     工作区服务
     * @param fileChangeRepository 修改记录仓储
     * @param taskService          任务服务
     * @param jdkService           JDK 工具服务
     * @param javaVersionService   原 class 版本识别服务
     * @param compiledArtifactRepository 已提交编译产物仓储
     * @param clockService         时间服务
     * @param compileProcessRunner javac 子进程执行器
     * @param decompiledSourceRecovery 反编译源码副本修复服务
     * @param compileArtifactCommitter 编译产物提交与恢复服务
     * @param sourceArtifacts 规划本次要写回或清理的 class
     * @param transaction 产物记录与任务成功状态的提交事务
     * @param projectOperationLockService 项目级长操作互斥锁服务
     */
    public CompileService(WorkspaceService workspaceService,
                          FileChangeRepository fileChangeRepository,
                          TaskService taskService,
                          JdkService jdkService,
                          JavaVersionService javaVersionService,
                          CompiledArtifactRepository compiledArtifactRepository,
                          ClockService clockService,
                          CompileProcessRunner compileProcessRunner,
                          DecompiledSourceRecovery decompiledSourceRecovery,
                          CompileArtifactCommitter compileArtifactCommitter,
                          ProjectOperationLockService projectOperationLockService,
                          SourceArtifactService sourceArtifacts, TransactionTemplate transaction) {
        this.sourceArtifacts = sourceArtifacts;
        this.transaction = transaction;
        this.workspaceService = workspaceService;
        this.fileChangeRepository = fileChangeRepository;
        this.taskService = taskService;
        this.jdkService = jdkService;
        this.javaVersionService = javaVersionService;
        this.compiledArtifactRepository = compiledArtifactRepository;
        this.clockService = clockService;
        this.compileProcessRunner = compileProcessRunner;
        this.decompiledSourceRecovery = decompiledSourceRecovery;
        this.compileArtifactCommitter = compileArtifactCommitter;
        this.projectOperationLockService = projectOperationLockService;
    }

    /**
     * 在项目锁内冻结单轮 javac 输入，让记录的摘要与初编和修复重试使用的源码一致。
     * @param project 当前项目
     * @param paths 已登记的源码路径
     * @param inputRoot 当前编译任务的暂存目录，随任务清理
     * @return 原始输入字节的 SHA-256，成功提交时持久化
     * @throws IOException 复制源码失败时抛出
     */
    private Map<String, String> snapshotCompileInputs(ProjectRecord project, List<String> paths, Path inputRoot)
            throws IOException {
        Map<String, String> hashes = new LinkedHashMap<>();
        for (String path : paths) {
            if (!path.startsWith(JarPatchConstants.TREE_SOURCE_PREFIX)) {
                throw new IllegalArgumentException(JarPatchConstants.MESSAGE_FILE_OUT_OF_WORKSPACE);
            }
            String relative = path.substring(JarPatchConstants.TREE_SOURCE_PREFIX.length());
            Path source = workspaceService.resolveSource(project, relative);
            Path target = inputRoot.resolve(relative).normalize();
            if (!target.startsWith(inputRoot)) {
                throw new IllegalArgumentException(JarPatchConstants.MESSAGE_FILE_OUT_OF_WORKSPACE);
            }
            byte[] input = Files.readAllBytes(source);
            Files.createDirectories(target.getParent());
            Files.write(target, input);
            hashes.put(path, FileContentService.sha256(input));
        }
        return hashes;
    }

    /**
     * 编译已修改 Java 文件并提交 class。
     *
     * @param project 项目记录
     * @return 编译结果
     * @throws IOException          文件读写失败时抛出
     * @throws InterruptedException javac 被中断时抛出
     */
    public OperationResult compile(ProjectRecord project) throws IOException, InterruptedException {
        return compile(project, null);
    }

    /**
     * 编译已修改 Java 文件并以可回滚提交阶段统一写回。
     * <p>
     * 同一项目中需要稳定工作区的保存、分析、编译、导出和清理操作通过项目互斥锁串行执行，
     * 已有操作未结束时直接返回业务错误。
     * </p>
     *
     * @param project 项目记录
     * @param taskId  预创建任务 ID，可为空
     * @return 编译结果
     * @throws IOException          文件读写失败时抛出
     * @throws InterruptedException javac 被中断时抛出
     */
    public OperationResult compile(ProjectRecord project, String taskId) throws IOException, InterruptedException {
        return compile(project, taskId, null);
    }

    /** 将桌面端已确认的补丁版本带入项目锁，禁止旧源码静默覆盖后来写回的类。 */
    public OperationResult compile(ProjectRecord project, String taskId, String approval) throws IOException, InterruptedException {
        try {
            return projectOperationLockService.runExclusive(project.getId(), () -> compileWithinLock(project, taskId, approval));
        } catch (IllegalStateException exception) {
            // 锁拒绝发生在 prepare 之前，前端预创建任务仍是运行中；只有锁拒绝需要在此终结任务，
            // 操作内部的失败已在 compileWithinLock 的 catch 中标记，避免留下悬挂的运行中任务。
            if (JarPatchConstants.MESSAGE_PROJECT_OPERATION_IN_PROGRESS.equals(exception.getMessage())) {
                taskService.failRejectedTask(taskId, project.getId(), exception.getMessage());
            }
            throw exception;
        }
    }

    /**
     * 在项目互斥锁保护内执行编译流程，实际执行点覆盖定位 javac、分目标编译、备份与统一写回。
     *
     * @param project 项目记录
     * @param taskId  预创建任务 ID，可为空
     * @return 编译结果
     * @throws IOException          文件读写失败时抛出
     * @throws InterruptedException javac 被中断时抛出
     */
    private OperationResult compileWithinLock(ProjectRecord project, String taskId, String approval)
            throws IOException, InterruptedException {
        TaskRecord task = taskService.prepare(taskId, project.getId(), TASK_TYPE_COMPILE, MESSAGE_COMPILE_START);
        Path compileRunDir = null;
        CompileArtifactCommitter.CompileCommit compileCommit = null;
        boolean completed = false;
        boolean keepBackup = false;
        try {
            List<String> javaPaths = fileChangeRepository.findJavaPaths(project.getId());
            if (javaPaths.isEmpty()) {
                throw new IllegalStateException(JarPatchConstants.MESSAGE_NO_MODIFIED_JAVA);
            }

            taskService.running(task, PROGRESS_LOCATE_JAVAC, MESSAGE_COMPILE_LOCATE_JAVAC);
            JdkCompilerInfo compilerInfo = jdkService.findCompiler();
            if (compilerInfo.getFeatureVersion() < MINIMUM_RELEASE_COMPILER_VERSION) {
                throw new IllegalArgumentException(MESSAGE_JAVAC_RELEASE_REQUIRED);
            }

            compileRunDir = createCompileRunDirectory(project);
            Path inputRoot = compileRunDir.resolve(INPUT_DIR);
            Map<String, String> inputHashes = snapshotCompileInputs(project, javaPaths, inputRoot);
            Map<String, List<String>> pathsByTarget = groupJavaPathsByTarget(javaPaths);
            Map<String, Path> compiledOutputs = new LinkedHashMap<>();
            StringBuilder processOutput = new StringBuilder();
            String classpath = ArchiveService.classpath(workspaceService.extractedDir(project),
                    compileArtifactCommitter.classRoot(project));

            taskService.running(task, PROGRESS_COMPILE_TARGETS, MESSAGE_COMPILE_ALL_TARGETS);
            Map<String, Integer> targetReleases = new LinkedHashMap<>();
            for (Map.Entry<String, List<String>> entry : pathsByTarget.entrySet()) {
                taskService.ensureNotCancelled(task.getId());
                JavaVersionInfo targetVersion = javaVersionService.detectCompileTargetVersion(
                        project, entry.getKey(), entry.getValue());
                validateCompilerVersion(compilerInfo, targetVersion);
                targetReleases.put(entry.getKey(), targetVersion.getFeatureVersion());
            }
            if (canCompileTogether(pathsByTarget, targetReleases)) {
                taskService.running(task, PROGRESS_COMPILE_TARGETS, MESSAGE_COMPILE_JOINT);
                Path joint = compileRunDir.resolve(JOINT_DIR);
                CompiledTarget compiled = compileSources(project, task, inputRoot, pathsByTarget, compilerInfo.getJavacPath(),
                        targetReleases.values().iterator().next(), classpath, joint.resolve(OUTPUT_DIR),
                        joint.resolve(RECOVERY_DIR));
                processOutput.append(compiled.message());
                compiledOutputs.putAll(splitJointOutputs(pathsByTarget, compiled.output(), compileRunDir.resolve(OUTPUT_DIR)));
            } else {
                for (var entry : pathsByTarget.entrySet()) {
                    taskService.ensureNotCancelled(task.getId());
                    String target = entry.getKey();
                    String directoryName = compileArtifactCommitter.safeTargetName(target);
                    CompiledTarget compiled = compileSources(project, task, inputRoot, Map.of(target, entry.getValue()),
                            compilerInfo.getJavacPath(), targetReleases.get(target), classpath,
                            compileRunDir.resolve(OUTPUT_DIR).resolve(directoryName),
                            compileRunDir.resolve(RECOVERY_DIR).resolve(directoryName));
                    processOutput.append(compiled.message());
                    compiledOutputs.put(target, compiled.output());
                }
            }

            taskService.running(task, PROGRESS_PREPARE_COMMIT, MESSAGE_COMPILE_PREPARE_COMMIT);
            taskService.ensureNotCancelled(task.getId());
            var plan = sourceArtifacts.plan(project, pathsByTarget, compiledOutputs, compileRunDir, false);
            var patched = compiledArtifactRepository.activePatchPaths(project.getId());
            var protectedPaths = new HashSet<>(patched);
            var conflicts = collectArtifactPaths(project, compiledOutputs).stream().filter(protectedPaths::contains).toList();
            if (!conflicts.isEmpty() && !compileArtifactCommitter.patchApproval(project, patched).equals(approval)) {
                throw new IllegalStateException("编译将覆盖独立补丁，请重新确认 " + conflicts);
            }
            compileCommit = compileArtifactCommitter.prepare(
                    project, compiledOutputs, plan.removed(), compileRunDir.resolve(BACKUP_DIR));

            // 实际写回只发生在全部 javac 成功之后；提交异常或任务取消由 finally 恢复备份。
            compileArtifactCommitter.apply(project, compiledOutputs, plan.removed(), () -> taskService.isCancelled(task.getId()));
            List<String> compiledArtifacts = collectArtifactPaths(project, compiledOutputs);

            OperationResult result = new OperationResult();
            result.setTaskId(task.getId());
            result.setChangedFiles(javaPaths);
            result.setMessage(processOutput.isEmpty() ? MESSAGE_COMPILE_COMPLETE : processOutput.toString());
            transaction.executeWithoutResult(status -> {
                taskService.ensureNotCancelled(task.getId());
                compiledArtifactRepository.updateSourceArtifacts(project.getId(), javaPaths, plan.changes());
                compiledArtifactRepository.recordInputHashes(project.getId(), inputHashes);
                compiledArtifactRepository.replaceProjectArtifacts(project.getId(), compiledArtifacts, clockService.now());
                taskService.success(task, MESSAGE_COMPILE_SUCCESS);
            });
            completed = true;
            return result;
        } catch (IllegalStateException exception) {
            if (JarPatchConstants.MESSAGE_TASK_CANCELLED.equals(exception.getMessage())) {
                throw exception;
            }
            taskService.failed(task, MESSAGE_COMPILE_FAILED + JarPatchConstants.MESSAGE_DETAIL_SEPARATOR
                    + exception.getMessage());
            throw exception;
        } catch (RuntimeException | IOException | InterruptedException exception) {
            taskService.failed(task, MESSAGE_COMPILE_FAILED + JarPatchConstants.MESSAGE_DETAIL_SEPARATOR
                    + exception.getMessage());
            throw exception;
        } finally {
            if (!completed && compileCommit != null) {
                try {
                    compileArtifactCommitter.restore(compileCommit);
                } catch (IOException rollback) {
                    keepBackup = true;
                    throw new IOException("编译回滚失败，备份保留在 " + compileRunDir, rollback);
                }
            }
            if (compileRunDir != null && !keepBackup) {
                compileArtifactCommitter.deleteTree(compileRunDir);
            }
        }
    }

    /**
     * 校验 javac 能覆盖原 class 的目标 Java 版本。
     *
     * @param compilerInfo 已验证编译器
     * @param targetVersion 原 class 目标版本
     */
    private void validateCompilerVersion(JdkCompilerInfo compilerInfo, JavaVersionInfo targetVersion) {
        if (compilerInfo.getFeatureVersion() < targetVersion.getFeatureVersion()) {
            throw new IllegalArgumentException(JarPatchConstants.MESSAGE_JDK_VERSION_TOO_LOW
                    + JarPatchConstants.MESSAGE_DETAIL_SEPARATOR + MESSAGE_JAVAC_PREFIX
                    + compilerInfo.getFeatureVersion()
                    + MESSAGE_TARGET_JAVA_PREFIX + targetVersion.getFeatureVersion());
        }
    }

    /**
     * 创建本次编译独立 staging 目录。
     *
     * @param project 项目记录
     * @return 编译 staging 目录
     * @throws IOException 创建失败时抛出
     */
    private Path createCompileRunDirectory(ProjectRecord project) throws IOException {
        Path runDir = workspaceService.compiledDir(project).resolve(COMPILE_STAGING_PREFIX + UUID.randomUUID()).normalize();
        Files.createDirectories(runDir.resolve(OUTPUT_DIR));
        return runDir;
    }

    /**
     * 编译同一 Java 版本的源码。反编译修复仍按原归属验证，合并修复副本后复编一次。
     *
     * @param project 当前项目
     * @param task 编译任务，接收修复行号并提供取消检查
     * @param inputRoot 本次编译的不可变输入目录
     * @param pathsByTarget 原归档目标和源码路径
     * @param javac 已选定的编译器
     * @param release 原 class 的 Java 版本
     * @param classpath 原包类目录和依赖
     * @param output 本组编译输出目录
     * @param recoveryDir 反编译修复暂存目录
     * @return 成功的产物目录和编译输出
     * @throws IOException 源码、编译进程或 staging 无法访问
     * @throws InterruptedException 等待 javac 时被中断
     */
    private CompiledTarget compileSources(ProjectRecord project, TaskRecord task, Path inputRoot, Map<String, List<String>> pathsByTarget,
                                          Path javac, int release, String classpath, Path output, Path recoveryDir)
            throws IOException, InterruptedException {
        Map<String, Map<String, Path>> targetSources = new LinkedHashMap<>();
        Map<String, Path> sources = new LinkedHashMap<>();
        for (var target : pathsByTarget.entrySet()) {
            Map<String, Path> group = new LinkedHashMap<>();
            for (String javaPath : target.getValue()) {
                if (!javaPath.startsWith(JarPatchConstants.TREE_SOURCE_PREFIX)) {
                    throw new IllegalArgumentException(JarPatchConstants.MESSAGE_FILE_OUT_OF_WORKSPACE);
                }
                String relativePath = javaPath.substring(JarPatchConstants.TREE_SOURCE_PREFIX.length());
                group.put(javaPath, inputRoot.resolve(relativePath));
            }
            targetSources.put(target.getKey(), group);
            sources.putAll(group);
        }

        Files.createDirectories(output);
        Path workDir = workspaceService.sourceDir(project);
        BooleanSupplier cancelled = () -> taskService.isCancelled(task.getId());
        boolean packageInfo = sources.values().stream().anyMatch(
                path -> PatchDirectoryPlanner.PACKAGE_INFO_SOURCE.equals(path.getFileName().toString()));
        List<String> command = compileProcessRunner.prepareCommand(javac, output, release, classpath,
                List.copyOf(sources.values()), null, packageInfo);
        try {
            return new CompiledTarget(output, compileProcessRunner.run(command, workDir, cancelled));
        } catch (CompilationFailedException original) {
            Map<Path, RecoveredSource> recovered = new LinkedHashMap<>();
            try {
                for (var target : targetSources.entrySet()) {
                    Path targetRecovery = recoveryDir.resolve(compileArtifactCommitter.safeTargetName(target.getKey()));
                    recovered.putAll(decompiledSourceRecovery.prepare(project, target.getKey(), mainArchivePrefix(project),
                            target.getValue(), original.getMessage(), classpath, targetRecovery,
                            () -> taskService.ensureNotCancelled(task.getId())));
                }
            } catch (IOException exception) {
                var failure = SourceCompilationException.from(original, original.getMessage() + MESSAGE_RECOVERY_FAILED
                        + JarPatchConstants.MESSAGE_DETAIL_SEPARATOR + exception.getMessage(), project, workspaceService, sources);
                failure.addSuppressed(exception);
                throw failure;
            }
            if (recovered.isEmpty()) {
                throw SourceCompilationException.from(original, original.getMessage(), project, workspaceService, sources);
            }

            List<Path> retrySources = new ArrayList<>();
            List<String> locations = new ArrayList<>();
            sources.forEach((name, source) -> {
                RecoveredSource replacement = recovered.get(source);
                if (replacement == null) {
                    retrySources.add(source);
                } else {
                    retrySources.add(replacement.path());
                    locations.add(name + JarPatchConstants.MESSAGE_DETAIL_SEPARATOR + replacement.lines());
                }
            });
            String recoveryMessage = MESSAGE_RECOVER_TYPES + JarPatchConstants.MESSAGE_DETAIL_SEPARATOR
                    + String.join(System.lineSeparator(), locations) + System.lineSeparator();
            taskService.running(task, PROGRESS_COMPILE_TARGETS, recoveryMessage);
            taskService.ensureNotCancelled(task.getId());
            Path retryOutput = Files.createDirectories(recoveryDir.resolve(OUTPUT_DIR));
            List<String> retryCommand = compileProcessRunner.prepareCommand(javac, retryOutput, release, classpath,
                    retrySources, null, packageInfo);
            try {
                return new CompiledTarget(retryOutput,
                        recoveryMessage + compileProcessRunner.run(retryCommand, workDir, cancelled));
            } catch (CompilationFailedException retry) {
                Map<String, Path> retryInputs = new LinkedHashMap<>();
                sources.forEach((name, source) -> retryInputs.put(name,
                        recovered.containsKey(source) ? recovered.get(source).path() : source));
                throw SourceCompilationException.from(retry, original.getMessage() + MESSAGE_RECOVERY_FAILED
                        + JarPatchConstants.MESSAGE_DETAIL_SEPARATOR + retry.getMessage(), project, workspaceService, retryInputs);
            }
        }
    }

    /** 同版本且输入类名称唯一时联合编译。重名或混合版本继续使用各归档独立编译。 */
    private boolean canCompileTogether(Map<String, List<String>> pathsByTarget, Map<String, Integer> targetReleases) {
        if (pathsByTarget.size() < 2 || targetReleases.values().stream().distinct().count() != 1) {
            return false;
        }
        Set<String> entries = new HashSet<>();
        for (var target : pathsByTarget.entrySet()) {
            for (String path : target.getValue()) {
                if (!entries.add(JavaVersionService.resolveClassEntry(target.getKey(), path))) {
                    return false;
                }
            }
        }
        return true;
    }

    /** 按原源码归属拆分联合输出。在同一事务准备写回之前拒绝无法定位的产物。 */
    private Map<String, Path> splitJointOutputs(Map<String, List<String>> pathsByTarget, Path output, Path destination)
            throws IOException {
        Map<String, Path> outputByTarget = new LinkedHashMap<>();
        Map<String, Path> outputByClass = new LinkedHashMap<>();
        for (var target : pathsByTarget.entrySet()) {
            Path targetOutput = Files.createTempDirectory(destination, TARGET_OUTPUT_PREFIX);
            outputByTarget.put(target.getKey(), targetOutput);
            for (String path : target.getValue()) {
                outputByClass.put(JavaVersionService.resolveClassEntry(target.getKey(), path), targetOutput);
            }
        }
        Set<String> emitted = new HashSet<>();
        for (Path file : compileArtifactCommitter.collectClassFiles(output)) {
            String name = PatchDirectoryPlanner.entryPath(output, file);
            Path target = outputByClass.get(name);
            if (target == null) {
                target = findJointOutputOwner(file, name, outputByClass);
            }
            if (target == null) {
                throw new IllegalArgumentException("无法确定联合编译产物的原归档：" + name);
            }
            Path targetFile = target.resolve(name);
            Files.createDirectories(targetFile.getParent());
            Files.move(file, targetFile);
            emitted.add(name);
        }
        for (String expected : outputByClass.keySet()) {
            if (!emitted.contains(expected)) {
                throw new IllegalArgumentException("源码没有生成对应的 class：" + expected);
            }
        }
        return outputByTarget;
    }

    /** 查阅 javac 写入的 SourceFile，定位内部类和同文件声明的其他类。 */
    private Path findJointOutputOwner(Path file, String name, Map<String, Path> outputByClass) throws IOException {
        return outputByClass.get(sourceClassEntry(name, Files.readAllBytes(file)));
    }

    /** 根据 class 内部名称和 SourceFile 确认同文件生成的内部类与次级类。 */
    static String sourceClassEntry(String name, byte[] bytes) {
        ClassReader reader = new ClassReader(bytes);
        if (!name.equals(reader.getClassName() + CLASS_SUFFIX)) {
            return null;
        }
        SourceNameVisitor source = new SourceNameVisitor(reader.getClassName());
        reader.accept(source, ClassReader.SKIP_CODE | ClassReader.SKIP_FRAMES);
        if (source.fileName == null || !source.fileName.endsWith("." + JarPatchConstants.JAVA_EXTENSION)) {
            return source.enclosingClassEntry();
        }
        int sourceSuffix = source.fileName.lastIndexOf('.');
        String location = name.substring(0, name.lastIndexOf('/') + 1)
                + source.fileName.substring(0, sourceSuffix) + CLASS_SUFFIX;
        return location;
    }

    /** 记录字节码标准属性中的源文件名。 */
    private static final class SourceNameVisitor extends ClassVisitor {
        private String fileName;

        private final String className;
        private final Map<String, String> enclosing = new LinkedHashMap<>();

        /** 记录 class 内名，用于无 SourceFile 的旧包。 */
        private SourceNameVisitor(String className) {
            super(Opcodes.ASM9);
            this.className = className;
        }

        /** 成员内部类由 InnerClasses 属性给出声明类。 */
        @Override
        public void visitInnerClass(String name, String outerName, String innerName, int access) {
            if (outerName != null) {
                enclosing.put(name, outerName);
            }
        }

        /** 局部或匿名类由 EnclosingMethod 属性给出声明类。 */
        @Override
        public void visitOuterClass(String owner, String name, String descriptor) {
            enclosing.put(className, owner);
        }

        /** 仅沿真实属性链追溯源码归属，检测到环或没有声明类时不推断。 */
        private String enclosingClassEntry() {
            String owner = className;
            Set<String> seen = new HashSet<>();
            while (enclosing.containsKey(owner)) {
                if (!seen.add(owner)) {
                    return null;
                }
                owner = enclosing.get(owner);
            }
            return owner.equals(className) ? null : owner + CLASS_SUFFIX;
        }

        /** 读取 javac 记录的原源码基本文件名。 */
        @Override
        public void visitSource(String source, String debug) {
            fileName = source;
        }
    }

    /** 标识本组通过编译的输出，供所有组成功后统一提交。 */
    private record CompiledTarget(Path output, String message) {
    }

    /**
     * 按主 classes 或嵌套 Jar 写回目标分组修改源码。
     *
     * @param javaPaths 修改源码路径
     * @return 保持原顺序的目标分组
     */
    private Map<String, List<String>> groupJavaPathsByTarget(List<String> javaPaths) {
        Map<String, List<String>> groupedPaths = new LinkedHashMap<>();
        for (String javaPath : javaPaths) {
            groupedPaths.computeIfAbsent(resolveCompileTarget(javaPath), key -> new ArrayList<>()).add(javaPath);
        }
        return groupedPaths;
    }

    /**
     * 解析源码对应的主 classes 或嵌套 Jar 目标。
     *
     * @param javaPath 修改源码路径
     * @return 编译目标标识
     */
    static String resolveCompileTarget(String javaPath) {
        if (javaPath == null || !javaPath.startsWith(JarPatchConstants.TREE_SOURCE_PREFIX)) {
            throw new IllegalArgumentException(JarPatchConstants.MESSAGE_FILE_OUT_OF_WORKSPACE);
        }
        String sourceRelativePath = javaPath.substring(JarPatchConstants.TREE_SOURCE_PREFIX.length());
        if (!sourceRelativePath.startsWith(NESTED_JAR_SOURCE_PREFIX)) {
            return JarPatchConstants.COMPILE_TARGET_MAIN;
        }
        String nestedRelativePath = sourceRelativePath.substring(NESTED_JAR_SOURCE_PREFIX.length());
        int markerIndex = nestedRelativePath.indexOf(NESTED_JAR_SOURCE_MARKER);
        if (markerIndex < 0) {
            throw new IllegalArgumentException(JarPatchConstants.MESSAGE_INVALID_NESTED_JAR_SOURCE_PATH);
        }
        return nestedRelativePath.substring(0, markerIndex + ("." + JarPatchConstants.JAR_EXTENSION).length());
    }

    /**
     * 把 staging class 文件转换为最终包内可校验的产物路径。
     *
     * @param project         项目记录
     * @param compiledOutputs 各目标编译输出
     * @return 主包条目或 nested.jar!/entry 格式的产物路径
     * @throws IOException 遍历编译输出失败时抛出
     */
    private List<String> collectArtifactPaths(ProjectRecord project,
                                              Map<String, Path> compiledOutputs) throws IOException {
        List<String> artifacts = new ArrayList<>();
        for (Map.Entry<String, Path> entry : compiledOutputs.entrySet()) {
            for (Path classFile : compileArtifactCommitter.collectClassFiles(entry.getValue())) {
                String classEntry = entry.getValue().relativize(classFile).toString().replace('\\', '/');
                if (JarPatchConstants.COMPILE_TARGET_MAIN.equals(entry.getKey())) {
                    artifacts.add(mainArchivePrefix(project) + classEntry);
                } else {
                    artifacts.add(entry.getKey() + JarPatchConstants.ARCHIVE_ENTRY_SEPARATOR + classEntry);
                }
            }
        }
        artifacts.sort(String::compareTo);
        return artifacts;
    }

    /**
     * 获取不同包类型的主 class 包内路径前缀。
     *
     * @param project 项目记录
     * @return 空字符串、BOOT-INF/classes/ 或 WEB-INF/classes/
     */
    static String mainArchivePrefix(ProjectRecord project) {
        if (PackageType.SPRING_BOOT_JAR.getCode().equals(project.getPackageType())) {
            return JarPatchConstants.SPRING_BOOT_CLASSES_DIR + JarPatchConstants.ZIP_SEPARATOR;
        }
        if (PackageType.WAR.getCode().equals(project.getPackageType())) {
            return JarPatchConstants.WAR_CLASSES_DIR + JarPatchConstants.ZIP_SEPARATOR;
        }
        return JarPatchConstants.EMPTY_TEXT;
    }

}
