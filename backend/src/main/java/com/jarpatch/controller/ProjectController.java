package com.jarpatch.controller;

import com.jarpatch.common.ApiResponse;
import com.jarpatch.common.JarPatchConstants;
import com.jarpatch.common.SearchMode;
import com.jarpatch.config.LocalAccessProperties;
import com.jarpatch.model.AnalysisReport;
import com.jarpatch.model.DiffReport;
import com.jarpatch.model.ExportProjectRequest;
import com.jarpatch.model.FileNode;
import com.jarpatch.model.FileContentView;
import com.jarpatch.model.ImportProjectRequest;
import com.jarpatch.model.OperationResult;
import com.jarpatch.model.PatchDirectoryPreview;
import com.jarpatch.model.PatchDirectoryRequest;
import com.jarpatch.model.ProjectImportInspection;
import com.jarpatch.model.ProjectRecord;
import com.jarpatch.model.ProjectHistoryView;
import com.jarpatch.model.ProjectSettings;
import com.jarpatch.model.WorkspaceCleanupPreview;
import com.jarpatch.model.SaveContentRequest;
import com.jarpatch.model.SearchResult;
import com.jarpatch.service.AnalysisService;
import com.jarpatch.service.CompileService;
import com.jarpatch.service.ExportService;
import com.jarpatch.service.DiffService;
import com.jarpatch.service.FileContentService;
import com.jarpatch.service.FileTreeService;
import com.jarpatch.service.NestedArchiveReplacementService;
import com.jarpatch.service.NestedArchiveReplacementService.Preview;
import com.jarpatch.service.NestedArchiveReplacementService.Request;
import com.jarpatch.service.PatchDirectoryService;
import com.jarpatch.service.ProjectInspectionService;
import com.jarpatch.service.ProjectService;
import com.jarpatch.service.ProjectHistoryService;
import com.jarpatch.service.SearchService;
import com.jarpatch.service.ProjectSettingsService;
import com.jarpatch.service.WorkspaceCleanupService;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.io.IOException;
import java.util.List;

/**
 * 项目工作台 HTTP 控制器。
 * <p>
 * Electron 前端通过该控制器完成导入、项目列表、文件树、内容读写、分析、编译、补丁目录应用和导出。
 * 控制器只负责接口编排，实际执行点在对应服务层，结果写入工作区和 SQLite。
 * </p>
 *
 * @author 黄杰
 */
@RestController
@RequestMapping("/api/projects")
public class ProjectController {

    private final ProjectService projectService;
    private final FileTreeService fileTreeService;
    private final FileContentService fileContentService;
    private final AnalysisService analysisService;
    private final CompileService compileService;
    private final PatchDirectoryService patchDirectoryService;
    private final NestedArchiveReplacementService nestedArchives;
    private final ExportService exportService;
    private final SearchService searchService;
    private final ProjectInspectionService projectInspectionService;
    private final DiffService diffService;
    private final ProjectSettingsService projectSettingsService;
    private final WorkspaceCleanupService workspaceCleanupService;
    private final ProjectHistoryService projectHistoryService;

    /**
     * 创建项目控制器。
     *
     * @param projectService     项目服务
     * @param fileTreeService    文件树服务
     * @param fileContentService 文件内容服务
     * @param analysisService    分析服务
     * @param compileService     编译服务
     * @param patchDirectoryService 补丁目录预览与应用服务
     * @param nestedArchives 子包替换服务
     * @param exportService      导出服务
     * @param searchService      搜索服务
     * @param projectInspectionService 导入前预解析服务
     * @param diffService        导出前差异服务
     * @param projectSettingsService 项目设置服务
     * @param workspaceCleanupService 工作区清理服务
     * @param projectHistoryService 项目历史聚合服务
     */
    public ProjectController(ProjectService projectService,
                             FileTreeService fileTreeService,
                             FileContentService fileContentService,
                             AnalysisService analysisService,
                             CompileService compileService,
                             PatchDirectoryService patchDirectoryService,
                             NestedArchiveReplacementService nestedArchives,
                             ExportService exportService,
                             SearchService searchService,
                             ProjectInspectionService projectInspectionService,
                             DiffService diffService,
                             ProjectSettingsService projectSettingsService,
                             WorkspaceCleanupService workspaceCleanupService,
                             ProjectHistoryService projectHistoryService) {
        this.projectService = projectService;
        this.fileTreeService = fileTreeService;
        this.fileContentService = fileContentService;
        this.analysisService = analysisService;
        this.compileService = compileService;
        this.patchDirectoryService = patchDirectoryService;
        this.nestedArchives = nestedArchives;
        this.exportService = exportService;
        this.searchService = searchService;
        this.projectInspectionService = projectInspectionService;
        this.diffService = diffService;
        this.projectSettingsService = projectSettingsService;
        this.workspaceCleanupService = workspaceCleanupService;
        this.projectHistoryService = projectHistoryService;
    }

    /**
     * 查询当前项目的分析、导出校验和统一操作时间线。
     *
     * @param projectId 项目 ID
     * @return 有数量上限的历史聚合视图
     */
    @GetMapping("/{projectId}/history")
    public ApiResponse<ProjectHistoryView> history(@PathVariable("projectId") String projectId) {
        return ApiResponse.success(projectHistoryService.get(projectId));
    }

    /**
     * 读取项目级设置。
     *
     * @param projectId 项目 ID
     * @return 项目级设置
     */
    @GetMapping("/{projectId}/settings")
    public ApiResponse<ProjectSettings> getProjectSettings(@PathVariable("projectId") String projectId) {
        return ApiResponse.success(projectSettingsService.get(projectId));
    }

    /**
     * 保存项目级设置。
     *
     * @param projectId 项目 ID
     * @param settings  完整项目设置
     * @return 保存后的项目设置
     * @throws IOException JSON 设置保存失败时抛出
     */
    @PutMapping("/{projectId}/settings")
    public ApiResponse<ProjectSettings> saveProjectSettings(@PathVariable("projectId") String projectId,
                                                             @RequestBody ProjectSettings settings) throws IOException {
        return ApiResponse.success(projectSettingsService.save(projectId, settings));
    }

    /**
     * 预览独立工作区清理范围，不删除文件或项目历史。
     *
     * @param projectId 项目 ID
     * @return 路径、文件数、大小、最后使用时间和一次性确认标识
     * @throws IOException 工作区统计失败时抛出
     */
    @GetMapping("/{projectId}/workspace/cleanup-preview")
    public ApiResponse<WorkspaceCleanupPreview> previewWorkspaceCleanup(
            @PathVariable("projectId") String projectId) throws IOException {
        return ApiResponse.success(workspaceCleanupService.preview(projectId));
    }

    /**
     * 使用预览返回的一次性确认标识清理工作区，项目历史继续保留。
     *
     * @param projectId      项目 ID
     * @param confirmationId 一次性确认标识
     * @return 清理结果文案
     * @throws IOException 删除工作区失败时抛出
     */
    @DeleteMapping("/{projectId}/workspace")
    public ApiResponse<String> cleanWorkspace(@PathVariable("projectId") String projectId,
                                              @RequestParam("confirmationId") String confirmationId) throws IOException {
        workspaceCleanupService.clean(projectId, confirmationId);
        return ApiResponse.success(JarPatchConstants.MESSAGE_WORKSPACE_CLEANED);
    }

    /**
     * 读取项目相对导入基线的源码、资源和 class 差异。
     *
     * @param projectId 项目 ID
     * @return 导出前差异报告
     * @throws IOException 文件比较失败时抛出
     */
    @GetMapping("/{projectId}/diff")
    public ApiResponse<DiffReport> diff(@PathVariable("projectId") String projectId) throws IOException {
        return ApiResponse.success(diffService.compare(requireProject(projectId)));
    }

    /**
     * 导入前预解析 Jar 或 War。
     * <p>
     * 前端打开文件后先调用该接口，实际执行点是 ProjectInspectionService，只读取原始包内
     * pom.xml 和嵌套 Jar 候选项，不创建工作区、不写 SQLite。
     * </p>
     *
     * @param request 预解析请求
     * @return 导入前预解析结果
     * @throws IOException 读取原始包失败时抛出
     */
    @PostMapping("/inspect")
    public ApiResponse<ProjectImportInspection> inspectProject(@RequestBody ImportProjectRequest request) throws IOException {
        return ApiResponse.success(projectInspectionService.inspect(request.getFilePath()));
    }

    /**
     * 导入 Jar 或 War 项目。
     *
     * @param request 导入请求
     * @return 项目记录
     * @throws IOException 导入失败时抛出
     */
    @PostMapping("/import")
    public ApiResponse<ProjectRecord> importProject(@RequestBody ImportProjectRequest request) throws IOException {
        return ApiResponse.success(projectService.importProject(request.getFilePath(), request.getSelectedNestedJars(), request.getTaskId()));
    }

    /**
     * 查询本地项目历史。
     *
     * @return 项目记录列表
     */
    @GetMapping
    public ApiResponse<List<ProjectRecord>> listProjects() {
        return ApiResponse.success(projectService.findAll());
    }

    /**
     * 删除左侧项目历史记录。
     * <p>
     * 入口是前端项目历史删除按钮，实际执行点在项目服务和仓储层，结果写入 SQLite；
     * 该接口持有项目操作锁并拒绝删除有运行中任务的项目，只删除历史和关联数据库记录，
     * 不删除用户本地工作区文件。
     * </p>
     *
     * @param projectId 项目 ID
     * @return 删除结果文案
     * @throws IOException 项目操作锁内的执行链路发生 I/O 异常时抛出
     */
    @DeleteMapping("/{projectId}")
    public ApiResponse<String> deleteProjectHistory(@PathVariable("projectId") String projectId) throws IOException {
        projectService.deleteHistory(projectId);
        return ApiResponse.success(JarPatchConstants.MESSAGE_PROJECT_HISTORY_DELETED);
    }

    /**
     * 查询项目文件树。
     *
     * @param projectId 项目 ID
     * @return 文件树根节点
     * @throws IOException 读取文件树失败时抛出
     */
    @GetMapping("/{projectId}/tree")
    public ApiResponse<FileNode> tree(@PathVariable("projectId") String projectId) throws IOException {
        ProjectRecord project = requireProject(projectId);
        return ApiResponse.success(fileTreeService.buildTree(project));
    }

    /**
     * 获取快速打开面板的候选文件。
     * @param projectId 项目 ID
     * @return 文件路径、类型与无法读取的子包
     * @throws IOException 遍历目录失败时抛出
     */
    @GetMapping("/{projectId}/files/index")
    public ApiResponse<FileTreeService.OpenFileIndex> openFileIndex(@PathVariable("projectId") String projectId) throws IOException {
        return ApiResponse.success(fileTreeService.openFileIndex(requireProject(projectId)));
    }

    /**
     * 按顺序分批筛选项目方法搜索需要解析的 Java 源文件。
     *
     * @param projectId 当前项目 ID
     * @param keyword 方法名片段
     * @param paths 文件索引中的相对路径
     * @return 已处理的路径及命中的正文，未处理的路径由调用方继续提交
     * @throws IOException 项目工作区不可读时抛出
     */
    @PostMapping("/{projectId}/files/java-candidates")
    public ApiResponse<List<FileContentService.MethodCandidate>> methodCandidates(
            @PathVariable("projectId") String projectId, @RequestParam("keyword") String keyword,
            @RequestBody List<String> paths) throws IOException {
        return ApiResponse.success(fileContentService.methodCandidates(requireProject(projectId), paths, keyword));
    }

    /**
     * 按前端目录展开动作查询一个目录的直接子节点。
     *
     * @param projectId 项目 ID
     * @param path sources 或 extracted 下的目录路径
     * @return 已排序的直接子节点
     * @throws IOException 读取目录失败时抛出
     */
    @GetMapping("/{projectId}/tree/children")
    public ApiResponse<List<FileNode>> treeChildren(@PathVariable("projectId") String projectId,
                                                    @RequestParam("path") String path) throws IOException {
        ProjectRecord project = requireProject(projectId);
        return ApiResponse.success(fileTreeService.loadChildren(project, path));
    }

    /**
     * 读取指定文件的导入基线，供编辑器对比未保存的草稿。
     * @param projectId 项目 ID
     * @param path 工作区文件路径
     * @param encoding 编辑器当前编码
     * @return 基线文本视图，新增文件返回空数据
     * @throws IOException 读取原件失败时抛出
     */
    @GetMapping("/{projectId}/files/baseline")
    public ApiResponse<FileContentView> baseline(@PathVariable("projectId") String projectId,
            @RequestParam("path") String path, @RequestParam("encoding") String encoding) throws IOException {
        return ApiResponse.success(fileContentService.readEditorBaseline(requireProject(projectId), path, encoding));
    }

    /**
     * 读取文件内容。
     *
     * @param projectId 项目 ID
     * @param path      文件树相对路径
     * @return 文件内容
     * @throws IOException 读取失败时抛出
     */
    @GetMapping("/{projectId}/files/content")
    public ApiResponse<FileContentView> readContent(@PathVariable("projectId") String projectId, @RequestParam("path") String path) throws IOException {
        ProjectRecord project = requireProject(projectId);
        return ApiResponse.success(fileContentService.read(project, path, null));
    }

    /**
     * 使用用户明确选择的文件编码读取内容；空值继续使用项目默认编码。
     *
     * @param projectId 项目 ID
     * @param path      文件树相对路径
     * @param encoding  文件级明确编码，可为空
     * @return 文件内容
     * @throws IOException 读取失败时抛出
     */
    @GetMapping(value = "/{projectId}/files/content", params = "encoding")
    public ApiResponse<FileContentView> readContentWithEncoding(@PathVariable("projectId") String projectId,
                                                                 @RequestParam("path") String path,
                                                                 @RequestParam("encoding") String encoding) throws IOException {
        return ApiResponse.success(fileContentService.read(requireProject(projectId), path, encoding));
    }

    /**
     * 保存文件内容。
     *
     * @param projectId 项目 ID
     * @param request   保存请求
     * @return 保存结果
     * @throws IOException 写入失败时抛出
     */
    @PutMapping("/{projectId}/files/content")
    public ApiResponse<FileContentView> saveContent(@PathVariable("projectId") String projectId, @RequestBody SaveContentRequest request) throws IOException {
        ProjectRecord project = requireProject(projectId);
        return ApiResponse.success(fileContentService.save(project, request.getPath(), request.getContent(),
                request.getExpectedHash(), request.getEncoding()));
    }

    /**
     * 按用户选择的范围搜索工作区文件，保留仅传关键词的调用方式。
     *
     * @param projectId 项目 ID
     * @param keyword   搜索关键词
     * @param mode 文件名、正文或两者
     * @param pathContains 工作区相对路径包含的片段
     * @param caseSensitive 关键词是否区分大小写
     * @return 搜索结果列表
     * @throws IOException 搜索失败时抛出
     */
    @GetMapping("/{projectId}/search")
    public ApiResponse<List<SearchResult>> search(@PathVariable("projectId") String projectId,
                                                  @RequestParam("keyword") String keyword,
                                                  @RequestParam(value = "mode", defaultValue = "ALL") SearchMode mode,
                                                  @RequestParam(value = "pathContains", defaultValue = "") String pathContains,
                                                  @RequestParam(value = "caseSensitive", defaultValue = "true") boolean caseSensitive) throws IOException {
        ProjectRecord project = requireProject(projectId);
        return ApiResponse.success(searchService.search(project, keyword, mode, pathContains, caseSensitive));
    }

    /**
     * 执行项目结构分析。
     *
     * @param projectId 项目 ID
     * @return 分析报告
     * @throws IOException 分析失败时抛出
     */
    @PostMapping("/{projectId}/analyze")
    public ApiResponse<AnalysisReport> analyze(@PathVariable("projectId") String projectId,
                                               @RequestHeader(value = "X-Task-Id", required = false) String taskId) throws IOException {
        ProjectRecord project = requireProject(projectId);
        return ApiResponse.success(analysisService.analyze(project, taskId));
    }

    /**
     * 编译已修改 Java 文件。
     *
     * @param approval 用户已核对的补丁清单摘要
     * @param taskId 预创建的编译任务
     * @param projectId 项目 ID
     * @return 编译结果
     * @throws IOException          编译文件读写失败时抛出
     * @throws InterruptedException javac 执行被中断时抛出
     */
    @PostMapping("/{projectId}/compile")
    public ApiResponse<OperationResult> compile(@PathVariable("projectId") String projectId,
                                                @RequestHeader(value = LocalAccessProperties.PATCH_APPROVAL_HEADER, required = false) String approval,
                                                @RequestHeader(value = "X-Task-Id", required = false) String taskId) throws IOException, InterruptedException {
        ProjectRecord project = requireProject(projectId);
        return ApiResponse.success(compileService.compile(project, taskId, approval));
    }

    /**
     * 预览目录中的 Java 源码与 class 对应的包内目标。
     *
     * @param projectId 当前项目
     * @param request 用户选择的本机目录
     * @return 只读的匹配清单及确认标识
     */
    @PostMapping("/{projectId}/patch-directory/preview")
    public ApiResponse<PatchDirectoryPreview> previewPatchDirectory(@PathVariable("projectId") String projectId,
                                                                    @RequestBody PatchDirectoryRequest request)
            throws IOException {
        return ApiResponse.success(patchDirectoryService.preview(requireProject(projectId), request.directory()));
    }

    /**
     * 应用已确认的目录补丁，统一写回工作区并登记类产物。
     *
     * @param projectId 当前项目
     * @param request 与预览匹配的目录及确认标识
     * @param taskId 预创建任务 ID
     * @return 已写回的包内类清单
     */
    @PostMapping("/{projectId}/patch-directory/apply")
    public ApiResponse<OperationResult> applyPatchDirectory(@PathVariable("projectId") String projectId,
                                                            @RequestBody PatchDirectoryRequest request,
                                                            @RequestHeader(value = "X-Task-Id", required = false) String taskId)
            throws IOException, InterruptedException {
        return ApiResponse.success(patchDirectoryService.apply(
                requireProject(projectId), request.directory(), request.confirmation(), taskId));
    }

    /**
     * 导出修改后的 Jar 或 War。
     *
     * @param projectId 项目 ID
     * @param request   导出请求
     * @return 导出结果
     * @throws IOException          导出失败时抛出
     * @throws InterruptedException 项目互斥锁执行链路被中断时抛出
     */
    @PostMapping("/{projectId}/export")
    public ApiResponse<OperationResult> export(@PathVariable("projectId") String projectId,
                                               @RequestBody(required = false) ExportProjectRequest request)
            throws IOException, InterruptedException {
        ProjectRecord project = requireProject(projectId);
        String outputPath = request == null ? null : request.getOutputPath();
        String taskId = request == null ? null : request.getTaskId();
        String signaturePolicy = request == null ? null : request.getSignaturePolicy();
        return ApiResponse.success(exportService.export(project, outputPath, taskId, signaturePolicy));
    }

    /**
     * 预览整包替换，可指定目标或由本地文件名自动定位。
     *
     * @param projectId 当前项目 ID
     * @param request 本地文件路径及可选的目标子包
     * @return 文件详情与供确认使用的摘要
     * @throws IOException 读取归档失败时抛出
     */
    @PostMapping("/{projectId}/nested-archive/preview")
    public ApiResponse<Preview> previewNestedArchive(@PathVariable("projectId") String projectId,
                                                      @RequestBody Request request) throws IOException {
        return ApiResponse.success(nestedArchives.preview(requireProject(projectId), request));
    }

    /**
     * 校验已确认的摘要并将新包写入当前项目。
     *
     * @param projectId 当前项目 ID
     * @param request 替换预览确认的来源、目标及摘要
     * @return 是否实际执行替换
     * @throws IOException 归档读写或回滚失败时抛出
     */
    @PostMapping("/{projectId}/nested-archive/replace")
    public ApiResponse<Boolean> replaceNestedArchive(@PathVariable("projectId") String projectId,
                                                      @RequestBody Request request) throws IOException {
        return ApiResponse.success(nestedArchives.replace(requireProject(projectId), request));
    }

    /**
     * 查询项目，不存在时抛出清晰业务错误。
     *
     * @param projectId 项目 ID
     * @return 项目记录
     */
    private ProjectRecord requireProject(String projectId) {
        ProjectRecord project = projectService.findById(projectId)
                .orElseThrow(() -> new IllegalArgumentException(JarPatchConstants.MESSAGE_PROJECT_NOT_FOUND));
        if (project.getWorkspaceCleanedAt() != null) {
            throw new IllegalStateException(JarPatchConstants.MESSAGE_WORKSPACE_ALREADY_CLEANED);
        }
        return project;
    }
}
