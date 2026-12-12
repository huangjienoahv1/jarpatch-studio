package com.jarpatch.service;

import com.jarpatch.common.FileKind;
import com.jarpatch.common.JarPatchConstants;
import com.jarpatch.common.SearchMode;
import com.jarpatch.model.ProjectRecord;
import com.jarpatch.model.SearchResult;
import com.jarpatch.repository.FileChangeRepository;
import org.springframework.stereotype.Service;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;

/**
 * 项目文件搜索服务。
 * <p>
 * 搜索入口来自 /api/projects/{id}/search。该服务扫描 sources 与 extracted 两个工作区，
 * 搜索文件名、原始文本内容和中文 Unicode 转义还原后的内容，结果返回给前端搜索面板。
 * </p>
 *
 * @author 黄杰
 */
@Service
public class SearchService {

    private final WorkspaceService workspaceService;
    private final FileKindService fileKindService;
    private final JavaUnicodeEscapeService javaUnicodeEscapeService;
    private final ProjectSettingsService projectSettingsService;
    private final FileChangeRepository fileChangeRepository;
    private static final int UTF_8_BOM_FIRST = 0xEF;
    private static final int UTF_8_BOM_SECOND = 0xBB;
    private static final int UTF_8_BOM_THIRD = 0xBF;
    private static final int UTF_16_LE_BOM_FIRST = 0xFF;
    private static final int UTF_16_LE_BOM_SECOND = 0xFE;
    private static final int UTF_16_BE_BOM_FIRST = 0xFE;
    private static final int UTF_16_BE_BOM_SECOND = 0xFF;
    private static final String UTF_8_BOM_MARKER = "\uFEFF";
    private static final int PREVIEW_LEADING_CHARS = 12;
    private static final String PREVIEW_ELLIPSIS = "…";

    /**
     * 单次工作区扫描共用的搜索条件，避免逐行重新编译匹配规则。
     *
     * @param keyword 字面量关键词的匹配规则
     * @param mode 匹配范围
     * @param pathContains 使用正斜杠的小写路径片段
     * @author 黄杰
     */
    private record Query(Pattern keyword, SearchMode mode, String pathContains) {
    }

    /**
     * 创建项目文件搜索服务。
     *
     * @param workspaceService        工作区服务
     * @param fileKindService         文件类型识别服务
     * @param javaUnicodeEscapeService Java 中文 Unicode 转义还原服务
     * @param projectSettingsService 项目设置服务
     * @param fileChangeRepository 文件修改仓储
     */
    public SearchService(WorkspaceService workspaceService,
                         FileKindService fileKindService,
                         JavaUnicodeEscapeService javaUnicodeEscapeService,
                         ProjectSettingsService projectSettingsService,
                         FileChangeRepository fileChangeRepository) {
        this.workspaceService = workspaceService;
        this.fileKindService = fileKindService;
        this.javaUnicodeEscapeService = javaUnicodeEscapeService;
        this.projectSettingsService = projectSettingsService;
        this.fileChangeRepository = fileChangeRepository;
    }

    /**
     * 搜索项目中的 Java 和文本资源文件。
     *
     * @param project 项目记录
     * @param keyword 搜索关键词
     * @return 搜索结果列表
     * @throws IOException 读取工作区失败时抛出
     */
    public List<SearchResult> search(ProjectRecord project, String keyword) throws IOException {
        return search(project, keyword, SearchMode.ALL, JarPatchConstants.EMPTY_TEXT, true);
    }

    /**
     * 按相对路径、匹配范围和大小写选项搜索，文件名和正文分别计入同一结果上限。
     *
     * @param project 当前项目
     * @param keyword 字面量关键词
     * @param mode 匹配文件名、正文或两者
     * @param pathContains 路径片段，仅参与字符串比较，不用于构造磁盘路径
     * @param caseSensitive 关键词是否区分大小写
     * @return 按工作区扫描顺序收集的命中项
     * @throws IOException 读取工作区失败时抛出
     */
    public List<SearchResult> search(ProjectRecord project, String keyword, SearchMode mode,
                                     String pathContains, boolean caseSensitive) throws IOException {
        if (keyword == null || keyword.trim().isEmpty()) {
            throw new IllegalArgumentException(JarPatchConstants.MESSAGE_SEARCH_KEYWORD_EMPTY);
        }
        int flags = caseSensitive ? Pattern.LITERAL : Pattern.LITERAL | Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE;
        Query query = new Query(Pattern.compile(keyword.trim(), flags), mode,
                pathContains.trim().replace('\\', '/').toLowerCase(Locale.ROOT));
        List<SearchResult> results = new ArrayList<>();
        boolean namesOnly = mode == SearchMode.FILE_NAME;
        long maxFileBytes = namesOnly ? 0 : projectSettingsService.maxEditableFileBytes(project.getId());
        String defaultEncoding = namesOnly ? JarPatchConstants.UTF_8 : projectSettingsService.defaultEncoding(project.getId());
        Map<String, String> fileEncodings = namesOnly ? Map.of() : fileChangeRepository.findEncodings(project.getId());
        searchRoot(workspaceService.sourceDir(project), JarPatchConstants.TREE_SOURCE_PREFIX,
                query, maxFileBytes, defaultEncoding, fileEncodings, results);
        searchRoot(workspaceService.extractedDir(project), JarPatchConstants.TREE_EXTRACTED_PREFIX,
                query, maxFileBytes, defaultEncoding, fileEncodings, results);
        return results;
    }

    /**
     * 扫描指定根目录。
     *
     * @param root    根目录
     * @param prefix  文件树路径前缀
     * @param query 搜索条件
     * @param maxFileBytes 允许搜索内容的最大文件字节数
     * @param defaultEncoding 项目默认编码
     * @param fileEncodings 已修改文件明确编码
     * @param results 搜索结果集合
     * @throws IOException 读取目录失败时抛出
     */
    private void searchRoot(Path root,
                            String prefix,
                            Query query,
                            long maxFileBytes,
                            String defaultEncoding,
                            Map<String, String> fileEncodings,
                            List<SearchResult> results) throws IOException {
        if (!Files.exists(root) || results.size() >= JarPatchConstants.SEARCH_MAX_RESULTS) {
            return;
        }
        try (Stream<Path> stream = Files.walk(root)) {
            var iterator = stream.filter(Files::isRegularFile).iterator();
            while (iterator.hasNext() && results.size() < JarPatchConstants.SEARCH_MAX_RESULTS) {
                searchFile(root, prefix, iterator.next(), query, maxFileBytes,
                        defaultEncoding, fileEncodings, results);
            }
        }
    }

    /**
     * 在读取正文前筛选路径。文件名命中时，综合搜索仍继续检查该文件正文。
     *
     * @param root    根目录
     * @param prefix  文件树路径前缀
     * @param file    文件路径
     * @param query 搜索条件
     * @param maxFileBytes 允许搜索内容的最大文件字节数
     * @param defaultEncoding 项目默认编码
     * @param fileEncodings 已修改文件明确编码
     * @param results 搜索结果集合
     * @throws IOException 读取文件失败时抛出
     */
    private void searchFile(Path root,
                            String prefix,
                            Path file,
                            Query query,
                            long maxFileBytes,
                            String defaultEncoding,
                            Map<String, String> fileEncodings,
                            List<SearchResult> results) throws IOException {
        if (results.size() >= JarPatchConstants.SEARCH_MAX_RESULTS) {
            return;
        }
        FileKind kind = fileKindService.detect(file);
        if (!kind.isEditable()) {
            return;
        }
        String treePath = prefix + root.relativize(file).toString().replace('\\', '/');
        if (!query.pathContains().isEmpty() && !treePath.toLowerCase(Locale.ROOT).contains(query.pathContains())) {
            return;
        }
        String name = file.getFileName().toString();
        if (query.mode() != SearchMode.CONTENT && query.keyword().matcher(name).find()) {
            results.add(new SearchResult(treePath, 1, 1, name, true));
        }
        if (query.mode() == SearchMode.FILE_NAME || results.size() >= JarPatchConstants.SEARCH_MAX_RESULTS
                || Files.size(file) > maxFileBytes) {
            return;
        }
        searchFileContent(treePath, file, query.keyword(),
                kind == FileKind.JAVA ? JarPatchConstants.UTF_8 : fileEncodings.getOrDefault(treePath, defaultEncoding), results);
    }

    /**
     * 每行返回首个匹配位置。预览优先使用已解码文本，直接搜索转义串时保留原文。
     *
     * @param treePath 文件树路径
     * @param file     文件路径
     * @param keyword  搜索关键词
     * @param encoding 文件级明确编码或项目默认编码
     * @param results  搜索结果集合
     * @throws IOException 读取正文失败时抛出
     */
    private void searchFileContent(String treePath,
                                   Path file,
                                   Pattern keyword,
                                   String encoding,
                                   List<SearchResult> results) throws IOException {
        Charset charset = detectCharset(file, encoding);
        try (BufferedReader reader = Files.newBufferedReader(file, charset)) {
            Matcher match = keyword.matcher(JarPatchConstants.EMPTY_TEXT);
            String rawLine;
            int lineNumber = 0;
            while ((rawLine = reader.readLine()) != null) {
                lineNumber++;
                if (lineNumber == 1 && StandardCharsets.UTF_8.equals(charset) && rawLine.startsWith(UTF_8_BOM_MARKER)) {
                    rawLine = rawLine.substring(UTF_8_BOM_MARKER.length());
                }
                String decodedLine = javaUnicodeEscapeService.decodeChineseEscapes(rawLine);
                String display = decodedLine;
                if (!match.reset(decodedLine).find()) {
                    if (rawLine.equals(decodedLine) || !match.reset(rawLine).find()) {
                        continue;
                    }
                    display = rawLine;
                }
                int column = javaUnicodeEscapeService.originalOffset(rawLine, display, match.start()) + 1;
                results.add(new SearchResult(treePath, lineNumber, column, preview(display, match.start(), match.end()), false));
                if (results.size() >= JarPatchConstants.SEARCH_MAX_RESULTS) {
                    return;
                }
            }
        }
    }

    /**
     * 根据 BOM 识别搜索文本编码，未带 BOM 时只使用明确配置的编码。
     *
     * @param file 文本文件
     * @param encoding 文件级明确编码或项目默认编码
     * @return 搜索使用的字符集
     * @throws IOException 读取 BOM 失败时抛出
     */
    private Charset detectCharset(Path file, String encoding) throws IOException {
        try (InputStream inputStream = Files.newInputStream(file)) {
            int first = inputStream.read();
            int second = inputStream.read();
            int third = inputStream.read();
            if (first == UTF_8_BOM_FIRST && second == UTF_8_BOM_SECOND && third == UTF_8_BOM_THIRD) {
                return StandardCharsets.UTF_8;
            }
            if ((first == UTF_16_LE_BOM_FIRST && second == UTF_16_LE_BOM_SECOND)
                    || (first == UTF_16_BE_BOM_FIRST && second == UTF_16_BE_BOM_SECOND)) {
                return StandardCharsets.UTF_16;
            }
            return Charset.forName(encoding);
        }
    }

    /**
     * 在命中位置附近截取预览，保留少量前文，避免长行开头挤掉关键词或截断代理对。
     *
     * @param line 命中行
     * @param matchStart 首次匹配起点
     * @param matchEnd 首次匹配终点，不包含该位置
     * @return 预览文本
     */
    private String preview(String line, int matchStart, int matchEnd) {
        int budget = JarPatchConstants.SEARCH_PREVIEW_MAX_LENGTH - 2 * PREVIEW_ELLIPSIS.length();
        int leading = Math.min(PREVIEW_LEADING_CHARS, Math.max(0, budget - (matchEnd - matchStart)));
        int start = Math.max(0, matchStart - leading);
        if (start > 0 && Character.isLowSurrogate(line.charAt(start))) {
            start++;
        }
        int end = Math.min(line.length(), start + budget);
        if (end < line.length() && Character.isHighSurrogate(line.charAt(end - 1))) {
            end--;
        }
        return (start > 0 ? PREVIEW_ELLIPSIS : "") + line.substring(start, end).strip()
                + (end < line.length() ? PREVIEW_ELLIPSIS : "");
    }
}
