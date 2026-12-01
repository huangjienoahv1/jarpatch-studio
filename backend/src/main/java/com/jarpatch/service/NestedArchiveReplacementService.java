package com.jarpatch.service;

import com.jarpatch.common.FileKind;
import com.jarpatch.common.JarPatchConstants;
import com.jarpatch.model.ProjectRecord;
import com.jarpatch.repository.CompiledArtifactRepository;
import com.jarpatch.repository.FileChangeRepository;
import com.jarpatch.repository.ProjectRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.security.DigestInputStream;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;

/**
 * 预览、确认并替换主项目中的整个子包。确认的子包作为后续编辑和导出的归档基线，
 * 工作区文件与修改记录在同一项目锁内提交，失败时恢复之前的文件。
 *
 * @author 黄杰
 */
@Service
public class NestedArchiveReplacementService {

    private static final Logger LOGGER = LoggerFactory.getLogger(NestedArchiveReplacementService.class);
    private static final String SNAPSHOT_FOLDER = "nested-archives/";
    private static final String SOURCES_FOLDER = JarPatchConstants.SOURCE_NESTED_JAR_DIR + "/";
    private static final String JAR_SUFFIX = "." + JarPatchConstants.JAR_EXTENSION;
    private static final String MESSAGE_TARGET_INVALID = "替换目标必须是主包内已有的 JAR";
    private static final String MESSAGE_SOURCE_INVALID = "请选择可读取的 JAR 文件";
    private static final String MESSAGE_NO_MATCH = "主包没有同名子包。可从文件树选择目标后点击「替换」";
    private static final String MESSAGE_MULTIPLE_MATCHES = "主包有多个同名子包。请从文件树选择要替换的路径";
    private static final String MESSAGE_PREVIEW_STALE = "目标子包或替换文件在预览后发生变化，请重新预览";
    private static final String MESSAGE_SOURCE_EDITED = "目标子包存在已修改的反编译源码，请先保留或恢复这些改动";
    private static final String MESSAGE_SNAPSHOT_CHANGED = "已确认的替换子包基线缺失或发生变化";

    private final WorkspaceService workspace;
    private final ArchiveService archives;
    private final CompileArtifactCommitter committer;
    private final DecompilerService decompiler;
    private final ProjectOperationLockService operationLock;
    private final FileChangeRepository changes;
    private final CompiledArtifactRepository artifacts;
    private final ProjectRepository projects;
    private final ClockService clock;
    private final TransactionTemplate transactions;

    /**
     * 创建子包替换服务，复用项目锁、归档校验与文件修改记录。
     *
     * @param workspace 工作区路径服务
     * @param archives 归档结构校验
     * @param committer 编译工作区工具
     * @param decompiler 反编译服务
     * @param operationLock 项目操作锁
     * @param changes 文件修改记录
     * @param artifacts class 产物记录
     * @param projects 项目记录
     * @param clock 时间服务
     * @param transactions 文件记录提交事务
     */
    public NestedArchiveReplacementService(WorkspaceService workspace, ArchiveService archives,
                                           CompileArtifactCommitter committer, DecompilerService decompiler,
                                           ProjectOperationLockService operationLock, FileChangeRepository changes,
                                           CompiledArtifactRepository artifacts, ProjectRepository projects,
                                           ClockService clock, TransactionTemplate transactions) {
        this.workspace = workspace;
        this.archives = archives;
        this.committer = committer;
        this.decompiler = decompiler;
        this.operationLock = operationLock;
        this.changes = changes;
        this.artifacts = artifacts;
        this.projects = projects;
        this.clock = clock;
        this.transactions = transactions;
    }

    /** 目标树路径、本地替换文件和预览时确认的两个摘要。 */
    public record Request(String targetPath, String sourcePath, String expectedTargetHash, String expectedSourceHash) { }

    /** 返回确认窗口需要的目标、来源和摘要；已反编译的子包会在替换后刷新源码。 */
    public record Preview(String targetPath, String sourcePath, String expectedTargetHash, String expectedSourceHash,
                          long targetSize, long sourceSize, boolean refreshSources) { }

    /** 已校验的工作区目标及其在主包内的条目名。 */
    private record Target(String entry, Path archive, Path sources, Path baselineSources) { }

    /** 一项可回滚的工作区文件或目录替换。 */
    private record Install(Path staged, Path target, Path backup) { }

    /**
     * 预览指定子包或按本地文件名自动定位唯一同名子包，并获取两侧确认摘要。
     *
     * @param project 当前项目
     * @param request 本地来源，以及手动替换时指定的目标
     * @return 含确切目标路径的确认窗口数据
     * @throws IOException 读取或校验归档失败时抛出
     */
    public Preview preview(ProjectRecord project, Request request) throws IOException {
        return operationLock.runExclusiveIo(project.getId(), () -> {
            Path source = source(request.sourcePath());
            String targetPath = request.targetPath() == null
                    ? matchTargetPath(project, source.getFileName().toString())
                    : request.targetPath();
            Target target = target(project, targetPath);
            validateSources(project, target);
            archives.validateArchive(source);
            return new Preview(targetPath, source.toString(), archiveHash(target.archive()),
                    archiveHash(source), Files.size(target.archive()), Files.size(source), Files.isDirectory(target.sources()));
        });
    }

    /**
     * 确认后替换目标子包并更新与它关联的工作区状态。
     *
     * @param project 当前项目
     * @param request 包含预览摘要的用户确认
     * @return 是否实际写入了与当前不同的子包
     * @throws IOException 文件或归档无法读取、写入或恢复时抛出
     */
    public boolean replace(ProjectRecord project, Request request) throws IOException {
        return operationLock.runExclusiveIo(project.getId(), () -> replaceWithinLock(project, request));
    }

    /**
     * 查询项目已登记的整包替换，供差异、编译和导出复用。
     *
     * @param project 当前项目
     * @return 以文件树路径为键的整包替换记录
     */
    Map<String, FileChangeRepository.ArchiveReplacement> replacements(ProjectRecord project) {
        return changes.archiveReplacements(project.getId());
    }

    /**
     * 读取单个子包已确认的归档基线。
     *
     * @param project 当前项目
     * @param entry 子包在主包内的路径
     * @return 校验过的快照，未执行整包替换时返回 null
     * @throws IOException 快照读取失败时抛出
     */
    Path approvedSnapshot(ProjectRecord project, String entry) throws IOException {
        return approvedSnapshot(project, entry, replacements(project));
    }

    /**
     * 在调用方已读取替换记录时校验并解析归档基线。
     *
     * @param project 当前项目
     * @param entry 子包在主包内的路径
     * @param replacements 当前项目的替换记录
     * @return 校验过的快照，未执行整包替换时返回 null
     * @throws IOException 快照读取失败时抛出
     */
    Path approvedSnapshot(ProjectRecord project, String entry,
                          Map<String, FileChangeRepository.ArchiveReplacement> replacements) throws IOException {
        var replacement = replacements.get(JarPatchConstants.TREE_EXTRACTED_PREFIX + entry);
        if (replacement == null) {
            return null;
        }
        Path snapshot = workspace.resolveBaseline(project, SNAPSHOT_FOLDER + entry);
        if (!Files.isRegularFile(snapshot, LinkOption.NOFOLLOW_LINKS)
                || !Objects.equals(replacement.approvedHash(), archiveHash(snapshot))) {
            throw new IOException(MESSAGE_SNAPSHOT_CHANGED + JarPatchConstants.MESSAGE_DETAIL_SEPARATOR + entry);
        }
        return snapshot;
    }

    /**
     * 在项目锁内暂存所选归档、生成需要刷新的源码，再发布工作区文件及记录。
     *
     * @param project 当前项目
     * @param request 用户确认的路径与摘要
     * @return 是否写入了新归档
     * @throws IOException 暂存、反编译、发布或回滚失败时抛出
     */
    private boolean replaceWithinLock(ProjectRecord project, Request request) throws IOException {
        Target target = target(project, request.targetPath());
        Path source = source(request.sourcePath());
        validateSources(project, target);
        if (!Objects.equals(request.expectedTargetHash(), archiveHash(target.archive()))
                || !Objects.equals(request.expectedSourceHash(), archiveHash(source))) {
            throw new IllegalStateException(MESSAGE_PREVIEW_STALE);
        }
        if (request.expectedTargetHash().equals(request.expectedSourceHash())) {
            return false;
        }
        archives.validateArchive(source);
        String originalHash = originalHash(project, target.entry());
        Path staging = Files.createTempDirectory(workspace.compiledDir(project), ".replace-jar-");
        List<Install> published = new ArrayList<>();
        boolean keepRecovery = false;
        try {
            Path approved = Files.copy(source, staging.resolve("approved.jar"));
            if (!request.expectedSourceHash().equals(archiveHash(approved))) {
                throw new IllegalStateException(MESSAGE_PREVIEW_STALE);
            }
            archives.validateArchive(approved);
            Path working = Files.copy(approved, staging.resolve("working.jar"));
            List<Install> updates = new ArrayList<>();
            updates.add(new Install(working, target.archive(), staging.resolve("previous.jar")));
            updates.add(new Install(approved, workspace.resolveBaseline(project, SNAPSHOT_FOLDER + target.entry()),
                    staging.resolve("previous-approved.jar")));
            if (Files.isDirectory(target.sources())) {
                Path stagedSources = Files.createDirectory(staging.resolve("sources"));
                Path stagedBaseline = Files.createDirectory(staging.resolve("baseline"));
                String classpath = ArchiveService.classpath(workspace.extractedDir(project), committer.classRoot(project));
                decompiler.decompileArchive(approved, stagedSources, classpath, () -> false);
                copySources(stagedSources, stagedBaseline);
                updates.add(new Install(stagedSources, target.sources(), staging.resolve("previous-sources")));
                updates.add(new Install(stagedBaseline, target.baselineSources(), staging.resolve("previous-baseline")));
            }
            validateSources(project, target);
            if (!request.expectedTargetHash().equals(archiveHash(target.archive()))) {
                throw new IllegalStateException(MESSAGE_PREVIEW_STALE);
            }
            for (Install update : updates) {
                install(update, published);
            }
            transactions.executeWithoutResult(status -> record(project, target, request, originalHash));
            return true;
        } catch (IOException | RuntimeException failure) {
            try {
                for (int i = published.size() - 1; i >= 0; i--) {
                    restore(published.get(i));
                }
            } catch (IOException rollback) {
                keepRecovery = true;
                failure.addSuppressed(rollback);
                throw new IOException("替换子包回滚失败，恢复目录：" + staging, failure);
            }
            throw failure;
        } finally {
            if (!keepRecovery) {
                try {
                    committer.deleteTree(staging);
                } catch (IOException cleanup) {
                    LOGGER.warn("清理替换子包暂存目录失败：{}", staging, cleanup);
                }
            }
        }
    }

    /**
     * 安装暂存文件。文件直接原子覆盖，目录先移入备份再换入。
     *
     * @param update 待发布的文件或目录
     * @param published 按发布顺序保存回滚项
     * @throws IOException 备份或安装失败时抛出
     */
    private void install(Install update, List<Install> published) throws IOException {
        Files.createDirectories(update.target().getParent());
        if (Files.isDirectory(update.staged())) {
            if (Files.exists(update.target(), LinkOption.NOFOLLOW_LINKS)) {
                move(update.target(), update.backup());
            }
            published.add(update);
            move(update.staged(), update.target());
        } else {
            if (Files.exists(update.target(), LinkOption.NOFOLLOW_LINKS)) {
                Files.copy(update.target(), update.backup(), StandardCopyOption.COPY_ATTRIBUTES);
            }
            move(update.staged(), update.target());
            published.add(update);
        }
    }

    /**
     * 撤销一项已发布的文件或目录替换。
     *
     * @param update 待回滚的替换项
     * @throws IOException 恢复失败时抛出
     */
    private void restore(Install update) throws IOException {
        boolean hasBackup = Files.exists(update.backup(), LinkOption.NOFOLLOW_LINKS);
        if (!hasBackup || Files.isDirectory(update.backup(), LinkOption.NOFOLLOW_LINKS)) {
            if (Files.exists(update.target(), LinkOption.NOFOLLOW_LINKS)) {
                move(update.target(), update.staged());
            }
        }
        if (hasBackup) {
            move(update.backup(), update.target());
        }
    }

    /**
     * 提交本次整包替换，并清除已经被覆盖的旧子包 XML 和 class 记录。
     *
     * @param project 当前项目
     * @param target 已发布的子包
     * @param request 用户确认的替换信息
     * @param originalHash 主包导入时子包的摘要
     */
    private void record(ProjectRecord project, Target target, Request request, String originalHash) {
        String id = project.getId();
        String now = clock.now();
        for (String path : changes.findPaths(id)) {
            if (NestedXmlService.isEntryPath(path)
                    && target.entry().equals(NestedXmlService.archiveEntryName(path))) {
                changes.delete(id, path);
            }
        }
        artifacts.clearArchive(id, target.entry() + JarPatchConstants.ARCHIVE_ENTRY_SEPARATOR);
        changes.upsert(id, request.targetPath(), FileKind.NESTED_ARCHIVE.getCode(),
                originalHash, request.expectedSourceHash(), null, now);
        projects.touch(id, now);
    }

    /**
     * 用本地 JAR 的完整文件名匹配导入主包中的条目。
     *
     * @param project 当前项目
     * @param fileName 本地替换文件的名称，包含扩展名
     * @return 唯一匹配的子包树路径
     * @throws IOException 主包原件读取失败时抛出
     */
    private String matchTargetPath(ProjectRecord project, String fileName) throws IOException {
        try (ZipFile zip = new ZipFile(originalArchive(project).toFile())) {
            List<String> matches = zip.stream()
                    .filter(entry -> !entry.isDirectory())
                    .map(ZipEntry::getName)
                    .filter(name -> fileName.equals(name.substring(name.lastIndexOf('/') + 1)))
                    .limit(2)
                    .toList();
            if (matches.isEmpty()) {
                throw new IllegalArgumentException(MESSAGE_NO_MATCH);
            }
            if (matches.size() > 1) {
                throw new IllegalArgumentException(MESSAGE_MULTIPLE_MATCHES);
            }
            return JarPatchConstants.TREE_EXTRACTED_PREFIX + matches.get(0);
        }
    }

    /**
     * 校验树节点指向主包解压目录中的真实 JAR，并解析配对的源码目录。
     *
     * @param project 当前项目
     * @param treePath 文件树路径
     * @return 工作区目标
     * @throws IOException 无法解析目标真实路径时抛出
     */
    private Target target(ProjectRecord project, String treePath) throws IOException {
        String prefix = JarPatchConstants.TREE_EXTRACTED_PREFIX;
        if (treePath == null || !treePath.startsWith(prefix)) {
            throw new IllegalArgumentException(MESSAGE_TARGET_INVALID);
        }
        String entry = treePath.substring(prefix.length());
        Path root = workspace.extractedDir(project);
        Path target = workspace.resolveExtracted(project, entry);
        if (!entry.equals(root.relativize(target).toString().replace('\\', '/'))
                || entry.contains(JarPatchConstants.ARCHIVE_ENTRY_SEPARATOR)
                || !isJar(target) || !target.toRealPath().equals(root.toRealPath().resolve(root.relativize(target)))) {
            throw new IllegalArgumentException(MESSAGE_TARGET_INVALID);
        }
        String relativeSources = SOURCES_FOLDER + entry;
        return new Target(entry, target, workspace.resolveSource(project, relativeSources),
                workspace.resolveBaseline(project, JarPatchConstants.TREE_SOURCE_PREFIX + relativeSources));
    }

    /**
     * 解析桌面端选择的本地替换文件。
     *
     * @param path 用户选择的本地路径
     * @return 可读的本地 JAR 路径
     */
    private Path source(String path) {
        if (path == null || path.isBlank()) {
            throw new IllegalArgumentException(MESSAGE_SOURCE_INVALID);
        }
        Path source = Path.of(path).toAbsolutePath().normalize();
        if (!isJar(source)) {
            throw new IllegalArgumentException(MESSAGE_SOURCE_INVALID);
        }
        return source;
    }

    /**
     * 判断路径是否指向 JAR 文件。
     *
     * @param path 本机路径
     * @return 是否是常规 JAR 文件
     */
    private boolean isJar(Path path) {
        return Files.isRegularFile(path) && path.getFileName().toString()
                .toLowerCase(Locale.ROOT).endsWith(JAR_SUFFIX);
    }

    /**
     * 保留本工具保存的源码草稿，也识别外部工具直接修改的源码文件。
     *
     * @param project 当前项目
     * @param target 待替换子包
     * @throws IOException 源码基线无法读取时抛出
     */
    private void validateSources(ProjectRecord project, Target target) throws IOException {
        String prefix = JarPatchConstants.TREE_SOURCE_PREFIX + SOURCES_FOLDER + target.entry() + "/";
        if (changes.findJavaPaths(project.getId()).stream().anyMatch(path -> path.startsWith(prefix))) {
            throw new IllegalStateException(MESSAGE_SOURCE_EDITED);
        }
        List<Path> current = sourceFiles(target.sources());
        if (!current.equals(sourceFiles(target.baselineSources()))) {
            throw new IllegalStateException(MESSAGE_SOURCE_EDITED);
        }
        for (Path path : current) {
            if (Files.mismatch(target.sources().resolve(path), target.baselineSources().resolve(path)) != -1) {
                throw new IllegalStateException(MESSAGE_SOURCE_EDITED);
            }
        }
    }

    /**
     * 按相对路径返回已反编译目录中的文件。
     *
     * @param root 当前源码或其基线目录
     * @return 有序的相对文件路径
     * @throws IOException 目录无法读取时抛出
     */
    private List<Path> sourceFiles(Path root) throws IOException {
        if (!Files.isDirectory(root)) {
            return List.of();
        }
        try (var stream = Files.walk(root)) {
            return stream.filter(Files::isRegularFile).map(root::relativize).sorted().toList();
        }
    }

    /**
     * 为重新反编译的源码生成同一版本的编辑基线。
     *
     * @param source 重新反编译后的源目录
     * @param baseline 待发布的基线目录
     * @throws IOException 文件复制失败时抛出
     */
    private void copySources(Path source, Path baseline) throws IOException {
        for (Path relative : sourceFiles(source)) {
            Path target = baseline.resolve(relative);
            Files.createDirectories(target.getParent());
            Files.copy(source.resolve(relative), target);
        }
    }

    /**
     * 流式获取导入原件内目标子包的摘要，并确认它确实存在于主包。
     *
     * @param project 当前项目
     * @param entry 原始主包内的子包路径
     * @return 原始子包 SHA-256
     * @throws IOException 原始主包读取失败时抛出
     */
    private String originalHash(ProjectRecord project, String entry) throws IOException {
        try (ZipFile zip = new ZipFile(originalArchive(project).toFile())) {
            var item = zip.getEntry(entry);
            if (item == null || item.isDirectory()) {
                throw new IllegalArgumentException(MESSAGE_TARGET_INVALID);
            }
            try (InputStream stream = zip.getInputStream(item)) {
                return hash(stream);
            }
        }
    }

    /**
     * 定位工作区内导入时保留的主包。
     *
     * @param project 当前项目
     * @return 主包原件路径
     */
    private Path originalArchive(ProjectRecord project) {
        return workspace.projectRoot(project).resolve(JarPatchConstants.WORKSPACE_ORIGINAL_DIR)
                .resolve(Path.of(project.getOriginalPath()).getFileName());
    }

    /**
     * 以流式方式计算子包摘要，避免整包进入内存。
     *
     * @param archive 待读取的子包
     * @return SHA-256 十六进制摘要
     * @throws IOException 文件读取失败时抛出
     */
    static String archiveHash(Path archive) throws IOException {
        try (InputStream input = Files.newInputStream(archive)) {
            return hash(input);
        }
    }

    /**
     * 读取输入流并返回 SHA-256 摘要。
     *
     * @param input 调用方负责关闭的输入流
     * @return SHA-256 十六进制摘要
     * @throws IOException 输入读取失败时抛出
     */
    private static String hash(InputStream input) throws IOException {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            new DigestInputStream(input, digest).transferTo(OutputStream.nullOutputStream());
            return HexFormat.of().formatHex(digest.digest());
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException(exception);
        }
    }

    /**
     * 原子移动工作区文件或目录，移动不可用时由调用者回滚已发布内容。
     *
     * @param source 移动来源
     * @param target 移动目标
     * @throws IOException 移动失败时抛出
     */
    private void move(Path source, Path target) throws IOException {
        try {
            Files.move(source, target, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
        } catch (AtomicMoveNotSupportedException exception) {
            throw new IOException(JarPatchConstants.MESSAGE_WORKSPACE_ATOMIC_MOVE_REQUIRED, exception);
        }
    }
}
