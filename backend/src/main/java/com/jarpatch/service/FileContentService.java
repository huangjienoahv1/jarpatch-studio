package com.jarpatch.service;

import com.jarpatch.common.FileKind;
import com.jarpatch.common.JarPatchConstants;
import com.jarpatch.model.FileContentView;
import com.jarpatch.model.ProjectRecord;
import com.jarpatch.repository.FileChangeRepository;
import com.jarpatch.repository.ProjectRepository;
import com.jarpatch.repository.CompiledArtifactRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.CharBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.Charset;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * 保真文本文件读写服务。
 * <p>
 * 文件读取入口返回原始文本及字节哈希，不再解码 Java Unicode 转义；保存入口先校验哈希，
 * 再保留原编码、BOM 和换行格式生成新字节。新旧字节相同时不写文件、不记录 file_changes；
 * 发生真实修改时原子替换文件并更新 SQLite 修改记录；子包 XML 采用同样的文本规则并原子替换子包。
 * </p>
 *
 * @author 黄杰
 */
@Service
public class FileContentService {

    private static final int METHOD_SEARCH_BATCH_LIMIT = 64;
    private static final int METHOD_SEARCH_BATCH_BYTES = 1024 * 1024;
    private static final String INVALID_METHOD_BATCH = "方法搜索每批应提交 1 至 64 个 Java 源文件路径";
    private static final String METHOD_FILE_UNREADABLE = "无法读取该 Java 源文件";

    /**
     * 项目方法检索的单文件读取结果，未命中时不返回正文，读失败时单独说明原因。
     *
     * @param path 项目相对路径
     * @param source 命中关键词的源码，供本地语法解析
     * @param hash 命中源码的字节哈希，用于复用已解析的声明
     * @param error 无法参与检索的原因
     */
    public record MethodCandidate(String path, String source, String hash, String error) {
    }

    /** 编辑器提交的预期哈希与磁盘版本不符，供控制器返回可恢复的版本冲突。 */
    public static final class FileVersionConflictException extends IllegalStateException {
        /** 创建文件保存冲突异常，沿用原有用户提示。 */
        private FileVersionConflictException() {
            super(JarPatchConstants.MESSAGE_FILE_CHANGED_EXTERNALLY);
        }
    }

    private static final byte[] UTF_8_BOM = {(byte) 0xEF, (byte) 0xBB, (byte) 0xBF};
    private static final byte[] UTF_16_LE_BOM = {(byte) 0xFF, (byte) 0xFE};
    private static final byte[] UTF_16_BE_BOM = {(byte) 0xFE, (byte) 0xFF};
    private static final String HASH_ALGORITHM = "SHA-256";
    private static final String LINE_ENDING_CRLF = "CRLF";
    private static final String LINE_ENDING_LF = "LF";
    private static final String LINE_ENDING_CR = "CR";
    private static final String LINE_ENDING_MIXED = "MIXED";
    private static final String LINE_ENDING_NONE = "NONE";
    private static final List<String> SUPPORTED_ENCODINGS = List.of(
            JarPatchConstants.UTF_8,
            JarPatchConstants.UTF_16_LE,
            JarPatchConstants.UTF_16_BE,
            JarPatchConstants.GBK,
            JarPatchConstants.GB_18030);

    private final SourceArtifactService sourceArtifacts;
    private final CompileArtifactCommitter committer;
    private final TransactionTemplate transaction;
    private final WorkspaceService workspaceService;
    private final FileKindService fileKindService;
    private final NestedXmlService nestedXmlService;
    private final FileChangeRepository fileChangeRepository;
    private final ProjectRepository projectRepository;
    private final ClockService clockService;
    private final CompiledArtifactRepository compiledArtifactRepository;
    private final ProjectSettingsService projectSettingsService;
    private final ProjectOperationLockService projectOperationLockService;

    /**
     * 创建保真文件内容服务。
     *
     * @param workspaceService     工作区服务
     * @param fileKindService      文件类型服务
     * @param nestedXmlService     子包 XML 服务
     * @param fileChangeRepository 修改记录仓储
     * @param projectRepository    项目仓储
     * @param clockService         时间服务
     * @param compiledArtifactRepository 编译产物仓储
     * @param projectSettingsService 项目设置服务
     * @param sourceArtifacts 源码与 class 写回计划
     * @param committer 备份和恢复文件的提交服务
     * @param transaction 修改记录与产物归属的事务
     * @param projectOperationLockService 项目操作互斥服务
     */
    public FileContentService(WorkspaceService workspaceService,
                              FileKindService fileKindService,
                              FileChangeRepository fileChangeRepository,
                              ProjectRepository projectRepository,
                              ClockService clockService,
                              CompiledArtifactRepository compiledArtifactRepository,
                              ProjectSettingsService projectSettingsService,
                              ProjectOperationLockService projectOperationLockService,
                              SourceArtifactService sourceArtifacts, CompileArtifactCommitter committer,
                              TransactionTemplate transaction, NestedXmlService nestedXmlService) {
        this.sourceArtifacts = sourceArtifacts;
        this.committer = committer;
        this.transaction = transaction;
        this.workspaceService = workspaceService;
        this.fileKindService = fileKindService;
        this.nestedXmlService = nestedXmlService;
        this.fileChangeRepository = fileChangeRepository;
        this.projectRepository = projectRepository;
        this.clockService = clockService;
        this.compiledArtifactRepository = compiledArtifactRepository;
        this.projectSettingsService = projectSettingsService;
        this.projectOperationLockService = projectOperationLockService;
    }

    /**
     * 按原始编码读取可编辑文件，不转换 Unicode 转义或换行符。
     *
     * @param project      项目记录
     * @param relativePath 文件树相对路径
     * @return 内容、哈希、编码和换行格式
     * @throws IOException 读取失败时抛出
     */
    public FileContentView read(ProjectRecord project, String relativePath) throws IOException {
        return read(project, relativePath, null);
    }

    /**
     * 依次检查文件索引中的 Java 源码，只将包含方法名片段的正文交给编辑器解析。
     * 每批按读取字节数分段，单个较大文件仍遵循项目编辑上限。返回项数即已消费的路径数。
     *
     * @param project 已校验访问权限的项目
     * @param paths 本批候选文件的项目相对路径
     * @param keyword 方法名的字面量片段
     * @return 与请求顺序一致的已检查文件，不写入工作区
     * @throws IOException 项目根目录不可用时抛出
     */
    public List<MethodCandidate> methodCandidates(ProjectRecord project, List<String> paths, String keyword)
            throws IOException {
        if (paths == null || paths.isEmpty() || paths.size() > METHOD_SEARCH_BATCH_LIMIT) {
            throw new IllegalArgumentException(INVALID_METHOD_BATCH);
        }
        if (keyword == null || keyword.isBlank()) {
            throw new IllegalArgumentException(JarPatchConstants.MESSAGE_SEARCH_KEYWORD_EMPTY);
        }
        Pattern pattern = Pattern.compile(keyword.strip(), Pattern.LITERAL | Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
        long limit = projectSettingsService.maxEditableFileBytes(project.getId());
        Path root = workspaceService.projectRoot(project).toRealPath();
        List<MethodCandidate> results = new ArrayList<>();
        long bytesRead = 0;
        for (String relative : paths) {
            try {
                Path path = resolveWorkspacePath(project, relative).toRealPath();
                Path directory = relative.startsWith(JarPatchConstants.TREE_SOURCE_PREFIX)
                        ? root.resolve(JarPatchConstants.WORKSPACE_SOURCE_DIR)
                        : root.resolve(JarPatchConstants.WORKSPACE_EXTRACTED_DIR);
                if (!path.startsWith(directory) || !Files.isRegularFile(path) || fileKindService.detect(path) != FileKind.JAVA) {
                    throw new IllegalArgumentException(JarPatchConstants.MESSAGE_FILE_NOT_EDITABLE);
                }
                long size = Files.size(path);
                if (size > limit) {
                    throw new IllegalArgumentException(JarPatchConstants.MESSAGE_FILE_TOO_LARGE_TO_EDIT);
                }
                if (bytesRead > 0 && bytesRead + size > METHOD_SEARCH_BATCH_BYTES) {
                    break;
                }
                bytesRead += size;
                TextSnapshot snapshot = readSnapshot(path, JarPatchConstants.UTF_8, true);
                boolean match = pattern.matcher(snapshot.content).find();
                results.add(new MethodCandidate(relative, match ? snapshot.content : null, match ? snapshot.hash : null, null));
            } catch (IllegalArgumentException error) {
                results.add(new MethodCandidate(relative, null, null, error.getMessage()));
            } catch (IOException error) {
                results.add(new MethodCandidate(relative, null, null, METHOD_FILE_UNREADABLE));
            }
        }
        return results;
    }

    /**
     * 按项目默认编码或用户明确选择的文件编码读取可编辑文件。
     * <p>
     * 带 BOM 文件始终遵循 BOM；无 BOM 文件不做自动猜测，只使用项目设置或本次明确选择。
     * </p>
     *
     * @param project      项目记录
     * @param relativePath 文件树相对路径
     * @param encoding     文件级明确编码，可为空
     * @return 内容、哈希、编码和换行格式
     * @throws IOException 读取失败时抛出
     */
    public FileContentView read(ProjectRecord project, String relativePath, String encoding) throws IOException {
        boolean explicitEncoding = encoding != null && !encoding.isBlank();
        if (NestedXmlService.isEntryPath(relativePath)) {
            String selectedEncoding = explicitEncoding ? normalizeEncoding(encoding)
                    : projectSettingsService.defaultEncoding(project.getId());
            FileContentView view = readNestedCurrent(project, relativePath, selectedEncoding, explicitEncoding);
            if (view == null) {
                throw new IllegalArgumentException(NestedXmlService.MESSAGE_ENTRY_MISSING);
            }
            return view;
        }
        Path path = resolveEditablePath(project, relativePath);
        ensureWithinEditableLimit(project, Files.size(path));
        if (fileKindService.detect(path) == FileKind.JAVA) {
            if (explicitEncoding && !JarPatchConstants.UTF_8.equalsIgnoreCase(normalizeEncoding(encoding))) {
                throw new IllegalArgumentException(JarPatchConstants.MESSAGE_JAVA_SOURCE_UTF8_ONLY);
            }
            return toView(readSnapshot(path, JarPatchConstants.UTF_8, true), false);
        }
        String selectedEncoding = explicitEncoding
                ? normalizeEncoding(encoding)
                : projectSettingsService.defaultEncoding(project.getId());
        return toView(readSnapshot(path, selectedEncoding, explicitEncoding), false);
    }

    /**
     * 读取当前子包 XML 的文本快照，供编辑器和差异视图使用。
     *
     * @param project 当前项目
     * @param path 子包 XML 文件树路径
     * @param encoding 项目默认或文件编码
     * @param explicitEncoding 是否为用户本次明确选择
     * @return 文本视图，条目缺失时返回 null
     * @throws IOException 读取子包失败时抛出
     */
    FileContentView readNestedCurrent(ProjectRecord project, String path, String encoding, boolean explicitEncoding)
            throws IOException {
        NestedXmlService.EntrySnapshot entry = nestedXmlService.read(project, path,
                projectSettingsService.maxEditableFileBytes(project.getId()));
        if (entry == null) {
            return null;
        }
        FileContentView view = toView(readSnapshot(entry.bytes(), encoding, explicitEncoding), false);
        view.setReadOnly(entry.readOnly());
        return view;
    }

    /**
     * 按资源编码读取导入原件中的子包 XML，供差异视图使用。
     *
     * @param project 当前项目
     * @param path 子包 XML 文件树路径
     * @param encoding 读取资源使用的编码
     * @return 导入基线视图，条目缺失时返回 null
     * @throws IOException 读取原件失败时抛出
     */
    FileContentView readNestedBaseline(ProjectRecord project, String path, String encoding) throws IOException {
        byte[] bytes = nestedXmlService.readBaseline(project, path,
                projectSettingsService.maxEditableFileBytes(project.getId()));
        return bytes == null ? null : toView(readSnapshot(bytes, encoding, false), false);
    }

    /**
     * 按编辑器的文件范围、大小限制和显示编码读取固定导入基线。
     * @param project 当前项目
     * @param path 文件树路径
     * @param encoding 当前文件编码
     * @return 基线内容，导入时不存在的文件返回 null
     * @throws IOException 文件读取失败时抛出
     */
    public FileContentView readEditorBaseline(ProjectRecord project, String path, String encoding) throws IOException {
        String charset = normalizeEncoding(encoding);
        if (NestedXmlService.isEntryPath(path)) {
            return readNestedBaseline(project, path, charset);
        }
        resolveEditablePath(project, path);
        Path baseline = workspaceService.resolveBaseline(project, path);
        if (!Files.isRegularFile(baseline)) {
            return null;
        }
        Path realBaseline = baseline.toRealPath();
        if (!realBaseline.startsWith(workspaceService.baselineDir(project).toRealPath())) {
            throw new IllegalArgumentException(JarPatchConstants.MESSAGE_FILE_OUT_OF_WORKSPACE);
        }
        ensureWithinEditableLimit(project, Files.size(realBaseline));
        return toView(readSnapshot(realBaseline, charset, true), false);
    }

    /**
     * 读取服务内部已确认安全的基线或工作区文本路径。
     *
     * @param path 文本文件路径
     * @return 内容视图
     * @throws IOException 读取失败时抛出
     */
    public FileContentView readPath(Path path) throws IOException {
        return toView(readSnapshot(path, JarPatchConstants.UTF_8, false), false);
    }

    /**
     * 使用已持久化的明确编码读取服务内部安全路径。
     *
     * @param path     文本文件路径
     * @param encoding 项目默认或文件级明确编码
     * @return 内容视图
     * @throws IOException 读取失败时抛出
     */
    public FileContentView readPath(Path path, String encoding) throws IOException {
        return toView(readSnapshot(path, encoding, false), false);
    }

    /**
     * 校验原始哈希并按原编码和换行格式原子保存真实修改。
     *
     * @param project      项目记录
     * @param relativePath 文件树相对路径
     * @param content      编辑器内容
     * @param expectedHash 打开文件时的原始哈希
     * @return 保存后的内容视图
     * @throws IOException 写入失败时抛出
     */
    public FileContentView save(ProjectRecord project,
                                String relativePath,
                                String content,
                                String expectedHash) throws IOException {
        return save(project, relativePath, content, expectedHash, null);
    }

    /**
     * 使用打开文件时确认的编码校验原始哈希并原子保存真实修改。
     * <p>
     * Java 源码强制按 UTF-8 保存，与编译服务的 {@code -encoding UTF-8} 保持一致；
     * 其他文本文件按原编码、BOM 和换行格式保真写回。
     * </p>
     *
     * @param project      项目记录
     * @param relativePath 文件树相对路径
     * @param content      编辑器内容
     * @param expectedHash 打开文件时的原始哈希
     * @param encoding     打开文件时后端返回的编码，可为空
     * @return 保存后的内容视图
     * @throws IOException 写入失败时抛出
     */
    public FileContentView save(ProjectRecord project,
                                String relativePath,
                                String content,
                                String expectedHash,
                                String encoding) throws IOException {
        return projectOperationLockService.runExclusiveIo(project.getId(),
                () -> saveWithinLock(project, relativePath, content, expectedHash, encoding));
    }

    /**
     * 在项目互斥锁内完成哈希校验、原子写盘和修改记录更新。
     * <p>
     * 锁覆盖文件与 SQLite 记录的整个一致性边界，避免编译、导出或清理在保存中途读取到
     * 已写盘但尚未完成记录更新的状态。
     * </p>
     *
     * @param project      项目记录
     * @param relativePath 文件树相对路径
     * @param content      编辑器内容
     * @param expectedHash 打开文件时的原始哈希
     * @param encoding     打开文件时后端返回的编码，可为空
     * @return 保存后的内容视图
     * @throws IOException 写入失败时抛出
     */
    private FileContentView saveWithinLock(ProjectRecord project,
                                           String relativePath,
                                           String content,
                                           String expectedHash,
                                           String encoding) throws IOException {
        if (NestedXmlService.isEntryPath(relativePath)) {
            return saveNestedWithinLock(project, relativePath, content, expectedHash, encoding);
        }
        Path path = resolveEditablePath(project, relativePath);
        ensureWithinEditableLimit(project, Files.size(path));
        FileKind kind = fileKindService.detect(path);
        String selectedEncoding = encoding == null || encoding.isBlank()
                ? (kind == FileKind.JAVA ? JarPatchConstants.UTF_8 : projectSettingsService.defaultEncoding(project.getId()))
                : normalizeEncoding(encoding);
        // 编译固定以 UTF-8 读取 sources 源码，Java 文件若按 GBK 等编码保存，重新编译后中文字符串会乱码，
        // 因此在保存入口直接阻止非 UTF-8 的 Java 源码写盘。
        if (kind == FileKind.JAVA && !JarPatchConstants.UTF_8.equalsIgnoreCase(selectedEncoding)) {
            throw new IllegalArgumentException(JarPatchConstants.MESSAGE_JAVA_SOURCE_UTF8_ONLY);
        }
        TextSnapshot original = readSnapshot(path, selectedEncoding,
                kind == FileKind.JAVA || encoding != null && !encoding.isBlank());
        if (expectedHash == null || !expectedHash.equals(original.hash)) {
            throw new FileVersionConflictException();
        }
        byte[] updatedBytes = encode(content == null ? JarPatchConstants.EMPTY_TEXT : content, original);
        ensureWithinEditableLimit(project, updatedBytes.length);
        if (Arrays.equals(original.bytes, updatedBytes)) {
            return toView(original, false);
        }

        Path baselinePath = workspaceService.resolveBaseline(project, relativePath);
        String baselineHash = Files.isRegularFile(baselinePath) ? sha256(Files.readAllBytes(baselinePath)) : null;
        String updatedHash = sha256(updatedBytes);
        boolean atBaseline = updatedHash.equals(baselineHash);
        boolean restoreClasses = atBaseline && kind == FileKind.JAVA
                && relativePath.startsWith(JarPatchConstants.TREE_SOURCE_PREFIX);
        Path staging = null;
        CompileArtifactCommitter.CompileCommit backup = null;
        boolean written = false;
        boolean keepBackup = false;
        try {
            if (restoreClasses) {
                staging = Files.createTempDirectory(workspaceService.compiledDir(project), ".restore-");
                String target = CompileService.resolveCompileTarget(relativePath);
                var outputs = Map.of(target, Files.createDirectory(staging.resolve("classes")));
                var plan = sourceArtifacts.plan(project, Map.of(target, List.of(relativePath)), outputs, staging, true);
                if (!plan.removed().isEmpty() || !committer.collectClassFiles(outputs.get(target)).isEmpty()) {
                    backup = committer.prepare(project, outputs, plan.removed(), staging.resolve("backup"));
                    committer.apply(project, outputs, plan.removed(), () -> false);
                    sourceArtifacts.restoreOriginalContainers(project, plan);
                }
            }
            atomicWrite(path, updatedBytes);
            written = true;
            TextSnapshot current = readSnapshot(path, original.charset.name(), false);
            transaction.executeWithoutResult(status -> {
                String now = clockService.now();
                if (kind == FileKind.JAVA) {
                    compiledArtifactRepository.clear(project.getId());
                }
                if (restoreClasses) {
                    compiledArtifactRepository.updateSourceArtifacts(project.getId(), List.of(relativePath), List.of());
                }
                if (atBaseline) {
                    fileChangeRepository.delete(project.getId(), relativePath);
                } else {
                    fileChangeRepository.upsert(project.getId(), relativePath, kind.getCode(),
                            baselineHash, current.hash, original.charset.name(), now);
                }
                projectRepository.touch(project.getId(), now);
            });
            return toView(current, true);
        } catch (RuntimeException | IOException failure) {
            try {
                if (written) {
                    atomicWrite(path, original.bytes);
                }
                if (backup != null) {
                    committer.restore(backup);
                }
            } catch (IOException rollback) {
                keepBackup = true;
                failure.addSuppressed(rollback);
                throw new IOException("保存回滚失败，恢复目录：" + staging, failure);
            }
            throw failure;
        } finally {
            if (staging != null && !keepBackup) {
                committer.deleteTree(staging);
            }
        }
    }

    /**
     * 在项目锁内校验并保存子包 XML，按导入原件记录资源差异。
     *
     * @param project 当前项目
     * @param path 子包 XML 文件树路径
     * @param content 编辑器文本
     * @param expectedHash 打开时的哈希
     * @param encoding 打开时使用的编码，可为空
     * @return 保存后的文件视图
     * @throws IOException 子包读取或替换失败时抛出
     */
    private FileContentView saveNestedWithinLock(ProjectRecord project, String path, String content,
                                                 String expectedHash, String encoding) throws IOException {
        long maxBytes = projectSettingsService.maxEditableFileBytes(project.getId());
        NestedXmlService.EntrySnapshot entry = nestedXmlService.read(project, path, maxBytes);
        if (entry == null) {
            throw new IllegalArgumentException(NestedXmlService.MESSAGE_ENTRY_MISSING);
        }
        if (entry.readOnly()) {
            throw new IllegalArgumentException(NestedXmlService.MESSAGE_SIGNED_JAR);
        }
        boolean explicitEncoding = encoding != null && !encoding.isBlank();
        String selected = explicitEncoding ? normalizeEncoding(encoding)
                : projectSettingsService.defaultEncoding(project.getId());
        TextSnapshot original = readSnapshot(entry.bytes(), selected, explicitEncoding);
        if (!original.hash.equals(expectedHash)) {
            throw new FileVersionConflictException();
        }
        byte[] bytes = encode(content == null ? JarPatchConstants.EMPTY_TEXT : content, original);
        ensureWithinEditableLimit(project, bytes.length);
        if (Arrays.equals(original.bytes, bytes)) {
            return toView(original, false);
        }
        TextSnapshot updated = readSnapshot(bytes, original.charset.name(), false);
        byte[] baseline = nestedXmlService.readBaseline(project, path, maxBytes);
        String baselineHash = baseline == null ? null : sha256(baseline);
        boolean atBaseline = updated.hash.equals(baselineHash);
        nestedXmlService.replace(project, path, original.bytes, bytes, atBaseline,
                () -> transaction.executeWithoutResult(status -> {
                    String now = clockService.now();
                    if (atBaseline) {
                        fileChangeRepository.delete(project.getId(), path);
                    } else {
                        fileChangeRepository.upsert(project.getId(), path, FileKind.NESTED_XML.getCode(),
                                baselineHash, updated.hash, updated.charset.name(), now);
                    }
                    projectRepository.touch(project.getId(), now);
                }));
        return toView(updated, true);
    }

    /**
     * 校验文件大小不超过当前项目设置的单文件编辑上限。
     *
     * @param project 项目记录
     * @param size    文件字节数
     */
    private void ensureWithinEditableLimit(ProjectRecord project, long size) {
        if (size > projectSettingsService.maxEditableFileBytes(project.getId())) {
            throw new IllegalArgumentException(JarPatchConstants.MESSAGE_FILE_TOO_LARGE_TO_EDIT);
        }
    }

    /**
     * 读取文件字节并严格识别 UTF 编码、BOM 和换行格式。
     *
     * @param path             文件路径
     * @param selectedEncoding 文件级选择或项目默认编码
     * @param explicitEncoding 是否为用户本次明确选择
     * @return 原始文本快照
     * @throws IOException 读取失败时抛出
     */
    private TextSnapshot readSnapshot(Path path, String selectedEncoding, boolean explicitEncoding) throws IOException {
        return readSnapshot(Files.readAllBytes(path), selectedEncoding, explicitEncoding);
    }

    /**
     * 将本机文件或子包条目字节解码为保真文本快照。
     *
     * @param bytes 原始字节
     * @param selectedEncoding 文件级选择或项目默认编码
     * @param explicitEncoding 是否为用户本次明确选择
     * @return 原始文本快照
     */
    private TextSnapshot readSnapshot(byte[] bytes, String selectedEncoding, boolean explicitEncoding) {
        Charset charset = Charset.forName(normalizeEncoding(selectedEncoding));
        byte[] bom = new byte[0];
        int offset = 0;
        if (startsWith(bytes, UTF_8_BOM)) {
            charset = requireBomCompatible(charset, StandardCharsets.UTF_8, explicitEncoding);
            bom = UTF_8_BOM;
            offset = UTF_8_BOM.length;
        } else if (startsWith(bytes, UTF_16_LE_BOM)) {
            charset = requireBomCompatible(charset, StandardCharsets.UTF_16LE, explicitEncoding);
            bom = UTF_16_LE_BOM;
            offset = UTF_16_LE_BOM.length;
        } else if (startsWith(bytes, UTF_16_BE_BOM)) {
            charset = requireBomCompatible(charset, StandardCharsets.UTF_16BE, explicitEncoding);
            bom = UTF_16_BE_BOM;
            offset = UTF_16_BE_BOM.length;
        }
        String content = decodeStrict(bytes, offset, charset);
        return new TextSnapshot(bytes, content, sha256(bytes), charset, bom, detectLineEnding(content));
    }

    /**
     * 使用严格解码器读取文本，非法字节序列直接阻止编辑。
     *
     * @param bytes   原始字节
     * @param offset  BOM 后起始位置
     * @param charset 字符集
     * @return 解码文本
     */
    private String decodeStrict(byte[] bytes, int offset, Charset charset) {
        try {
            CharBuffer decoded = charset.newDecoder()
                    .onMalformedInput(CodingErrorAction.REPORT)
                    .onUnmappableCharacter(CodingErrorAction.REPORT)
                    .decode(ByteBuffer.wrap(bytes, offset, bytes.length - offset));
            return decoded.toString();
        } catch (CharacterCodingException exception) {
            throw new IllegalArgumentException(JarPatchConstants.MESSAGE_FILE_ENCODING_UNSUPPORTED, exception);
        }
    }

    /**
     * 按原文件编码、BOM 和单一换行格式生成待写字节。
     *
     * @param content  新内容
     * @param original 原始快照
     * @return 保真编码后的字节
     */
    private byte[] encode(String content, TextSnapshot original) {
        if (LINE_ENDING_MIXED.equals(original.lineEnding) && !content.equals(original.content)) {
            throw new IllegalArgumentException(JarPatchConstants.MESSAGE_FILE_MIXED_LINE_ENDINGS);
        }
        String normalizedContent = normalizeLineEndings(content, original.lineEnding);
        byte[] body = encodeStrict(normalizedContent, original.charset);
        byte[] result = new byte[original.bom.length + body.length];
        System.arraycopy(original.bom, 0, result, 0, original.bom.length);
        System.arraycopy(body, 0, result, original.bom.length, body.length);
        return result;
    }

    /**
     * 使用严格编码器生成字节，不允许把无法表示的字符静默替换为问号。
     *
     * @param content 文本内容
     * @param charset 用户明确确认的字符集
     * @return 编码后的正文，不含 BOM
     */
    private byte[] encodeStrict(String content, Charset charset) {
        try {
            ByteBuffer encoded = charset.newEncoder()
                    .onMalformedInput(CodingErrorAction.REPORT)
                    .onUnmappableCharacter(CodingErrorAction.REPORT)
                    .encode(CharBuffer.wrap(content));
            byte[] bytes = new byte[encoded.remaining()];
            encoded.get(bytes);
            return bytes;
        } catch (CharacterCodingException exception) {
            throw new IllegalArgumentException(JarPatchConstants.MESSAGE_FILE_ENCODING_UNSUPPORTED, exception);
        }
    }

    /**
     * 规范化并校验文件级明确编码。
     *
     * @param encoding 用户或项目设置提供的编码名
     * @return 产品支持清单中的标准编码名
     */
    private String normalizeEncoding(String encoding) {
        String requested = encoding == null || encoding.isBlank() ? JarPatchConstants.UTF_8 : encoding.trim();
        return SUPPORTED_ENCODINGS.stream()
                .filter(candidate -> candidate.equalsIgnoreCase(requested))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException(JarPatchConstants.MESSAGE_FILE_ENCODING_UNSUPPORTED));
    }

    /**
     * 校验文件级显式选择不得与 BOM 冲突，项目默认编码则由 BOM 正确覆盖。
     *
     * @param selected 用户选择或项目默认字符集
     * @param bomCharset BOM 声明的字符集
     * @param explicitEncoding 是否为用户本次明确选择
     * @return 实际解码字符集
     */
    private Charset requireBomCompatible(Charset selected, Charset bomCharset, boolean explicitEncoding) {
        if (explicitEncoding && !selected.equals(bomCharset)) {
            throw new IllegalArgumentException(JarPatchConstants.MESSAGE_FILE_ENCODING_CONFLICT);
        }
        return bomCharset;
    }

    /**
     * 把编辑器换行统一还原为原文件单一换行格式。
     *
     * @param content    编辑器内容
     * @param lineEnding 原文件换行格式
     * @return 规范化内容
     */
    private String normalizeLineEndings(String content, String lineEnding) {
        if (LINE_ENDING_MIXED.equals(lineEnding)) {
            return content;
        }
        String lfContent = content.replace("\r\n", "\n").replace('\r', '\n');
        if (LINE_ENDING_CRLF.equals(lineEnding)) {
            return lfContent.replace("\n", "\r\n");
        }
        if (LINE_ENDING_CR.equals(lineEnding)) {
            return lfContent.replace('\n', '\r');
        }
        return lfContent;
    }

    /**
     * 识别文本的单一或混合换行格式。
     *
     * @param content 文本内容
     * @return 换行格式码
     */
    private String detectLineEnding(String content) {
        boolean hasCrLf = content.contains("\r\n");
        String withoutCrLf = content.replace("\r\n", "");
        boolean hasLf = withoutCrLf.indexOf('\n') >= 0;
        boolean hasCr = withoutCrLf.indexOf('\r') >= 0;
        int styles = (hasCrLf ? 1 : 0) + (hasLf ? 1 : 0) + (hasCr ? 1 : 0);
        if (styles > 1) {
            return LINE_ENDING_MIXED;
        }
        if (hasCrLf) {
            return LINE_ENDING_CRLF;
        }
        if (hasLf) {
            return LINE_ENDING_LF;
        }
        if (hasCr) {
            return LINE_ENDING_CR;
        }
        return LINE_ENDING_NONE;
    }

    /**
     * 通过同目录临时文件原子替换文本文件。
     *
     * @param target 最终文件
     * @param bytes  完整新字节
     * @throws IOException 写入或原子移动失败时抛出
     */
    private void atomicWrite(Path target, byte[] bytes) throws IOException {
        Path temporaryFile = Files.createTempFile(target.getParent(), "." + target.getFileName() + ".", ".tmp");
        try {
            Files.write(temporaryFile, bytes);
            Files.move(temporaryFile, target, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
        } catch (AtomicMoveNotSupportedException exception) {
            throw new IOException(JarPatchConstants.MESSAGE_EXPORT_ATOMIC_MOVE_REQUIRED, exception);
        } finally {
            Files.deleteIfExists(temporaryFile);
        }
    }

    /**
     * 计算原始字节 SHA-256。
     *
     * @param bytes 原始字节
     * @return 小写十六进制哈希
     */
    static String sha256(byte[] bytes) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance(HASH_ALGORITHM).digest(bytes));
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException(JarPatchConstants.MESSAGE_SHA256_UNAVAILABLE, exception);
        }
    }

    /**
     * 判断字节数组是否包含指定 BOM 前缀。
     *
     * @param bytes  文件字节
     * @param prefix BOM 前缀
     * @return 匹配时返回 true
     */
    private boolean startsWith(byte[] bytes, byte[] prefix) {
        if (bytes.length < prefix.length) {
            return false;
        }
        for (int index = 0; index < prefix.length; index++) {
            if (bytes[index] != prefix[index]) {
                return false;
            }
        }
        return true;
    }

    /**
     * 把内部快照转换为接口视图。
     *
     * @param snapshot 文件快照
     * @param changed  本次是否真实写入
     * @return 文件内容视图
     */
    private FileContentView toView(TextSnapshot snapshot, boolean changed) {
        FileContentView view = new FileContentView();
        view.setContent(snapshot.content);
        view.setContentHash(snapshot.hash);
        view.setEncoding(snapshot.charset.name());
        view.setLineEnding(snapshot.lineEnding);
        view.setChanged(changed);
        return view;
    }

    /** 混合补丁中每个资源的原始字节、当前字节与需要统一备份的物理文件。 */
    record ResourceState(Path file, byte[] baseline, byte[] current, String encoding, boolean nested) {}

    /** 限定为编辑器允许修改的已有资源，阻止路径别名和签名子包写入。 */
    ResourceState resourceState(ProjectRecord project, String path, String encoding) throws IOException {
        long limit = Math.min(BytecodeCatalog.MAX_CLASS, projectSettingsService.maxEditableFileBytes(project.getId()));
        boolean nested = NestedXmlService.isEntryPath(path);
        Path file;
        byte[] current;
        byte[] base;
        if (nested) {
            var entry = nestedXmlService.read(project, path, limit);
            if (entry == null || entry.readOnly()) throw new IOException("子包 XML 不可写 " + path);
            file = workspaceService.resolveExtracted(project, NestedXmlService.archiveEntryName(path));
            current = entry.bytes();
            base = nestedXmlService.readBaseline(project, path, limit);
        } else {
            if (!path.startsWith(JarPatchConstants.TREE_EXTRACTED_PREFIX) || path.contains("\\") || path.contains(":")) {
                throw new IOException("非法资源路径 " + path);
            }
            file = resolveEditablePath(project, path);
            Path root = workspaceService.extractedDir(project).toRealPath();
            if (fileKindService.detect(file) != FileKind.RESOURCE || !file.toRealPath().startsWith(root)
                    || !path.equals(JarPatchConstants.TREE_EXTRACTED_PREFIX + PatchDirectoryPlanner.entryPath(root, file.toRealPath()))) {
                throw new IOException("资源路径不匹配 " + path);
            }
            Path baseline = workspaceService.resolveBaseline(project, path);
            if (Files.size(file) > limit || Files.size(baseline) > limit) throw new IOException("资源超过编辑限制");
            current = PatchDirectoryPlanner.readBounded(file);
            base = PatchDirectoryPlanner.readBounded(baseline);
        }
        if (base == null) throw new IOException("缺少资源基线 " + path);
        String charset = encoding == null ? projectSettingsService.defaultEncoding(project.getId()) : normalizeEncoding(encoding);
        return new ResourceState(file, base, current, readSnapshot(current, charset, encoding != null).charset.name(), nested);
    }

    /** 工作台已备份物理文件，逐字节保存资源并将修改记录加入调用方的事务。 */
    void writeResource(ProjectRecord project, String path, ResourceState state, byte[] data) throws IOException {
        ensureWithinEditableLimit(project, data.length);
        var updated = readSnapshot(data, state.encoding(), true);
        boolean original = Arrays.equals(data, state.baseline());
        if (state.nested()) {
            nestedXmlService.replace(project, path, state.current(), data, original, () -> { });
        } else {
            if (!Arrays.equals(state.current(), PatchDirectoryPlanner.readBounded(state.file()))) throw new FileVersionConflictException();
            atomicWrite(state.file(), data);
        }
        if (original) fileChangeRepository.delete(project.getId(), path);
        else fileChangeRepository.upsert(project.getId(), path,
                (state.nested() ? FileKind.NESTED_XML : FileKind.RESOURCE).getCode(),
                sha256(state.baseline()), updated.hash, updated.charset.name(), clockService.now());
        projectRepository.touch(project.getId(), clockService.now());
    }

    /**
     * 解析并校验可编辑文件路径。
     *
     * @param project      项目记录
     * @param relativePath 文件树相对路径
     * @return 可编辑文件绝对路径
     */
    private Path resolveEditablePath(ProjectRecord project, String relativePath) {
        Path path = resolveWorkspacePath(project, relativePath);
        if (!fileKindService.detect(path).isEditable()) {
            throw new IllegalArgumentException(JarPatchConstants.MESSAGE_FILE_NOT_EDITABLE);
        }
        return path;
    }

    /**
     * 根据文件树前缀解析工作区真实路径。
     *
     * @param project      项目记录
     * @param relativePath 文件树路径
     * @return 工作区文件路径
     */
    private Path resolveWorkspacePath(ProjectRecord project, String relativePath) {
        if (relativePath != null && relativePath.startsWith(JarPatchConstants.TREE_SOURCE_PREFIX)) {
            return workspaceService.resolveSource(project,
                    relativePath.substring(JarPatchConstants.TREE_SOURCE_PREFIX.length()));
        }
        if (relativePath != null && relativePath.startsWith(JarPatchConstants.TREE_EXTRACTED_PREFIX)) {
            return workspaceService.resolveExtracted(project,
                    relativePath.substring(JarPatchConstants.TREE_EXTRACTED_PREFIX.length()));
        }
        throw new IllegalArgumentException(JarPatchConstants.MESSAGE_FILE_OUT_OF_WORKSPACE);
    }

    /**
     * 单次文件读取的原始字节与文本元数据快照。
     */
    private static final class TextSnapshot {

        private final byte[] bytes;
        private final String content;
        private final String hash;
        private final Charset charset;
        private final byte[] bom;
        private final String lineEnding;

        /**
         * 创建不可变文本快照。
         *
         * @param bytes      原始字节
         * @param content    解码文本
         * @param hash       SHA-256
         * @param charset    原字符集
         * @param bom        原 BOM
         * @param lineEnding 原换行格式
         */
        private TextSnapshot(byte[] bytes,
                             String content,
                             String hash,
                             Charset charset,
                             byte[] bom,
                             String lineEnding) {
            this.bytes = bytes;
            this.content = content;
            this.hash = hash;
            this.charset = charset;
            this.bom = bom;
            this.lineEnding = lineEnding;
        }
    }
}
