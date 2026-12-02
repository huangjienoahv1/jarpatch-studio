package com.jarpatch.service;

import com.jarpatch.common.JarPatchConstants;
import com.jarpatch.model.DiffReport;
import com.jarpatch.model.FileContentView;
import com.jarpatch.model.FileDiff;
import com.jarpatch.model.ProjectRecord;
import com.jarpatch.repository.CompiledArtifactRepository;
import com.jarpatch.repository.FileChangeRepository;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;

/**
 * 项目导出前可靠差异服务。
 * <p>
 * 服务从导入时固定 baseline 与当前工作区收集可编辑文件并按原始字节 SHA-256 比较，
 * 返回真实源码/资源差异。已保存的子包 XML 从导入原件和当前子包读取；class 清单使用编译和补丁产物记录。
 * </p>
 *
 * @author 黄杰
 */
@Service
public class DiffService {

    private static final String CATEGORY_SOURCE = "SOURCE";
    private static final String CATEGORY_RESOURCE = "RESOURCE";
    private static final String STATUS_ADDED = "ADDED";
    private static final String STATUS_MODIFIED = "MODIFIED";
    private static final String STATUS_DELETED = "DELETED";

    private final WorkspaceService workspaceService;
    private final FileKindService fileKindService;
    private final FileContentService fileContentService;
    private final CompiledArtifactRepository compiledArtifactRepository;
    private final FileChangeRepository fileChangeRepository;
    private final ProjectSettingsService projectSettingsService;

    /**
     * 创建项目差异服务。
     *
     * @param workspaceService          工作区服务
     * @param fileKindService           文件类型服务
     * @param fileContentService        保真文件读取服务
     * @param compiledArtifactRepository 编译产物仓储
     * @param fileChangeRepository 文件修改仓储
     * @param projectSettingsService 项目设置服务
     */
    public DiffService(WorkspaceService workspaceService,
                       FileKindService fileKindService,
                       FileContentService fileContentService,
                       CompiledArtifactRepository compiledArtifactRepository,
                       FileChangeRepository fileChangeRepository,
                       ProjectSettingsService projectSettingsService) {
        this.workspaceService = workspaceService;
        this.fileKindService = fileKindService;
        this.fileContentService = fileContentService;
        this.compiledArtifactRepository = compiledArtifactRepository;
        this.fileChangeRepository = fileChangeRepository;
        this.projectSettingsService = projectSettingsService;
    }

    /**
     * 生成项目当前相对导入基线的完整差异报告。
     *
     * @param project 项目记录
     * @return 源码、资源和 class 产物清单
     * @throws IOException 遍历或读取文件失败时抛出
     */
    public DiffReport compare(ProjectRecord project) throws IOException {
        Set<String> paths = new TreeSet<>();
        collectEditablePaths(workspaceService.baselineDir(project), paths);
        collectEditablePaths(workspaceService.projectRoot(project), paths);
        fileChangeRepository.findPaths(project.getId()).stream()
                .filter(NestedXmlService::isEntryPath).forEach(paths::add);

        var entries = compiledArtifactRepository.entriesBySource(project.getId());
        List<FileDiff> sourceDiffs = new ArrayList<>();
        List<FileDiff> resourceDiffs = new ArrayList<>();
        for (String path : paths) {
            FileDiff fileDiff = compareFile(project, path);
            if (fileDiff == null) {
                continue;
            }
            if (CATEGORY_SOURCE.equals(fileDiff.getCategory())) {
                fileDiff.setCompiledEntries(entries.getOrDefault(path, List.of()));
                sourceDiffs.add(fileDiff);
            } else {
                resourceDiffs.add(fileDiff);
            }
        }

        addArchiveDiffs(project, resourceDiffs);

        DiffReport report = new DiffReport();
        report.setSourceDiffs(sourceDiffs);
        report.setResourceDiffs(resourceDiffs);
        report.setCompiledArtifacts(compiledArtifactRepository.findCommittedPaths(project.getId()));
        return report;
    }

    /**
     * 将已确认的整包替换作为资源差异显示，归档以摘要表示。
     *
     * @param project 当前项目
     * @param resourceDiffs 输出资源差异列表
     * @throws IOException 工作区子包无法读取时抛出
     */
    private void addArchiveDiffs(ProjectRecord project, List<FileDiff> resourceDiffs) throws IOException {
        var replacements = fileChangeRepository.archiveReplacements(project.getId());
        for (String path : new TreeSet<>(replacements.keySet())) {
            var replacement = replacements.get(path);
            Path current = resolveCurrentPath(project, path);
            String hash = Files.isRegularFile(current) ? NestedArchiveReplacementService.archiveHash(current) : null;
            if (replacement.originalHash().equals(hash)) {
                continue;
            }
            FileDiff diff = new FileDiff();
            diff.setPath(path);
            diff.setCategory(CATEGORY_RESOURCE);
            diff.setStatus(hash == null ? STATUS_DELETED : STATUS_MODIFIED);
            diff.setOriginalHash(replacement.originalHash());
            diff.setCurrentHash(hash);
            diff.setOriginalContent("SHA-256 " + replacement.originalHash());
            diff.setCurrentContent(hash == null ? null : "SHA-256 " + hash);
            resourceDiffs.add(diff);
        }
    }

    /**
     * 收集工作区或 baseline 下 sources、extracted 两类可编辑文件路径。
     *
     * @param root  项目根或 baseline 根
     * @param paths 输出路径集合
     * @throws IOException 遍历失败时抛出
     */
    private void collectEditablePaths(Path root, Set<String> paths) throws IOException {
        collectEditableRoot(root.resolve(JarPatchConstants.WORKSPACE_SOURCE_DIR),
                JarPatchConstants.WORKSPACE_SOURCE_DIR, paths);
        collectEditableRoot(root.resolve(JarPatchConstants.WORKSPACE_EXTRACTED_DIR),
                JarPatchConstants.WORKSPACE_EXTRACTED_DIR, paths);
    }

    /**
     * 收集单个文件树根目录的可编辑文件。
     *
     * @param fileRoot 文件根目录
     * @param prefix   文件树前缀
     * @param paths    输出路径集合
     * @throws IOException 遍历失败时抛出
     */
    private void collectEditableRoot(Path fileRoot, String prefix, Set<String> paths) throws IOException {
        if (!Files.isDirectory(fileRoot)) {
            return;
        }
        try (var stream = Files.walk(fileRoot)) {
            stream.filter(Files::isRegularFile)
                    .filter(path -> fileKindService.detect(path).isEditable())
                    .map(path -> prefix + JarPatchConstants.ZIP_SEPARATOR
                            + fileRoot.relativize(path).toString().replace('\\', '/'))
                    .forEach(paths::add);
        }
    }

    /**
     * 比较单个文件的 baseline 与当前内容。
     *
     * @param project 项目记录
     * @param path    文件树路径
     * @return 有差异时返回差异模型，无差异时返回 null
     * @throws IOException 文件读取失败时抛出
     */
    private FileDiff compareFile(ProjectRecord project, String path) throws IOException {
        String encoding = path.endsWith("." + JarPatchConstants.JAVA_EXTENSION) ? JarPatchConstants.UTF_8
                : fileChangeRepository.findEncoding(project.getId(), path)
                .orElseGet(() -> projectSettingsService.defaultEncoding(project.getId()));
        FileContentView baseline;
        FileContentView current;
        if (NestedXmlService.isEntryPath(path)) {
            baseline = fileContentService.readNestedBaseline(project, path, encoding);
            current = fileContentService.readNestedCurrent(project, path, encoding, false);
        } else {
            Path baselinePath = workspaceService.resolveBaseline(project, path);
            Path currentPath = resolveCurrentPath(project, path);
            baseline = Files.isRegularFile(baselinePath) ? fileContentService.readPath(baselinePath, encoding) : null;
            current = Files.isRegularFile(currentPath) ? fileContentService.readPath(currentPath, encoding) : null;
        }
        if (baseline == null && current == null
                || baseline != null && current != null && baseline.getContentHash().equals(current.getContentHash())) {
            return null;
        }

        FileDiff diff = new FileDiff();
        diff.setPath(path);
        diff.setCategory(path.startsWith(JarPatchConstants.TREE_SOURCE_PREFIX) ? CATEGORY_SOURCE : CATEGORY_RESOURCE);
        diff.setStatus(baseline == null ? STATUS_ADDED : current == null ? STATUS_DELETED : STATUS_MODIFIED);
        diff.setOriginalHash(baseline == null ? null : baseline.getContentHash());
        diff.setCurrentHash(current == null ? null : current.getContentHash());
        diff.setOriginalContent(baseline == null ? null : baseline.getContent());
        diff.setCurrentContent(current == null ? null : current.getContent());
        return diff;
    }

    /**
     * 解析当前工作区内的 sources 或 extracted 文件路径。
     *
     * @param project 项目记录
     * @param path    文件树路径
     * @return 当前文件绝对路径
     */
    private Path resolveCurrentPath(ProjectRecord project, String path) {
        if (path.startsWith(JarPatchConstants.TREE_SOURCE_PREFIX)) {
            return workspaceService.resolveSource(project,
                    path.substring(JarPatchConstants.TREE_SOURCE_PREFIX.length()));
        }
        if (path.startsWith(JarPatchConstants.TREE_EXTRACTED_PREFIX)) {
            return workspaceService.resolveExtracted(project,
                    path.substring(JarPatchConstants.TREE_EXTRACTED_PREFIX.length()));
        }
        throw new IllegalArgumentException(JarPatchConstants.MESSAGE_FILE_OUT_OF_WORKSPACE);
    }
}
