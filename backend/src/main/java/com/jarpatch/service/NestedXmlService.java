package com.jarpatch.service;

import com.jarpatch.common.FileKind;
import com.jarpatch.common.JarPatchConstants;
import com.jarpatch.model.FileNode;
import com.jarpatch.model.ProjectRecord;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;

/**
 * 浏览和修改工作区内嵌套 JAR 的 XML。文件内容服务在项目锁内调用写回入口，
 * 先原子替换子包，再提交修改记录。记录失败时恢复原子包。
 *
 * @author 黄杰
 */
@Service
public class NestedXmlService {

    private static final String PATH_PREFIX = "nested-xml/";
    private static final String XML_SUFFIX = ".xml";
    static final String MESSAGE_ENTRY_MISSING = "子包中的 XML 不存在";
    private static final String MESSAGE_PATH_INVALID = "子包 XML 路径无效";
    static final String MESSAGE_SIGNED_JAR = "已签名的子包 XML 仅支持查看";
    private static final String UPDATED_JAR = "updated.jar";
    private static final String BACKUP_JAR = "backup.jar";
    private static final String BASELINE_JAR = "baseline.jar";

    private final WorkspaceService workspaceService;
    private final ArchiveService archiveService;
    private final NestedArchiveReplacementService nestedArchives;

    /**
     * 创建子包 XML 浏览服务。
     *
     * @param workspaceService 工作区路径服务
     * @param archiveService 归档写入服务
     * @param nestedArchives 子包替换基线
     */
    public NestedXmlService(WorkspaceService workspaceService, ArchiveService archiveService,
                            NestedArchiveReplacementService nestedArchives) {
        this.workspaceService = workspaceService;
        this.archiveService = archiveService;
        this.nestedArchives = nestedArchives;
    }

    /**
     * 判断文件树路径是否指向子包 XML。
     *
     * @param path 文件树路径
     * @return 是否使用子包 XML 路径前缀
     */
    public static boolean isEntryPath(String path) {
        return path != null && path.startsWith(PATH_PREFIX);
    }

    /**
     * 判断主包解压目录中的文件是否可以作为子包浏览。
     *
     * @param archive 实际归档路径
     * @return 是否为 JAR 文件
     */
    public boolean isArchive(Path archive) {
        Path fileName = archive.getFileName();
        return fileName != null && fileName.toString().toLowerCase(Locale.ROOT)
                .endsWith("." + JarPatchConstants.JAR_EXTENSION) && Files.isRegularFile(archive);
    }

    /**
     * 按条目路径列出子包中的 XML，保留包内相对路径以区分同名文件。
     *
     * @param root 主包解压根目录
     * @param archive 子包实际路径
     * @return XML 文件树节点，已签名子包标记为只读
     * @throws IOException 子包读取失败时抛出
     */
    public List<FileNode> list(Path root, Path archive) throws IOException {
        String relativeArchive = root.relativize(archive).toString().replace('\\', '/');
        String prefix = PATH_PREFIX + escapeArchiveName(relativeArchive) + JarPatchConstants.ARCHIVE_ENTRY_SEPARATOR;
        try (ZipFile zip = new ZipFile(resolveRealArchive(root, archive).toFile())) {
            boolean editable = !hasSignature(zip);
            return zip.stream()
                    .filter(entry -> !entry.isDirectory() && isXmlEntryName(entry.getName()))
                    .map(ZipEntry::getName)
                    .distinct()
                    .sorted(String.CASE_INSENSITIVE_ORDER.thenComparing(Comparator.naturalOrder()))
                    .map(name -> xmlNode(name, prefix, editable))
                    .toList();
        }
    }

    /**
     * 按文件树路径读取一项 XML；读取时限制解压后的大小，避免在工作区生成副本。
     *
     * @param project 当前项目
     * @param path 子包 XML 文件树路径
     * @param maxBytes 项目允许打开的单个文件字节数
     * @return 原始字节与只读状态，条目不存在时返回 null
     * @throws IOException 子包读取失败时抛出
     */
    EntrySnapshot read(ProjectRecord project, String path, long maxBytes) throws IOException {
        EntryLocation location = locate(path);
        Path archive = workspaceService.resolveExtracted(project, location.archive());
        if (!Files.exists(archive)) {
            return null;
        }
        try (ZipFile zip = new ZipFile(resolveRealArchive(workspaceService.extractedDir(project), archive).toFile())) {
            byte[] bytes = readXml(zip, location.entry(), maxBytes);
            return bytes == null ? null : new EntrySnapshot(bytes, hasSignature(zip));
        }
    }

    /**
     * 从已确认的子包或导入时保留的主包原件读取 XML 基线。
     *
     * @param project 当前项目
     * @param path 子包 XML 文件树路径
     * @param maxBytes 单个文件读取上限
     * @return 导入时的原始字节，原件无此条目时返回 null
     * @throws IOException 读取原件失败时抛出
     */
    byte[] readBaseline(ProjectRecord project, String path, long maxBytes) throws IOException {
        EntryLocation location = locate(path);
        Path approved = nestedArchives.approvedSnapshot(project, location.archive());
        if (approved != null) {
            try (ZipFile zip = new ZipFile(approved.toFile())) {
                return readXml(zip, location.entry(), maxBytes);
            }
        }
        Path copy = Files.createTempFile("jarpatch-xml-baseline-", ".jar");
        try {
            if (!copyBaselineArchive(project, location.archive(), copy)) {
                return null;
            }
            try (ZipFile zip = new ZipFile(copy.toFile())) {
                return readXml(zip, location.entry(), maxBytes);
            }
        } finally {
            Files.deleteIfExists(copy);
        }
    }

    /**
     * 在项目保存锁内替换一项 XML，并在记录提交失败时原子恢复备份。
     *
     * @param project 当前项目
     * @param path 子包 XML 文件树路径
     * @param expected 保存请求校验过的 XML 字节
     * @param updated 新 XML 字节
     * @param atBaseline 新 XML 是否与导入时一致
     * @param commit 保存文件修改记录的事务回调
     * @throws IOException 归档读取、替换或恢复失败时抛出
     */
    void replace(ProjectRecord project, String path, byte[] expected, byte[] updated,
                 boolean atBaseline, Runnable commit) throws IOException {
        EntryLocation location = locate(path);
        Path archive = resolveRealArchive(workspaceService.extractedDir(project),
                workspaceService.resolveExtracted(project, location.archive()));
        Path staging = Files.createTempDirectory(workspaceService.compiledDir(project), ".xml-save-");
        Path backup = staging.resolve(BACKUP_JAR);
        Path replacement = staging.resolve(UPDATED_JAR);
        Path baseline = staging.resolve(BASELINE_JAR);
        boolean keepBackup = false;
        try {
            Files.copy(archive, backup, StandardCopyOption.COPY_ATTRIBUTES);
            archiveService.validateArchive(backup);
            try (ZipFile zip = new ZipFile(backup.toFile())) {
                if (hasSignature(zip)) {
                    throw new IllegalArgumentException(MESSAGE_SIGNED_JAR);
                }
                ZipEntry entry = zip.getEntry(location.entry());
                if (entry == null || entry.isDirectory() || entry.getSize() != expected.length
                        || !Arrays.equals(expected, readXml(zip, location.entry(), expected.length))) {
                    throw new IllegalStateException(JarPatchConstants.MESSAGE_FILE_CHANGED_EXTERNALLY);
                }
                archiveService.writeUpdatedEntry(zip, entry, updated, replacement);
            }
            Path ready = replacement;
            if (atBaseline && copyBaselineArchive(project, location.archive(), baseline)
                    && sameContents(baseline, replacement)) {
                ready = baseline;
            }
            if (Files.mismatch(archive, backup) != -1) {
                throw new IllegalStateException(JarPatchConstants.MESSAGE_FILE_CHANGED_EXTERNALLY);
            }
            moveIntoPlace(ready, archive);
            try {
                commit.run();
            } catch (RuntimeException failure) {
                try {
                    moveIntoPlace(backup, archive);
                } catch (IOException rollback) {
                    keepBackup = true;
                    failure.addSuppressed(rollback);
                    throw new IOException("子包保存回滚失败，恢复文件：" + backup, failure);
                }
                throw failure;
            }
        } finally {
            if (!keepBackup) {
                Files.deleteIfExists(backup);
            }
            Files.deleteIfExists(replacement);
            Files.deleteIfExists(baseline);
            if (!keepBackup) {
                Files.deleteIfExists(staging);
            }
        }
    }

    /**
     * 将虚拟 XML 路径还原为主包内的子包条目路径，供导出校验核对整个子包。
     *
     * @param path 子包 XML 文件树路径
     * @return 子包的 ZIP 条目名
     */
    public static String archiveEntryName(String path) {
        return locate(path).archive();
    }

    /**
     * 解析归档路径和包内 XML 路径，拒绝路径别名及非 XML 条目。
     *
     * @param path 子包 XML 文件树路径
     * @return 解码后的归档路径与条目路径
     */
    private static EntryLocation locate(String path) {
        int separator = path.indexOf(JarPatchConstants.ARCHIVE_ENTRY_SEPARATOR, PATH_PREFIX.length());
        if (separator <= PATH_PREFIX.length()) {
            throw new IllegalArgumentException(MESSAGE_PATH_INVALID);
        }
        String encodedArchive = path.substring(PATH_PREFIX.length(), separator);
        String archiveName = encodedArchive.replace("%21", "!").replace("%25", "%");
        String entryName = path.substring(separator + JarPatchConstants.ARCHIVE_ENTRY_SEPARATOR.length());
        if (!escapeArchiveName(archiveName).equals(encodedArchive)
                || !isRelativeEntryName(archiveName) || !isXmlEntryName(entryName)) {
            throw new IllegalArgumentException(MESSAGE_PATH_INVALID);
        }
        return new EntryLocation(archiveName, entryName);
    }

    /**
     * 解析解压工作区内的子包，并校验真实路径以约束符号链接目标。
     *
     * @param root 主包解压根目录
     * @param archive 子包路径
     * @return 子包实际路径
     * @throws IOException 无法解析路径时抛出
     */
    private Path resolveRealArchive(Path root, Path archive) throws IOException {
        if (!isArchive(archive)) {
            throw new IllegalArgumentException(MESSAGE_PATH_INVALID);
        }
        Path realArchive = archive.toRealPath();
        if (!realArchive.startsWith(root.toRealPath())) {
            throw new IllegalArgumentException(MESSAGE_PATH_INVALID);
        }
        return realArchive;
    }

    /**
     * 复制已确认的子包或导入原件中的子包，便于恢复基线内容。
     *
     * @param project 当前项目
     * @param archiveName 主包内子包路径
     * @param target 临时归档路径
     * @return 原件是否存在该子包
     * @throws IOException 读取或复制失败时抛出
     */
    private boolean copyBaselineArchive(ProjectRecord project, String archiveName, Path target) throws IOException {
        Path approved = nestedArchives.approvedSnapshot(project, archiveName);
        if (approved != null) {
            Files.copy(approved, target, StandardCopyOption.REPLACE_EXISTING);
            return true;
        }
        Path baseline = workspaceService.projectRoot(project).resolve(JarPatchConstants.WORKSPACE_ORIGINAL_DIR)
                .resolve(Path.of(project.getOriginalPath()).getFileName());
        try (ZipFile zip = new ZipFile(baseline.toFile())) {
            ZipEntry entry = zip.getEntry(archiveName);
            if (entry == null || entry.isDirectory()) {
                return false;
            }
            try (InputStream input = zip.getInputStream(entry)) {
                Files.copy(input, target, StandardCopyOption.REPLACE_EXISTING);
            }
            return true;
        }
    }

    /**
     * 读取 ZIP 中指定的 XML，并限制解压后的内存占用。
     *
     * @param zip 已打开的子包
     * @param entryName XML 条目名
     * @param maxBytes 最大字节数
     * @return 原始字节，条目不存在时返回 null
     * @throws IOException 解压读取失败时抛出
     */
    private byte[] readXml(ZipFile zip, String entryName, long maxBytes) throws IOException {
        ZipEntry entry = zip.getEntry(entryName);
        if (entry == null || entry.isDirectory()) {
            return null;
        }
        if (entry.getSize() > maxBytes) {
            throw new IllegalArgumentException(JarPatchConstants.MESSAGE_FILE_TOO_LARGE_TO_EDIT);
        }
        try (InputStream input = zip.getInputStream(entry)) {
            byte[] content = input.readNBytes(Math.toIntExact(maxBytes + 1));
            if (content.length > maxBytes) {
                throw new IllegalArgumentException(JarPatchConstants.MESSAGE_FILE_TOO_LARGE_TO_EDIT);
            }
            return content;
        }
    }

    /**
     * 判断子包是否存在签名条目，避免编辑后留下失效签名。
     *
     * @param zip 已打开的子包
     * @return 是否包含签名
     */
    private boolean hasSignature(ZipFile zip) {
        return zip.stream().map(ZipEntry::getName).anyMatch(SignatureService::isArchiveSignatureEntry);
    }

    /**
     * 核对新旧归档中的条目，允许全部内容恢复后沿用原件的精确字节。
     *
     * @param original 导入时的子包
     * @param updated 保存暂存的子包
     * @return 两个归档是否具有相同条目内容
     * @throws IOException 读取归档失败时抛出
     */
    private boolean sameContents(Path original, Path updated) throws IOException {
        try (ZipFile base = new ZipFile(original.toFile()); ZipFile current = new ZipFile(updated.toFile())) {
            return base.size() == current.size() && base.stream()
                    .allMatch(entry -> ExportValidationService.sameEntry(entry, current.getEntry(entry.getName())));
        }
    }

    /**
     * 原子替换工作区子包；文件系统不支持时保留当前归档。
     *
     * @param source 已写完的归档
     * @param target 工作区内的子包
     * @throws IOException 替换失败时抛出
     */
    private void moveIntoPlace(Path source, Path target) throws IOException {
        try {
            Files.move(source, target, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
        } catch (AtomicMoveNotSupportedException exception) {
            throw new IOException(JarPatchConstants.MESSAGE_WORKSPACE_ATOMIC_MOVE_REQUIRED, exception);
        }
    }

    /**
     * 校验 XML 条目名，确保文件树与编辑器使用同一个可辨识的相对路径。
     *
     * @param name 包内条目名
     * @return 是否可作为 XML 文件显示
     */
    private static boolean isXmlEntryName(String name) {
        return name.toLowerCase(Locale.ROOT).endsWith(XML_SUFFIX) && isRelativeEntryName(name);
    }

    /**
     * 检查归档条目是否使用规范相对路径。
     *
     * @param name ZIP 条目名
     * @return 是否为可识别的相对路径
     */
    private static boolean isRelativeEntryName(String name) {
        return name.indexOf('\\') < 0
                && Arrays.stream(name.split("/", -1))
                        .noneMatch(part -> part.isEmpty() || ".".equals(part) || "..".equals(part));
    }

    /**
     * 转义归档路径中的分隔符，条目名部分保持原样。
     *
     * @param name 子包相对路径
     * @return 可用于虚拟 XML 路径的归档名
     */
    private static String escapeArchiveName(String name) {
        return name.replace("%", "%25").replace("!", "%21");
    }

    /**
     * 创建可在编辑器打开的 XML 文件节点。
     *
     * @param name 包内 XML 路径
     * @param prefix 含子包路径的编辑器路径前缀
     * @param editable 是否可编辑
     * @return XML 文件节点
     */
    private FileNode xmlNode(String name, String prefix, boolean editable) {
        FileNode node = new FileNode();
        node.setName(name);
        node.setPath(prefix + name);
        node.setKind(FileKind.NESTED_XML.getCode());
        node.setEditable(editable);
        node.setHasChildren(false);
        node.setChildrenLoaded(true);
        return node;
    }

    /** 一次读取返回的 XML 原始字节与签名只读状态。 */
    record EntrySnapshot(byte[] bytes, boolean readOnly) { }

    /** 工作区子包及其 XML 的条目名。 */
    private record EntryLocation(String archive, String entry) { }
}
