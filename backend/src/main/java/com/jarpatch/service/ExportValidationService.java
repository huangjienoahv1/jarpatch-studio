package com.jarpatch.service;

import com.jarpatch.common.JarPatchConstants;
import com.jarpatch.model.ExportValidationResult;
import com.jarpatch.model.ProjectRecord;
import com.jarpatch.repository.CompiledArtifactRepository;
import org.springframework.stereotype.Service;

import java.io.BufferedInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Arrays;
import java.util.Enumeration;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;
import java.util.zip.ZipInputStream;

/**
 * 导出临时包结构校验服务。
 * <p>
 * 导出服务在原子发布前调用本服务，依次校验压缩包可读性、Manifest、包布局、修改资源、
 * 已编译 class、Spring Boot 嵌套 Jar 存储方式和签名策略；同一嵌套 Jar 的 class 批量校验，
 * 每个嵌套 Jar 流只扫描一次，任何错误都会阻止目标文件发布。
 * </p>
 *
 * @author 黄杰
 */
@Service
public class ExportValidationService {

    private static final String HASH_ALGORITHM = "SHA-256";
    private static final String NESTED_ARTIFACT_SEPARATOR = "!/";
    private static final String META_INF_PREFIX = "META-INF/";
    private static final String SIGNATURE_PREFIX = "SIG-";
    private static final String CHECK_ARCHIVE_READABLE = "压缩包中央目录可读取";
    private static final String CHECK_MANIFEST = "Manifest 与工作区一致";
    private static final String CHECK_LAYOUT = "包布局目录完整";
    private static final String CHECK_RESOURCES = "修改资源已进入导出包";
    private static final String CHECK_CLASSES = "编译 class 已进入正确目标";
    private static final String CHECK_STORED_JARS = "Spring Boot 嵌套 Jar 均为 STORED";
    private static final String CHECK_SIGNATURES = "签名条目符合导出策略";
    private static final String ERROR_ARCHIVE_UNREADABLE = "导出包不可读取";
    private static final String ERROR_MANIFEST_MISMATCH = "Manifest 缺失或内容不一致";
    private static final String ERROR_MANIFEST_UNEXPECTED = "导出包出现工作区不存在的 Manifest";
    private static final String ERROR_LAYOUT_PREFIX = "缺少包布局目录";
    private static final String ERROR_RESOURCE_CATEGORY = "修改资源";
    private static final String ERROR_RESOURCE_PREFIX = "修改资源未正确进入导出包";
    private static final String ERROR_COMPILED_CATEGORY = "编译产物";
    private static final String ERROR_COMPILED_PREFIX = "编译产物未正确进入导出包";
    private static final String ERROR_STORED_CATEGORY = "Spring Boot 嵌套";
    private static final String ERROR_STORED_PREFIX = "Spring Boot 嵌套 Jar 未使用 STORED";
    private static final String ERROR_SIGNATURE_CATEGORY = "失效签名";
    private static final String ERROR_SIGNATURE_PREFIX = "失效签名仍存在";

    private final WorkspaceService workspaceService;
    private final CompiledArtifactRepository artifacts;
    private final NestedArchiveReplacementService nestedArchives;

    /**
     * 创建导出结构校验服务。
     *
     * @param workspaceService 工作区服务
     * @param artifacts 已登记的源码 class 摘要
     * @param nestedArchives 已确认的整包替换基线
     */
    public ExportValidationService(WorkspaceService workspaceService, CompiledArtifactRepository artifacts,
                                   NestedArchiveReplacementService nestedArchives) {
        this.artifacts = artifacts;
        this.workspaceService = workspaceService;
        this.nestedArchives = nestedArchives;
    }

    /**
     * 校验尚未发布的临时 Jar/War。
     *
     * @param project          项目记录
     * @param archiveFile      临时导出包
     * @param changedFiles     真实修改文件清单
     * @param compiledArtifacts 已提交 class 清单
     * @param signaturesRemoved 是否选择移除失效签名
     * @return 完整校验结果
     */
    public ExportValidationResult validate(ProjectRecord project,
                                           Path archiveFile,
                                           List<String> changedFiles,
                                           List<String> compiledArtifacts,
                                           boolean signaturesRemoved) {
        ExportValidationResult result = new ExportValidationResult();
        try (ZipFile zipFile = new ZipFile(archiveFile.toFile())) {
            result.getChecks().add(CHECK_ARCHIVE_READABLE);
            validateManifest(project, zipFile, result);
            validateLayout(project, zipFile, result);
            validateChangedResources(project, zipFile, changedFiles, result);
            validateCompiledArtifacts(project, zipFile, compiledArtifacts, result);
            validateClassChanges(project, zipFile, Set.copyOf(compiledArtifacts), result);
            validateStoredNestedJars(project, zipFile, result);
            validateSignatures(zipFile, signaturesRemoved, result);
        } catch (RuntimeException | IOException exception) {
            result.getErrors().add(ERROR_ARCHIVE_UNREADABLE
                    + JarPatchConstants.MESSAGE_DETAIL_SEPARATOR + exception.getMessage());
        }
        result.setValid(result.getErrors().isEmpty());
        return result;
    }

    /** 将临时包与导入原件或已确认的整包替换基线、已提交摘要核对，识别未登记的 class 变化。 */
    private void validateClassChanges(ProjectRecord project, ZipFile output, Set<String> committed,
                                      ExportValidationResult result) throws IOException {
        Path original = workspaceService.projectRoot(project).resolve(JarPatchConstants.WORKSPACE_ORIGINAL_DIR)
                .resolve(Path.of(project.getOriginalPath()).getFileName());
        Map<String, String> hashes = artifacts.outputHashes(project.getId());
        var replacements = nestedArchives.replacements(project);
        try (ZipFile base = new ZipFile(original.toFile())) {
            compareClasses(base, output, "", hashes, committed, result);
            for (ZipEntry nested : base.stream()
                    .filter(entry -> !entry.isDirectory() && entry.getName().toLowerCase(Locale.ROOT).endsWith(".jar"))
                    .toList()) {
                ZipEntry exported = output.getEntry(nested.getName());
                String prefix = nested.getName() + NESTED_ARTIFACT_SEPARATOR;
                if (exported == null) {
                    result.getErrors().add("导出包缺少原有嵌套 JAR：" + nested.getName());
                    continue;
                }
                Path approved = nestedArchives.approvedSnapshot(project, nested.getName(), replacements);
                if (approved == null && sameEntry(nested, exported)
                        && hashes.keySet().stream().noneMatch(key -> key.startsWith(prefix))) {
                    continue;
                }
                Path staging = Files.createTempDirectory(workspaceService.compiledDir(project), ".check-");
                Path before = staging.resolve("original.jar");
                Path after = staging.resolve("exported.jar");
                try {
                    if (approved == null) {
                        try (var originalStream = base.getInputStream(nested)) {
                            Files.copy(originalStream, before);
                        }
                    }
                    try (var outputStream = output.getInputStream(exported)) {
                        Files.copy(outputStream, after);
                    }
                    Path reference = approved == null ? before : approved;
                    try (ZipFile oldJar = new ZipFile(reference.toFile()); ZipFile newJar = new ZipFile(after.toFile())) {
                        compareClasses(oldJar, newJar, prefix, hashes, committed, result);
                    }
                } finally {
                    Files.deleteIfExists(after);
                    Files.deleteIfExists(before);
                    Files.deleteIfExists(staging);
                }
            }
        }
    }

    /** 对新版本产物核对 SHA-256 和删除状态，对历史清单以外的变化阻止发布。 */
    private void compareClasses(ZipFile base, ZipFile output, String prefix, Map<String, String> hashes,
                                Set<String> committed, ExportValidationResult result) throws IOException {
        Set<String> names = new LinkedHashSet<>();
        base.stream().map(ZipEntry::getName).filter(name -> name.endsWith(".class")).forEach(names::add);
        output.stream().map(ZipEntry::getName).filter(name -> name.endsWith(".class")).forEach(names::add);
        for (String name : names) {
            String path = prefix + name;
            ZipEntry actual = output.getEntry(name);
            if (hashes.containsKey(path)) {
                String hash = null;
                if (actual != null) {
                    try (var input = output.getInputStream(actual)) {
                        hash = HexFormat.of().formatHex(digest(input));
                    }
                }
                if (!Objects.equals(hash, hashes.get(path))) {
                    result.getErrors().add("class 与最后一次编译结果不符：" + path);
                }
            } else if (!committed.contains(path) && !sameEntry(base.getEntry(name), actual)) {
                result.getErrors().add("发现未登记的 class 变化，请重新编译对应修改；如要撤回，可从原包重新导入：" + path);
            }
        }
    }

    /** 用 ZIP 中的未压缩长度和 CRC 判断未登记条目是否仍与原件一致。 */
    static boolean sameEntry(ZipEntry a, ZipEntry b) {
        return a != null && b != null && a.getSize() == b.getSize() && a.getCrc() == b.getCrc();
    }

    /**
     * 校验 Manifest 是否存在且字节与工作区一致。
     *
     * @param project 项目记录
     * @param zipFile 导出包
     * @param result  校验结果
     * @throws IOException 读取失败时抛出
     */
    private void validateManifest(ProjectRecord project,
                                  ZipFile zipFile,
                                  ExportValidationResult result) throws IOException {
        Path currentManifest = workspaceService.extractedDir(project).resolve(JarPatchConstants.MANIFEST_PATH);
        ZipEntry exportedManifest = zipFile.getEntry(JarPatchConstants.MANIFEST_PATH);
        if (Files.isRegularFile(currentManifest)) {
            if (exportedManifest == null || !sameContent(currentManifest, zipFile.getInputStream(exportedManifest))) {
                result.getErrors().add(ERROR_MANIFEST_MISMATCH);
                return;
            }
        } else if (exportedManifest != null) {
            result.getErrors().add(ERROR_MANIFEST_UNEXPECTED);
            return;
        }
        result.getChecks().add(CHECK_MANIFEST);
    }

    /**
     * 校验 Spring Boot 或 War 必需主 class 目录。
     *
     * @param project 项目记录
     * @param zipFile 导出包
     * @param result  校验结果
     */
    private void validateLayout(ProjectRecord project, ZipFile zipFile, ExportValidationResult result) {
        String requiredPrefix = null;
        if ("SPRING_BOOT_JAR".equals(project.getPackageType())) {
            requiredPrefix = JarPatchConstants.SPRING_BOOT_CLASSES_DIR + JarPatchConstants.ZIP_SEPARATOR;
        } else if ("WAR".equals(project.getPackageType())) {
            requiredPrefix = JarPatchConstants.WAR_CLASSES_DIR + JarPatchConstants.ZIP_SEPARATOR;
        }
        if (requiredPrefix != null && !containsEntryPrefix(zipFile, requiredPrefix)) {
            result.getErrors().add(ERROR_LAYOUT_PREFIX
                    + JarPatchConstants.MESSAGE_DETAIL_SEPARATOR + requiredPrefix);
            return;
        }
        result.getChecks().add(CHECK_LAYOUT);
    }

    /**
     * 校验资源修改随当前文件或其所在子包逐字节进入导出包。
     *
     * @param project      项目记录
     * @param zipFile      导出包
     * @param changedFiles 修改文件清单
     * @param result       校验结果
     * @throws IOException 读取失败时抛出
     */
    private void validateChangedResources(ProjectRecord project,
                                          ZipFile zipFile,
                                          List<String> changedFiles,
                                          ExportValidationResult result) throws IOException {
        Set<String> validatedEntries = new LinkedHashSet<>();
        for (String changedFile : changedFiles) {
            String entryName;
            if (changedFile.startsWith(JarPatchConstants.TREE_EXTRACTED_PREFIX)) {
                entryName = changedFile.substring(JarPatchConstants.TREE_EXTRACTED_PREFIX.length());
            } else if (NestedXmlService.isEntryPath(changedFile)) {
                entryName = NestedXmlService.archiveEntryName(changedFile);
            } else {
                continue;
            }
            if (!validatedEntries.add(entryName)) {
                continue;
            }
            Path currentFile = workspaceService.resolveExtracted(project, entryName);
            ZipEntry exportedEntry = zipFile.getEntry(entryName);
            if (!Files.isRegularFile(currentFile) || exportedEntry == null
                    || !sameContent(currentFile, zipFile.getInputStream(exportedEntry))) {
                result.getErrors().add(ERROR_RESOURCE_PREFIX
                        + JarPatchConstants.MESSAGE_DETAIL_SEPARATOR + changedFile);
            }
        }
        if (result.getErrors().stream().noneMatch(error -> error.startsWith(ERROR_RESOURCE_CATEGORY))) {
            result.getChecks().add(CHECK_RESOURCES);
        }
    }

    /**
     * 按嵌套 Jar 分组校验全部编译产物，并按原始清单顺序保留逐 class 的失败明细。
     *
     * @param project   项目记录
     * @param zipFile   导出包
     * @param artifacts 编译产物路径
     * @param result    校验结果
     * @throws IOException 读取失败时抛出
     */
    private void validateCompiledArtifacts(ProjectRecord project,
                                           ZipFile zipFile,
                                           List<String> artifacts,
                                           ExportValidationResult result) throws IOException {
        Map<String, Boolean> validations = new LinkedHashMap<>();
        Map<String, Set<String>> nestedArtifacts = new LinkedHashMap<>();
        for (String artifact : artifacts) {
            int separatorIndex = artifact.indexOf(NESTED_ARTIFACT_SEPARATOR);
            if (separatorIndex < 0) {
                validations.put(artifact, validateMainArtifact(project, zipFile, artifact));
            } else {
                nestedArtifacts.computeIfAbsent(artifact.substring(0, separatorIndex),
                                key -> new LinkedHashSet<>())
                        .add(artifact.substring(separatorIndex + NESTED_ARTIFACT_SEPARATOR.length()));
            }
        }
        for (Map.Entry<String, Set<String>> group : nestedArtifacts.entrySet()) {
            Set<String> matchingEntries = validateNestedArtifacts(project, zipFile, group.getKey(), group.getValue());
            for (String innerEntry : group.getValue()) {
                validations.put(group.getKey() + NESTED_ARTIFACT_SEPARATOR + innerEntry,
                        matchingEntries.contains(innerEntry));
            }
        }
        for (String artifact : artifacts) {
            if (!Boolean.TRUE.equals(validations.get(artifact))) {
                result.getErrors().add(ERROR_COMPILED_PREFIX
                        + JarPatchConstants.MESSAGE_DETAIL_SEPARATOR + artifact);
            }
        }
        if (result.getErrors().stream().noneMatch(error -> error.startsWith(ERROR_COMPILED_CATEGORY))) {
            result.getChecks().add(CHECK_CLASSES);
        }
    }

    /**
     * 校验主包 class 条目与 extracted 当前文件一致。
     *
     * @param project  项目记录
     * @param zipFile  导出包
     * @param artifact 主包 class 条目
     * @return 校验通过时返回 true
     * @throws IOException 读取失败时抛出
     */
    private boolean validateMainArtifact(ProjectRecord project, ZipFile zipFile, String artifact) throws IOException {
        ZipEntry exportedEntry = zipFile.getEntry(artifact);
        Path currentFile = workspaceService.extractedDir(project).resolve(artifact).normalize();
        return exportedEntry != null && Files.isRegularFile(currentFile)
                && sameContent(currentFile, zipFile.getInputStream(exportedEntry));
    }

    /**
     * 一次扫描导出嵌套 Jar，并与只打开一次的当前嵌套 Jar 比较全部指定 class 的 SHA-256。
     *
     * @param project    项目记录
     * @param exported   导出包
     * @param outerEntry 嵌套 Jar 条目
     * @param innerEntries 本组需要校验的嵌套 class 条目
     * @return 已找到且摘要一致的 class 条目集合；缺失条目不进入集合
     * @throws IOException 读取失败时抛出
     */
    private Set<String> validateNestedArtifacts(ProjectRecord project,
                                                ZipFile exported,
                                                String outerEntry,
                                                Set<String> innerEntries) throws IOException {
        Set<String> matchingEntries = new LinkedHashSet<>();
        ZipEntry exportedOuter = exported.getEntry(outerEntry);
        Path currentNestedJar = workspaceService.resolveExtracted(project, outerEntry);
        if (exportedOuter == null || !Files.isRegularFile(currentNestedJar)) {
            return matchingEntries;
        }
        Set<String> remaining = new LinkedHashSet<>(innerEntries);
        try (ZipFile currentZip = new ZipFile(currentNestedJar.toFile());
             ZipInputStream inputStream = new ZipInputStream(
                     new BufferedInputStream(exported.getInputStream(exportedOuter)))) {
            ZipEntry entry;
            while (!remaining.isEmpty() && (entry = inputStream.getNextEntry()) != null) {
                if (!entry.isDirectory() && remaining.remove(entry.getName())) {
                    ZipEntry currentEntry = currentZip.getEntry(entry.getName());
                    if (currentEntry != null && !currentEntry.isDirectory()) {
                        byte[] exportedDigest = digest(inputStream);
                        try (InputStream currentInput = currentZip.getInputStream(currentEntry)) {
                            if (Arrays.equals(exportedDigest, digest(currentInput))) {
                                matchingEntries.add(entry.getName());
                            }
                        }
                    }
                }
                inputStream.closeEntry();
            }
        }
        return matchingEntries;
    }

    /**
     * 校验 Spring Boot 嵌套 Jar 均使用 STORED 压缩方式。
     *
     * @param project 项目记录
     * @param zipFile 导出包
     * @param result  校验结果
     */
    private void validateStoredNestedJars(ProjectRecord project,
                                          ZipFile zipFile,
                                          ExportValidationResult result) {
        if (!"SPRING_BOOT_JAR".equals(project.getPackageType())) {
            result.getChecks().add(CHECK_STORED_JARS);
            return;
        }
        String prefix = JarPatchConstants.SPRING_BOOT_LIB_DIR + JarPatchConstants.ZIP_SEPARATOR;
        Enumeration<? extends ZipEntry> entries = zipFile.entries();
        while (entries.hasMoreElements()) {
            ZipEntry entry = entries.nextElement();
            if (entry.getName().startsWith(prefix)
                    && entry.getName().endsWith("." + JarPatchConstants.JAR_EXTENSION)
                    && entry.getMethod() != ZipEntry.STORED) {
                result.getErrors().add(ERROR_STORED_PREFIX
                        + JarPatchConstants.MESSAGE_DETAIL_SEPARATOR + entry.getName());
            }
        }
        if (result.getErrors().stream().noneMatch(error -> error.startsWith(ERROR_STORED_CATEGORY))) {
            result.getChecks().add(CHECK_STORED_JARS);
        }
    }

    /**
     * 校验选择移除签名时导出包不再包含标准签名条目。
     *
     * @param zipFile           导出包
     * @param signaturesRemoved 是否要求移除签名
     * @param result            校验结果
     */
    private void validateSignatures(ZipFile zipFile,
                                    boolean signaturesRemoved,
                                    ExportValidationResult result) {
        if (!signaturesRemoved) {
            result.getChecks().add(CHECK_SIGNATURES);
            return;
        }
        Enumeration<? extends ZipEntry> entries = zipFile.entries();
        while (entries.hasMoreElements()) {
            String entryName = entries.nextElement().getName();
            if (isSignatureEntry(entryName)) {
                result.getErrors().add(ERROR_SIGNATURE_PREFIX
                        + JarPatchConstants.MESSAGE_DETAIL_SEPARATOR + entryName);
            }
        }
        if (result.getErrors().stream().noneMatch(error -> error.startsWith(ERROR_SIGNATURE_CATEGORY))) {
            result.getChecks().add(CHECK_SIGNATURES);
        }
    }

    /**
     * 判断 Zip 中是否存在指定目录前缀。
     *
     * @param zipFile 导出包
     * @param prefix  条目前缀
     * @return 至少一个条目匹配时返回 true
     */
    private boolean containsEntryPrefix(ZipFile zipFile, String prefix) {
        Enumeration<? extends ZipEntry> entries = zipFile.entries();
        while (entries.hasMoreElements()) {
            if (entries.nextElement().getName().startsWith(prefix)) {
                return true;
            }
        }
        return false;
    }

    /**
     * 判断根 META-INF 条目是否为标准签名文件。
     *
     * @param entryName Zip 条目名
     * @return 是签名条目时返回 true
     */
    private boolean isSignatureEntry(String entryName) {
        if (!entryName.startsWith(META_INF_PREFIX)
                || entryName.substring(META_INF_PREFIX.length()).contains("/")) {
            return false;
        }
        String fileName = entryName.substring(META_INF_PREFIX.length()).toUpperCase(Locale.ROOT);
        int dotIndex = fileName.lastIndexOf('.');
        String extension = dotIndex < 0 ? JarPatchConstants.EMPTY_TEXT
                : fileName.substring(dotIndex + 1).toLowerCase(Locale.ROOT);
        return fileName.startsWith(SIGNATURE_PREFIX) || JarPatchConstants.SIGNATURE_EXTENSIONS.contains(extension);
    }

    /**
     * 比较磁盘文件和 Zip 条目流的 SHA-256。
     *
     * @param file        磁盘文件
     * @param inputStream Zip 条目流
     * @return 内容一致时返回 true
     * @throws IOException 读取失败时抛出
     */
    private boolean sameContent(Path file, InputStream inputStream) throws IOException {
        try (InputStream fileInput = Files.newInputStream(file); InputStream zipInput = inputStream) {
            return Arrays.equals(digest(fileInput), digest(zipInput));
        }
    }

    /**
     * 流式计算 SHA-256，避免把嵌套 Jar 或大文件完整读入内存。
     *
     * @param inputStream 输入流
     * @return SHA-256 字节
     * @throws IOException 读取失败时抛出
     */
    private byte[] digest(InputStream inputStream) throws IOException {
        MessageDigest messageDigest;
        try {
            messageDigest = MessageDigest.getInstance(HASH_ALGORITHM);
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException(JarPatchConstants.MESSAGE_SHA256_UNAVAILABLE, exception);
        }
        byte[] buffer = new byte[JarPatchConstants.BUFFER_SIZE];
        int length;
        while ((length = inputStream.read(buffer)) >= 0) {
            messageDigest.update(buffer, 0, length);
        }
        return messageDigest.digest();
    }
}
