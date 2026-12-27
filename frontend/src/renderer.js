const TOAST_AUTO_CLOSE_MS = 3200;
const NOTICE_TYPE_SUCCESS = 'success';
const NOTICE_TYPE_ERROR = 'error';
const NOTICE_TYPE_INFO = 'info';
const MESSAGE_OPEN_CANCELED = '已取消打开文件';
const MESSAGE_INSPECTING = '正在解析 pom.xml 和嵌套 Jar';
const MESSAGE_INSPECT_FAILED = '预解析失败';
const MESSAGE_IMPORT_SELECTION_CANCELED = '已取消导入';
const MESSAGE_IMPORTING = '正在导入文件';
const MESSAGE_IMPORT_SUCCESS = '导入完成';
const MESSAGE_IMPORT_FAILED = '导入失败';
const MESSAGE_FILE_OPEN_FAILED = '打开文件失败';
const MESSAGE_FILE_BINARY_READONLY = '二进制文件只支持查看，不支持编辑';
const MESSAGE_NESTED_JAR_NO_XML = '此子包没有可查看的 XML';
const LABEL_NESTED_XML = '子包 XML';
const LABEL_NESTED_XML_READONLY = '子包 XML · 已签名，只读';
const LABEL_REPLACE_NESTED_ARCHIVE = '替换子包';
const MESSAGE_NESTED_ARCHIVE_IDENTICAL = '所选 JAR 与当前子包内容相同';
const MESSAGE_NESTED_ARCHIVE_REPLACED = '子包已替换，点击「导出」生成新主包';
const MESSAGE_FILE_SIGNATURE_READONLY = '签名文件只支持查看，不支持编辑';
const MESSAGE_SEARCH_KEYWORD_EMPTY = '请输入搜索关键词';
const MESSAGE_SEARCH_SUCCESS = '搜索完成';
const MESSAGE_SEARCH_FAILED = '搜索失败';
const SEARCH_COLLAPSE_ALL = '全部折叠';
const SEARCH_EXPAND_ALL = '全部展开';
const SEARCH_MODE_ALL = 'ALL';
const SEARCH_OPTIONS_LABEL = '搜索选项';
// 与后端 JarPatchConstants.SEARCH_MAX_RESULTS 保持一致。
const PROJECT_SEARCH_LIMIT = 200;
const SEARCH_HISTORY_LIMIT = 30;
const SEARCH_HISTORY_TITLE = '项目搜索历史';
const searchHistory = [];
let refreshOpenSearchFiles = null;
const MESSAGE_SAVE_SUCCESS = '保存完成';
const MESSAGE_SAVE_UNCHANGED = '文件内容未变化，未写入磁盘';
const MESSAGE_SAVE_FAILED = '保存失败';
const MESSAGE_UNICODE_PREVIEW_EMPTY = '当前文件没有可预览的中文 Unicode 转义';
const MESSAGE_ANALYZE_SUCCESS = '分析完成';
const MESSAGE_ANALYZE_FAILED = '分析失败';
const MESSAGE_DIFF_LOAD_FAILED = '读取差异失败';
const MESSAGE_DIFF_EMPTY = '当前工作区与导入基线一致，且没有已提交编译产物';
const MESSAGE_DIFF_METADATA_ONLY = '文本内容一致，文件字节有变化（例如 BOM 或换行符）。';
const MESSAGE_SIGNATURE_POLICY_CONFIRM = '是否移除原包中会因修改而失效的签名文件？\n\n选择“确定”：移除失效签名并导出未签名包。\n选择“取消”：保留签名；若包已有修改，后端会阻止导出。';
const MESSAGE_COMPILE_SUCCESS = '编译完成';
const MESSAGE_COMPILE_FAILED = '编译失败';
const LABEL_STALE_PROBLEM = '（上次编译）';
const MESSAGE_PROBLEM_COPY_FAILED = '复制问题失败';
const LABEL_APPLY_PATCH = '应用补丁';
const MESSAGE_EXPORT_CANCELED = '已取消导出';
const MESSAGE_EXPORT_SUCCESS = '导出完成';
const MESSAGE_EXPORT_FAILED = '导出失败';
const MESSAGE_SETTINGS_LOADING = '正在读取 JDK 配置';
const MESSAGE_SETTINGS_LOAD_FAILED = '读取 JDK 配置失败';
const MESSAGE_SETTINGS_SAVE_FAILED = '保存 JDK 配置失败';
const MESSAGE_SETTINGS_SAVE_SUCCESS = 'JDK 配置已保存';
const MESSAGE_DEVELOPMENT_SETTINGS_SAVE_SUCCESS = '开发能力配置已保存';
const MESSAGE_DEVELOPMENT_SETTINGS_LOAD_FAILED = '读取开发能力配置失败';
const MESSAGE_DEVELOPMENT_SETTINGS_SUMMARY = '分别配置项目编译 JDK、Java 语言服务器和 AI 代码助手';
const MESSAGE_DEVELOPMENT_SETTINGS_PARTIAL = '配置未全部保存';
const MESSAGE_COMPILE_JDK_LABEL = '编译 JDK';
const MESSAGE_DEVELOPMENT_SETTINGS_LABEL = '开发能力';
const MESSAGE_AI_KEY_SAVED = 'AI API Key 已由系统安全存储加密保存。';
const MESSAGE_AI_KEY_EMPTY = '尚未保存 AI API Key。本机或内网 IPv4 端点无鉴权时可留空。';
const MESSAGE_LANGUAGE_SERVER_NOT_CONFIGURED = 'Java 智能未启用；Monaco 基础编辑功能可用';
const MESSAGE_LANGUAGE_SERVER_UNAVAILABLE = 'Java 智能启动失败';
const MESSAGE_ORGANIZE_IMPORTS_EMPTY = '没有可整理的 import';
const MESSAGE_ORGANIZE_IMPORTS_SUCCESS = 'import 已整理，请检查后保存';
const MESSAGE_AI_NOT_CONFIGURED = 'AI 代码助手尚未启用，请先打开开发能力配置';
const MESSAGE_AI_RUNNING = 'AI 正在处理代码';
const MESSAGE_AI_FAILED = 'AI 代码助手执行失败';
const MESSAGE_AI_STALE_RESULT = 'AI 处理期间代码已变化，结果未应用';
const MESSAGE_AI_APPLIED = 'AI 修改已应用到编辑器，请检查后保存';
const MESSAGE_AI_INLINE_REQUESTED = '正在请求 AI 行内补全，返回后按 Tab 接受';
const MESSAGE_AI_PREVIEW_DEFAULT = 'AI 结果会先在这里预览，不会自动覆盖源码。';
const MESSAGE_AI_CONTEXT_SELECTION = '将发送当前选区';
const MESSAGE_AI_CONTEXT_FILE = '未选择代码，将发送当前文件';
const MESSAGE_AI_CONTEXT_SUFFIX = '个字符';
const MESSAGE_AI_RESULT_EXPLANATION = 'AI 已返回解释，不会修改代码。';
const MESSAGE_AI_RESULT_REPLACEMENT = 'AI 已返回修改建议；确认预览内容后可应用到编辑器。';
const MESSAGE_AI_NO_FILE = '请先打开需要处理的文件';
const BUTTON_TEXT_AI_RUN = '运行 AI';
const BUTTON_TEXT_AI_RUNNING = 'AI 处理中...';
const MESSAGE_PROJECT_SETTINGS_LOAD_FAILED = '读取项目设置失败';
const MESSAGE_PROJECT_SETTINGS_SAVE_FAILED = '保存项目设置失败';
const MESSAGE_PROJECT_SETTINGS_SAVE_SUCCESS = '项目设置已保存';
const MESSAGE_PROJECT_HISTORY_LOAD_FAILED = '读取项目历史失败';
const MESSAGE_WORKSPACE_CLEANUP_FAILED = '工作区清理失败';
const MESSAGE_WORKSPACE_CLEANUP_SUCCESS = '工作区已清理，项目历史仍然保留';
const MESSAGE_WORKSPACE_CLEANUP_CONFIRM = '确认清理以下工作区吗？此操作会删除工作区文件，但保留项目历史。';
const MESSAGE_ERROR_GUIDE_LOAD_FAILED = '读取错误向导失败';
const MESSAGE_UNSAVED_CHANGES_CONFIRM = '列出的文件有未保存修改，确认放弃这些修改吗？';
const MESSAGE_UNSAVED_CHANGES = '未保存';
const MESSAGE_UNSAVED_CHANGES_BLOCK_ACTION = '有标签页尚未保存，请先保存再执行该操作';
const MESSAGE_WORKSPACE_CLEANED_MARKER = '工作区已清理';
const MESSAGE_ERROR_GUIDE_LOADING = '正在读取排错向导...';
const EMPTY_JSON_OBJECT = '{}';
const MESSAGE_PROJECT_HISTORY_EMPTY = '暂无项目历史';
const MESSAGE_PROJECT_HISTORY_DELETE = '删除';
const MESSAGE_PROJECT_HISTORY_DELETE_CONFIRM_PREFIX = '确认从项目历史删除“';
const MESSAGE_PROJECT_HISTORY_DELETE_CONFIRM_SUFFIX = '”？这只会移除历史记录，不会删除本地工作区文件。';
const MESSAGE_PROJECT_HISTORY_DELETE_SUCCESS = '项目历史已删除';
const MESSAGE_PROJECT_HISTORY_DELETE_FAILED = '项目历史删除失败';
const MESSAGE_PROJECT_HISTORY_DELETE_WITH_WORKSPACE = '是否先预览并清理该项目工作区，再删除历史？\n\n选择“确定”：预览确认清理后删除历史。\n选择“取消”：下一步可选择仅删除历史或放弃。';
const MESSAGE_PROJECT_HISTORY_DELETE_ONLY = '确认仅删除项目历史并保留工作区吗？保留的目录稍后可在“孤立工作区”中预览清理。';
const MESSAGE_ORPHAN_WORKSPACE_EMPTY = '没有发现孤立工作区';
const MESSAGE_ORPHAN_WORKSPACE_CLEAN_SUCCESS = '孤立工作区已清理';
const MESSAGE_ORPHAN_WORKSPACE_CLEAN_FAILED = '孤立工作区清理失败';
const MESSAGE_PROJECT_NOT_OPENED = '未打开项目';
const MESSAGE_PROJECT_OPEN_TIP = '请选择一个 Jar 或 War 文件开始';
const MESSAGE_FILE_TREE_EMPTY = '暂无文件';
const MESSAGE_ACTIVE_FILE_EMPTY = '未选择文件';
const MESSAGE_ACTIVE_FILE_TIP = '请选择左侧可编辑文件';
const MESSAGE_ANALYSIS_EMPTY = '执行分析后显示包结构、依赖和导出风险';
const MESSAGE_ANALYSIS_NOT_RUN = '未分析';
const MESSAGE_ANALYSIS_NO_RISK = '无风险';
const MESSAGE_ANALYSIS_RISK_COUNT_SUFFIX = '项风险';
const MESSAGE_FILE_TREE_LOADING = '正在加载文件树';
const MESSAGE_TASK_IDLE = '未启动任务';
const MESSAGE_TASK_IDLE_DETAIL = '先创建任务再连接实时日志';
const MESSAGE_TASK_CONNECTING = '正在连接任务日志';
const MESSAGE_TASK_CONNECTED = '任务日志已连接';
const MESSAGE_TASK_CANCELING = '正在取消任务';
const MESSAGE_TASK_CANCELED = '任务已取消';
const MESSAGE_TASK_COMPLETED = '任务已完成';
const MESSAGE_TASK_FAILED = '任务已失败';
const MESSAGE_TASK_CANCEL_FAILED = '取消任务失败';
const MESSAGE_TASK_START_FAILED = '任务启动失败';
const MESSAGE_TASK_IN_PROGRESS = '已有任务正在执行，请等待当前任务结束';
const MESSAGE_TASK_LOG_UNAVAILABLE = '任务日志连接失败';
const MESSAGE_DIAGNOSTIC_EXPORT_SUCCESS = '脱敏诊断信息已导出';
const MESSAGE_DIAGNOSTIC_EXPORT_FAILED = '导出诊断信息失败';
const MESSAGE_TASK_LABEL_IMPORT = '导入';
const MESSAGE_TASK_LABEL_ANALYZE = '分析';
const MESSAGE_TASK_LABEL_COMPILE = '编译';
const MESSAGE_TASK_LABEL_EXPORT = '导出';
const MESSAGE_SETTINGS_SUMMARY = '保存后编译服务会优先使用这里配置的 JDK 路径';
const MESSAGE_SETTINGS_TIP = '请选择 JDK 安装目录，保存时会校验 bin 目录下的 javac。';
const MESSAGE_BUNDLED_JDK_NOT_INCLUDED = '未内置编译 JDK';
const MESSAGE_BUNDLED_JDK_LOAD_FAILED = '无法读取内置 JDK 版本';
const MESSAGE_SETTINGS_PLACEHOLDER = '例如：C:\\Program Files\\Java\\jdk-17';
const TASK_TYPE_IMPORT = 'IMPORT';
const TASK_TYPE_ANALYZE = 'ANALYZE';
const TASK_TYPE_COMPILE = 'COMPILE';
const TASK_TYPE_PATCH_DIRECTORY = 'PATCH_DIRECTORY';
const TASK_TYPE_EXPORT = 'EXPORT';
const MESSAGE_TASK_CANCEL_BUTTON = '取消任务';
const MESSAGE_TASK_PANEL_LABEL = '任务状态';
const MESSAGE_TASK_PANEL_READY = '等待开始';
const MESSAGE_TASK_PANEL_RUNNING = '执行中';
const MESSAGE_TASK_PANEL_DONE = '执行完成';
const MESSAGE_TASK_PANEL_FAILED = '执行失败';
const MESSAGE_TASK_PANEL_CANCELED = '已取消';
const MESSAGE_TASK_PROGRESS_PATTERN = /^\[(\d+)%\]\s*(.*)$/;
const BUTTON_TEXT_ANALYZE = '分析';
const BUTTON_TEXT_COMPILE = '编译';
const BUTTON_SAVE_COMPILE = '全部保存并编译';
const BUTTON_TEXT_EXPORT = '导出';
const BUTTON_TEXT_COMPILE_RUNNING = '编译中...';
const BUTTON_TEXT_EXPORT_RUNNING = '导出中...';
const BUTTON_TEXT_UNICODE_PREVIEW = '中文预览';
const BUTTON_TEXT_UNICODE_SOURCE = '返回原文';
const AI_ACTION_EXPLAIN = 'EXPLAIN';
const AI_ACTION_FIX = 'FIX';
const AI_ACTION_REFACTOR = 'REFACTOR';
const AI_ACTION_COMPLETE = 'COMPLETE';
const AI_RESULT_TYPE_REPLACEMENT = 'replacement';
const AI_CONTEXT_MAX_SOURCE_CHARACTERS = 60000;
const DIAGNOSTIC_DEFAULT_FILE_NAME = 'jarpatch-studio-diagnostics.json';
const JSON_INDENT_SPACES = 2;
const STORAGE_KEY_TREE_PANEL_WIDTH = 'jarpatch.treePanelWidth';
const STORAGE_KEY_THEME = 'jarpatch.uiTheme';
const STORAGE_KEY_LOG_HEIGHT = 'jarpatch.logPanelHeight';
const STORAGE_KEY_LOG_COLLAPSED = 'jarpatch.logPanelCollapsed';
const THEME_DARK = 'dark';
const THEME_LIGHT = 'light';
const LABEL_SWITCH_TO_LIGHT = '切换浅色主题';
const LABEL_SWITCH_TO_DARK = '切换深色主题';
const TREE_PANEL_DEFAULT_WIDTH = 340;
const TREE_PANEL_MIN_WIDTH = 240;
const TREE_PANEL_MAX_WIDTH = 720;
const TREE_PANEL_EDITOR_MIN_WIDTH = 480;
const TREE_PANEL_EDITOR_ANALYSIS_OPEN_MIN_WIDTH = 440;
const TREE_RESIZER_WIDTH = 6;
const ANALYSIS_TOGGLE_WIDTH = 44;
const ANALYSIS_PANEL_WIDTH = 324;
const LOG_PANEL_DEFAULT_HEIGHT = 128;
const LOG_PANEL_MIN_HEIGHT = 76;
const LOG_PANEL_MAX_HEIGHT = 360;
const BUTTON_TEXT_LOG_COLLAPSE = '收起';
const BUTTON_TEXT_LOG_EXPAND = '展开';
const MESSAGE_LOG_COPY_FAILED = '复制日志失败';
const MESSAGE_EMPTY_NO_PROJECT_TITLE = '欢迎使用 JarPatch Studio';
const MESSAGE_EMPTY_NO_PROJECT_DESC = '导入本地 Jar、Spring Boot Jar 或 War 包，浏览反编译源码、修改配置或代码、校验差异并安全导出新包。';
const MESSAGE_EMPTY_NO_FILE_TITLE = '从左侧文件树选择文件';
const MESSAGE_EMPTY_NO_FILE_DESC = '展开 sources 查看反编译后的 Java 源码，或展开 extracted 修改配置与文本资源。';
const TASK_STATE_IDLE = 'idle';
const TASK_STATE_RUNNING = 'running';
const TASK_STATE_DONE = 'done';
const TASK_STATE_FAILED = 'failed';
const TASK_STATE_CANCELED = 'canceled';
const TASK_PROGRESS_MIN = 0;
const TASK_PROGRESS_MAX = 100;
const PACKAGE_TYPE_BADGE_MAP = {
  SPRING_BOOT_JAR: { label: 'Spring Boot', className: 'pkg-boot' },
  WAR: { label: 'WAR', className: 'pkg-war' },
  PLAIN_JAR: { label: 'JAR', className: 'pkg-jar' }
};
const TREE_ICON_SVG_MAP = {
  dirClosed: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>',
  dirOpen: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2"/></svg>',
  java: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m8 6-6 6 6 6M16 6l6 6-6 6"/></svg>',
  config: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/></svg>',
  markup: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M9 15h6"/></svg>',
  archive: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8v13H3V8M1 3h22v5H1zM10 12h4"/></svg>',
  signature: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
  binary: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/></svg>',
  file: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/></svg>'
};
const STORAGE_KEY_PINNED_PROJECTS = 'jarpatch.pinnedProjects.';
const PIN_ICON_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3h8l-1 7 3 3v2H6v-2l3-3z"/><path d="M12 15v6"/></svg>';
const DELETE_ICON_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>';
const STORAGE_KEY_COMPACT_FOLDERS = 'jarpatch.compactFolders';
const MAX_OPEN_EDITOR_TABS = 12;
const MAX_RECENTLY_CLOSED_TABS = 20;
const TAB_CLOSE_SAVE = 'save';
const TAB_CLOSE_DISCARD = 'discard';
const TAB_CLOSE_ICON_SVG = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';
const MESSAGE_PATH_COPIED = '文件路径已复制';
const MESSAGE_PATH_COPY_FAILED = '复制文件路径失败';
const MESSAGE_ADMIN_ONLY_ACTION = '当前操作仅限管理员执行';
const MESSAGE_PROJECT_FILTER_EMPTY = '没有匹配的项目';
const MESSAGE_CANDIDATE_FILTER_EMPTY = '没有匹配的嵌套 Jar';
const HELP_SCROLL_ACTIVE_OFFSET_PX = 48;
const HELP_SCROLL_BOTTOM_THRESHOLD_PX = 4;
const HELP_HASH_PREFIX_LENGTH = 1;
const HELP_ACTIVE_CLASS = 'is-active';
const HELP_ARIA_CURRENT_VALUE = 'location';
const HELP_SEARCH_RESULT_PREFIX = '已匹配 ';
const HELP_SEARCH_RESULT_SUFFIX = ' 个章节';
const HELP_SEARCH_EMPTY_TEXT = '未找到匹配章节';
const HISTORY_TAB_OPERATIONS = 'operations';
const HISTORY_TAB_ANALYSES = 'analyses';
const HISTORY_TAB_VALIDATIONS = 'validations';
const HISTORY_STATUS_FAILED = 'FAILED';
const HISTORY_STATUS_RUNNING = 'RUNNING';
const SETTINGS_TAB_JDK = 'jdk';
const SETTINGS_TAB_JDTLS = 'jdtls';
const SETTINGS_TAB_AI = 'ai';
const LANGUAGE_LABEL_MAP = {
  java: 'Java',
  xml: 'XML',
  yaml: 'YAML',
  ini: 'Properties',
  json: 'JSON',
  javascript: 'JavaScript',
  css: 'CSS',
  html: 'HTML',
  plaintext: 'Plain Text'
};
const DIFF_STATUS_LABEL_MAP = {
  MODIFIED: { label: '已修改', className: 'diff-modified' },
  ADDED: { label: '新增', className: 'diff-added' },
  DELETED: { label: '已删除', className: 'diff-deleted' }
};
const RISK_LEVEL_LABEL_MAP = {
  HIGH: '高风险',
  WARN: '警告',
  INFO: '提示'
};
const HISTORY_STATUS_META_MAP = {
  SUCCESS: { label: '成功', className: 'status-success' },
  [HISTORY_STATUS_FAILED]: { label: '失败', className: 'status-failed' },
  CANCELED: { label: '已取消', className: 'status-canceled' },
  [HISTORY_STATUS_RUNNING]: { label: '进行中', className: 'status-running' }
};
const COMPACT_FOLDER_MAX_DEPTH = 12;
const DEFAULT_OPERATOR_NAME = 'admin';
const SIGNATURE_POLICY_REMOVE = 'REMOVE_INVALID_SIGNATURES';
const SIGNATURE_POLICY_PRESERVE = 'PRESERVE_ONLY_UNMODIFIED';
const DELETE_ACTION_HISTORY_ONLY = 'history';
const DELETE_ACTION_WITH_WORKSPACE = 'both';
const DELETE_ACTION_CANCEL = 'cancel';
const UNICODE_PREVIEW_REFRESH_DELAY_MS = 400;
const UNICODE_PREVIEW_FIRST_LINE = 1;
const UNICODE_PREVIEW_FIRST_COLUMN = 1;
const UNICODE_PREVIEW_FIRST_INDEX = 0;
const UNICODE_PREVIEW_NO_ACTIVE_INDEX = -1;
const UNICODE_PREVIEW_STEP_PREV = -1;
const UNICODE_PREVIEW_STEP_NEXT = 1;
const UNICODE_PREVIEW_MIN_NAVIGABLE_COUNT = 2;
const CRLF_SEQUENCE_LENGTH = 2;
const JAVA_FILE_EXTENSION = '.java';
const NESTED_XML_PATH_PREFIX = 'nested-xml/';
const NESTED_XML_KIND = 'NESTED_XML';
const NESTED_XML_SEPARATOR = '!/';
const MESSAGE_UNICODE_PREVIEW_SUMMARY_PREFIX = '已解码 ';
const MESSAGE_UNICODE_PREVIEW_SUMMARY_SPAN_UNIT = ' 处（';
const MESSAGE_UNICODE_PREVIEW_SUMMARY_CHAR_UNIT = ' 字，分布 ';
const MESSAGE_UNICODE_PREVIEW_SUMMARY_LINE_UNIT = ' 行）· 原文件未修改';
const MESSAGE_UNICODE_PREVIEW_SUMMARY_RESOURCE_UNIT = ' 行）· 资源文件仅支持只读预览';
const MESSAGE_UNICODE_APPLY_JAVA_ONLY = '仅 Java 源码支持转为中文并编辑，资源文件请保持原转义格式以免乱码';
const MESSAGE_UNICODE_APPLY_SUCCESS_PREFIX = '已将当前 Java 文件中的 ';
const MESSAGE_UNICODE_APPLY_SUCCESS_MIDDLE = ' 处（';
const MESSAGE_UNICODE_APPLY_SUCCESS_SUFFIX = ' 字）中文转义还原并进入编辑（可 Ctrl+Z 撤销，保存后生效；历史项目差异对比将包含转码行）';
const MESSAGE_UNICODE_PREVIEW_MATCH_SEPARATOR = ' / ';
const MESSAGE_UNICODE_PREVIEW_LINE_PREFIX = ' · 第 ';
const MESSAGE_UNICODE_PREVIEW_LINE_SUFFIX = ' 行';
const LOG_OUTPUT_MAX_CHARS = 128 * 1024;
const NUMBER_PARSE_RADIX = 10;
const UNICODE_HEX_RADIX = 16;
const UNICODE_ESCAPE_HEX_LENGTH = 4;
const BACKSLASH_ESCAPE_PAIR_LENGTH = 2;
const UNICODE_ESCAPE_HEX_PATTERN = new RegExp(`^[0-9a-fA-F]{${UNICODE_ESCAPE_HEX_LENGTH}}$`);
const CHINESE_READABLE_RANGES = [
  [0x3400, 0x4DBF],
  [0x4E00, 0x9FFF],
  [0xF900, 0xFAFF],
  [0x3000, 0x303F],
  [0xFF00, 0xFFEF]
];
const CHINESE_READABLE_PUNCTUATION_CODES = new Set([
  0x00B7,
  0x2014,
  0x2018,
  0x2019,
  0x201C,
  0x201D,
  0x2026
]);
const BYTES_PER_MEGABYTE = 1024 * 1024;
const CHINA_TIME_ZONE = 'Asia/Shanghai';
const CHINA_LOCALE = 'zh-CN';
const PROJECT_TIME_SEPARATOR = ' · ';
const CHINA_TIME_PATTERN = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;
const FULL_TIME_FORMAT_OPTIONS = {
  timeZone: CHINA_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false
};
const LOG_TIME_FORMAT_OPTIONS = {
  timeZone: CHINA_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false
};
const MESSAGE_DECOMPILE_NO_CANDIDATE = '未发现可选择的嵌套 Jar，将只反编译主 classes';
const MESSAGE_POM_MODULE_EMPTY = 'pom.xml 未声明 modules，已按包名前缀给出推荐项';
const TASK_LABEL_MAP = {
  IMPORT: MESSAGE_TASK_LABEL_IMPORT,
  ANALYZE: MESSAGE_TASK_LABEL_ANALYZE,
  COMPILE: MESSAGE_TASK_LABEL_COMPILE,
  [TASK_TYPE_PATCH_DIRECTORY]: '应用补丁',
  EXPORT: MESSAGE_TASK_LABEL_EXPORT
};

const TASK_STATUS_CANCELED = 'CANCELED';
const MESSAGE_SAVE_IN_PROGRESS = '文件正在保存，请稍后再保存后续修改';

const state = {
  projectSessionId: 0,
  patchDirectoryOpening: false,
  nestedArchiveReplacing: false,
  fileOpenRequestId: 0,
  documentSessionId: 0,
  unicodePreviewRefreshTimer: null,
  currentSavePromise: null,
  currentProject: null,
  currentFilePath: null,
  unicodePreviewOpen: false,
  unicodePreviewView: null,
  unicodePreviewRanges: [],
  unicodePreviewActiveIndex: UNICODE_PREVIEW_NO_ACTIVE_INDEX,
  analysisOpen: false,
  analysisReport: null,
  currentInspection: null,
  currentTree: null,
  treeRevision: 0,
  visibleTreeLabels: new Map(),
  taskStarting: false,
  currentTask: null,
  lastTaskLog: null,
  failedCompileProjectId: null,
  currentTaskSocket: null,
  exportResultPath: null,
  exportChoosing: false,
  currentTaskAbortController: null,
  currentTaskCancelRequested: false,
  jdkSettings: null,
  projectSettings: null,
  developmentSettings: null,
  languageServerReady: false,
  aiRequestContext: null,
  aiResult: null,
  allProjects: [],
  projectListRequestId: 0,
  pinnedProjectIds: new Set(),
  projectSourceLabels: new Map(),
  openTabs: [],
  tabVisitSequence: 0,
  closedTabs: [],
  compileProblems: [],
  staleCompilePaths: new Set(),
  compileProblemIndex: -1,
  savingTabsForCompile: false,
  formattingTab: null,
  searchRequestId: 0,
  searchController: null,
  selectedSearchResult: null,
  lastSearchKeyword: '',
  currentProjectHistory: null,
  historyController: null,
  taskLogController: null,
  activeHistoryTab: HISTORY_TAB_OPERATIONS,
  activeSettingsTab: SETTINGS_TAB_JDK,
  compactFolders: true,
  treePanelWidth: TREE_PANEL_DEFAULT_WIDTH,
  logPanelHeight: LOG_PANEL_DEFAULT_HEIGHT,
  logPanelCollapsed: false,
  uiTheme: THEME_DARK,
  helpScrollSyncFrame: 0,
  helpSuppressNextScrollSync: false,
  expandedPaths: new Set([''])
};

const elements = {
  appShell: document.querySelector('.app-shell'),
  workspace: document.querySelector('.workspace'),
  sidebarToggleBtn: document.getElementById('sidebarToggleBtn'),
  sidebarQuickOpenBtn: document.getElementById('sidebarQuickOpenBtn'),
  sidebarContent: document.getElementById('sidebarContent'),
  openArchiveBtn: document.getElementById('openArchiveBtn'),
  projectCountBadge: document.getElementById('projectCountBadge'),
  projectSearchInput: document.getElementById('projectSearchInput'),
  projectList: document.getElementById('projectList'),
  currentProjectBadge: document.getElementById('currentProjectBadge'),
  currentProjectName: document.getElementById('currentProjectName'),
  currentProjectMeta: document.getElementById('currentProjectMeta'),
  analyzeBtn: document.getElementById('analyzeBtn'),
  diffBtn: document.getElementById('diffBtn'),
  compileBtn: document.getElementById('compileBtn'),
  patchDirectoryBtn: document.getElementById('patchDirectoryBtn'),
  replaceNestedArchiveBtn: document.getElementById('replaceNestedArchiveBtn'),
  patchDirectoryDialog: document.getElementById('patchDirectoryDialog'),
  patchDirectoryPath: document.getElementById('patchDirectoryPath'),
  patchDirectoryStatus: document.getElementById('patchDirectoryStatus'),
  patchDirectoryFilters: document.getElementById('patchDirectoryFilters'),
  patchDirectoryQuery: document.getElementById('patchDirectoryQuery'),
  patchProblemsOnly: document.getElementById('patchProblemsOnly'),
  patchDirectoryCount: document.getElementById('patchDirectoryCount'),
  resetPatchFiltersBtn: document.getElementById('resetPatchFiltersBtn'),
  copyPatchProblemsBtn: document.getElementById('copyPatchProblemsBtn'),
  patchCopyStatus: document.getElementById('patchCopyStatus'),
  rescanPatchDirectoryBtn: document.getElementById('rescanPatchDirectoryBtn'),
  patchDirectoryEntries: document.getElementById('patchDirectoryEntries'),
  applyPatchDirectoryBtn: document.getElementById('applyPatchDirectoryBtn'),
  exportBtn: document.getElementById('exportBtn'),
  settingsBtn: document.getElementById('settingsBtn'),
  runtimeBtn: document.getElementById('runtimeBtn'),
  moreToolsMenu: document.getElementById('moreToolsMenu'),
  moreToolsBtn: document.getElementById('moreToolsBtn'),
  moreToolsPopover: document.getElementById('moreToolsPopover'),
  themeToggleBtn: document.getElementById('themeToggleBtn'),
  projectSettingsBtn: document.getElementById('projectSettingsBtn'),
  projectHistoryBtn: document.getElementById('projectHistoryBtn'),
  cleanupWorkspaceBtn: document.getElementById('cleanupWorkspaceBtn'),
  orphanWorkspacesBtn: document.getElementById('orphanWorkspacesBtn'),
  errorGuideBtn: document.getElementById('errorGuideBtn'),
  diagnosticBtn: document.getElementById('diagnosticBtn'),
  helpBtn: document.getElementById('helpBtn'),
  helpDialog: document.getElementById('helpDialog'),
  helpNavigation: document.getElementById('helpNavigation'),
  helpSearchInput: document.getElementById('helpSearchInput'),
  helpSearchClearBtn: document.getElementById('helpSearchClearBtn'),
  helpSearchStatus: document.getElementById('helpSearchStatus'),
  helpContent: document.getElementById('helpContent'),
  helpSearchEmpty: document.getElementById('helpSearchEmpty'),
  helpSearchResetBtn: document.getElementById('helpSearchResetBtn'),
  settingsDialog: document.getElementById('settingsDialog'),
  settingsTabs: document.getElementById('settingsTabs'),
  settingsDotJdk: document.getElementById('settingsDotJdk'),
  settingsDotJdtls: document.getElementById('settingsDotJdtls'),
  settingsDotAi: document.getElementById('settingsDotAi'),
  settingsDialogSummary: document.getElementById('settingsDialogSummary'),
  jdkHomeInput: document.getElementById('jdkHomeInput'),
  browseJdkBtn: document.getElementById('browseJdkBtn'),
  jdkSettingsTip: document.getElementById('jdkSettingsTip'),
  bundledJdkVersion: document.getElementById('bundledJdkVersion'),
  jdkSettingsStatus: document.getElementById('jdkSettingsStatus'),
  closeSettingsBtn: document.getElementById('closeSettingsBtn'),
  saveJdkSettingsBtn: document.getElementById('saveJdkSettingsBtn'),
  languageServerEnabledInput: document.getElementById('languageServerEnabledInput'),
  jdtLsHomeInput: document.getElementById('jdtLsHomeInput'),
  browseJdtLsBtn: document.getElementById('browseJdtLsBtn'),
  jdtLsJavaHomeInput: document.getElementById('jdtLsJavaHomeInput'),
  browseJdtLsJavaBtn: document.getElementById('browseJdtLsJavaBtn'),
  aiEnabledInput: document.getElementById('aiEnabledInput'),
  aiProtocolSelect: document.getElementById('aiProtocolSelect'),
  aiMessagesAuthField: document.getElementById('aiMessagesAuthField'),
  aiMessagesAuthSelect: document.getElementById('aiMessagesAuthSelect'),
  aiEndpointInput: document.getElementById('aiEndpointInput'),
  aiModelInput: document.getElementById('aiModelInput'),
  aiApiKeyInput: document.getElementById('aiApiKeyInput'),
  clearAiApiKeyInput: document.getElementById('clearAiApiKeyInput'),
  developmentSettingsStatus: document.getElementById('developmentSettingsStatus'),
  projectSettingsDialog: document.getElementById('projectSettingsDialog'),
  projectJavaVersionInput: document.getElementById('projectJavaVersionInput'),
  defaultExportDirectoryInput: document.getElementById('defaultExportDirectoryInput'),
  browseExportDirectoryBtn: document.getElementById('browseExportDirectoryBtn'),
  maxEditableFileMbInput: document.getElementById('maxEditableFileMbInput'),
  projectDefaultEncodingSelect: document.getElementById('projectDefaultEncodingSelect'),
  selectedNestedJarsInput: document.getElementById('selectedNestedJarsInput'),
  uiPreferencesInput: document.getElementById('uiPreferencesInput'),
  closeProjectSettingsBtn: document.getElementById('closeProjectSettingsBtn'),
  saveProjectSettingsBtn: document.getElementById('saveProjectSettingsBtn'),
  projectHistoryDialog: document.getElementById('projectHistoryDialog'),
  projectHistoryTabs: document.getElementById('projectHistoryTabs'),
  projectHistoryContent: document.getElementById('projectHistoryContent'),
  taskLogDialog: document.getElementById('taskLogDialog'),
  taskLogTitle: document.getElementById('taskLogTitle'),
  taskLogMeta: document.getElementById('taskLogMeta'),
  taskLogStatus: document.getElementById('taskLogStatus'),
  copyTaskIdBtn: document.getElementById('copyTaskIdBtn'),
  reloadTaskLogBtn: document.getElementById('reloadTaskLogBtn'),
  closeProjectHistoryBtn: document.getElementById('closeProjectHistoryBtn'),
  errorGuideDialog: document.getElementById('errorGuideDialog'),
  errorGuideContent: document.getElementById('errorGuideContent'),
  closeErrorGuideBtn: document.getElementById('closeErrorGuideBtn'),
  taskBar: document.getElementById('taskBar'),
  compileDiagnostics: document.getElementById('compileDiagnostics'),
  compileProblemQuery: document.getElementById('compileProblemQuery'),
  hideStaleProblems: document.getElementById('hideStaleProblems'),
  resetCompileFiltersBtn: document.getElementById('resetCompileFiltersBtn'),
  prevCompileProblemBtn: document.getElementById('prevCompileProblemBtn'),
  nextCompileProblemBtn: document.getElementById('nextCompileProblemBtn'),
  copyCompileProblemsBtn: document.getElementById('copyCompileProblemsBtn'),
  compileDiagnosticList: document.getElementById('compileDiagnosticList'),
  taskStatusText: document.getElementById('taskStatusText'),
  taskStatusDetail: document.getElementById('taskStatusDetail'),
  taskProgressFill: document.getElementById('taskProgressFill'),
  cancelTaskBtn: document.getElementById('cancelTaskBtn'),
  retryCompileBtn: document.getElementById('retryCompileBtn'),
  revealExportFileBtn: document.getElementById('revealExportFileBtn'),
  copyExportPathBtn: document.getElementById('copyExportPathBtn'),
  dismissTaskBtn: document.getElementById('dismissTaskBtn'),
  lastTaskLogBtn: document.getElementById('lastTaskLogBtn'),
  contentGrid: document.getElementById('contentGrid'),
  treeResizeHandle: document.getElementById('treeResizeHandle'),
  compactFoldersBtn: document.getElementById('compactFoldersBtn'),
  collapseTreeBtn: document.getElementById('collapseTreeBtn'),
  fileTree: document.getElementById('fileTree'),
  treeActions: document.getElementById('treeActions'),
  followEditorFile: document.getElementById('followEditorFile'),
  searchInput: document.getElementById('searchInput'),
  searchFilterBtn: document.getElementById('searchFilterBtn'),
  searchOptions: document.getElementById('searchOptions'),
  searchMode: document.getElementById('searchMode'),
  searchCaseSensitive: document.getElementById('searchCaseSensitive'),
  searchPath: document.getElementById('searchPath'),
  resetSearchFiltersBtn: document.getElementById('resetSearchFiltersBtn'),
  clearSearchBtn: document.getElementById('clearSearchBtn'),
  searchBtn: document.getElementById('searchBtn'),
  searchHistoryBtn: document.getElementById('searchHistoryBtn'),
  clearSearchHistoryBtn: document.getElementById('clearSearchHistoryBtn'),
  searchResults: document.getElementById('searchResults'),
  editorTabStrip: document.getElementById('editorTabStrip'),
  editorTabs: document.getElementById('editorTabs'),
  openTabsBtn: document.getElementById('openTabsBtn'),
  draftTabsBtn: document.getElementById('draftTabsBtn'),
  closeOtherSavedTabsBtn: document.getElementById('closeOtherSavedTabsBtn'),
  activeFileDirtyDot: document.getElementById('activeFileDirtyDot'),
  editorBreadcrumb: document.getElementById('editorBreadcrumb'),
  activeFileName: document.getElementById('activeFileName'),
  copyFilePathBtn: document.getElementById('copyFilePathBtn'),
  copyFileLocationBtn: document.getElementById('copyFileLocationBtn'),
  activeFileKind: document.getElementById('activeFileKind'),
  findInEditorBtn: document.getElementById('findInEditorBtn'),
  unicodePreviewBtn: document.getElementById('unicodePreviewBtn'),
  fileEncodingSelect: document.getElementById('fileEncodingSelect'),
  saveBtn: document.getElementById('saveBtn'),
  quickFixBtn: document.getElementById('quickFixBtn'),
  organizeImportsBtn: document.getElementById('organizeImportsBtn'),
  aiInlineBtn: document.getElementById('aiInlineBtn'),
  aiAssistantBtn: document.getElementById('aiAssistantBtn'),
  editorIntelligenceStatus: document.getElementById('editorIntelligenceStatus'),
  editorIntelligenceText: document.getElementById('editorIntelligenceText'),
  statusCursorPos: document.getElementById('statusCursorPos'),
  statusLanguage: document.getElementById('statusLanguage'),
  statusCurrentUser: document.getElementById('statusCurrentUser'),
  editorEmptyState: document.getElementById('editorEmptyState'),
  emptyStateTitle: document.getElementById('emptyStateTitle'),
  emptyStateDesc: document.getElementById('emptyStateDesc'),
  emptyStateActions: document.getElementById('emptyStateActions'),
  emptyOpenArchiveBtn: document.getElementById('emptyOpenArchiveBtn'),
  emptyOpenRuntimeBtn: document.getElementById('emptyOpenRuntimeBtn'),
  editor: window.jarPatchEditor.create(document.getElementById('editor')),
  unicodePreviewPanel: document.getElementById('unicodePreviewPanel'),
  unicodePreviewSummary: document.getElementById('unicodePreviewSummary'),
  unicodePreviewMatchStatus: document.getElementById('unicodePreviewMatchStatus'),
  unicodePreviewPrevBtn: document.getElementById('unicodePreviewPrevBtn'),
  unicodePreviewNextBtn: document.getElementById('unicodePreviewNextBtn'),
  unicodePreviewApplyBtn: document.getElementById('unicodePreviewApplyBtn'),
  unicodePreview: document.getElementById('unicodePreview'),
  aiAssistantDialog: document.getElementById('aiAssistantDialog'),
  aiContextSummary: document.getElementById('aiContextSummary'),
  aiActionSelect: document.getElementById('aiActionSelect'),
  aiInstructionInput: document.getElementById('aiInstructionInput'),
  aiResultSummary: document.getElementById('aiResultSummary'),
  aiResultOutput: document.getElementById('aiResultOutput'),
  closeAiAssistantBtn: document.getElementById('closeAiAssistantBtn'),
  applyAiResultBtn: document.getElementById('applyAiResultBtn'),
  runAiAssistantBtn: document.getElementById('runAiAssistantBtn'),
  analysisToggleBtn: document.getElementById('analysisToggleBtn'),
  analysisCloseBtn: document.getElementById('analysisCloseBtn'),
  analysisBadge: document.getElementById('analysisBadge'),
  analysisPanel: document.getElementById('analysisPanel'),
  analysisResult: document.getElementById('analysisResult'),
  logResizeHandle: document.getElementById('logResizeHandle'),
  logPanel: document.getElementById('logPanel'),
  clearLogBtn: document.getElementById('clearLogBtn'),
  toggleLogBtn: document.getElementById('toggleLogBtn'),
  notificationArea: document.getElementById('notificationArea'),
  decompileDialog: document.getElementById('decompileDialog'),
  decompileFilterInput: document.getElementById('decompileFilterInput'),
  decompileSelectedOnly: document.getElementById('decompileSelectedOnly'),
  decompileSelectedBadge: document.getElementById('decompileSelectedBadge'),
  diffDialog: document.getElementById('diffDialog'),
  diffExpandAllBtn: document.getElementById('diffExpandAllBtn'),
  diffCollapseAllBtn: document.getElementById('diffCollapseAllBtn'),
  diffDialogSummary: document.getElementById('diffDialogSummary'),
  diffContent: document.getElementById('diffContent'),
  continueExportBtn: document.getElementById('continueExportBtn'),
  decompileDialogMeta: document.getElementById('decompileDialogMeta'),
  decompileDialogSummary: document.getElementById('decompileDialogSummary'),
  decompileCandidateList: document.getElementById('decompileCandidateList'),
  selectRecommendedBtn: document.getElementById('selectRecommendedBtn'),
  selectAllJarsBtn: document.getElementById('selectAllJarsBtn'),
  clearJarSelectionBtn: document.getElementById('clearJarSelectionBtn'),
  cancelDecompileBtn: document.getElementById('cancelDecompileBtn'),
  confirmDecompileBtn: document.getElementById('confirmDecompileBtn')
};

const api = window.jarPatchApiClient.request;
const liveLog = createWorkbenchLog(elements.logPanel, {
  maxChars: LOG_OUTPUT_MAX_CHARS,
  onCopy: (message, failed) => showNotification(message, failed ? NOTICE_TYPE_ERROR : NOTICE_TYPE_SUCCESS),
  onLocation: openLogLocation
});
const historyLog = createWorkbenchLog(elements.taskLogDialog, {
  onCopy: message => { elements.taskLogStatus.textContent = message; },
  onLocation: openLogLocation
});

/**
 * 获取任务展示名称。
 *
 * @param taskType 任务类型码
 * @return 中文任务名称
 */
function getTaskLabel(taskType) {
  return TASK_LABEL_MAP[taskType] || taskType || MESSAGE_TASK_PANEL_LABEL;
}

/**
 * 判断是否为任务取消类错误。
 *
 * @param error 异常对象
 * @return 是取消错误时返回 true
 */
function isTaskCanceledError(error) {
  return Boolean(error) && (error.name === 'AbortError' || error.message === MESSAGE_TASK_CANCELED);
}

/**
 * 在切换文件、项目或清理工作区前，通过内置确认弹窗提醒用户是否放弃未保存内容。
 *
 * @returns {Promise<boolean>} 可以继续操作时返回 true
 */
async function confirmDiscardUnsavedChanges(tabs = state.openTabs) {
  const dirtyTabs = tabs.filter(tabIsDirty);
  if (!dirtyTabs.length) {
    return true;
  }
  return window.jarPatchDialogs.confirm({
    title: '放弃未保存的修改？',
    message: MESSAGE_UNSAVED_CHANGES_CONFIRM,
    tone: window.jarPatchDialogs.TONE_WARN,
    details: dirtyTabs.map(tab => ({ label: '未保存', value: tab.path })),
    actions: [
      { value: false, label: '继续编辑', variant: window.jarPatchDialogs.VARIANT_SECONDARY },
      { value: true, label: '放弃修改并继续', variant: window.jarPatchDialogs.VARIANT_DANGER }
    ]
  });
}

/**
 * 渲染编辑器路径面包屑导航并控制复制路径按钮。
 *
 * @param {string|null} filePath 当前文件相对路径
 */
function renderEditorBreadcrumb(filePath) {
  if (!filePath) {
    elements.editorBreadcrumb.replaceChildren();
    elements.editorBreadcrumb.removeAttribute('title');
    const emptyNode = document.createElement('span');
    emptyNode.id = 'activeFileName';
    emptyNode.className = 'active-file';
    emptyNode.textContent = MESSAGE_ACTIVE_FILE_EMPTY;
    elements.editorBreadcrumb.appendChild(emptyNode);
    elements.activeFileName = emptyNode;
    elements.copyFilePathBtn.hidden = true;
    return;
  }
  const parts = filePath.split('/').filter(Boolean);
  const fragment = document.createDocumentFragment();
  parts.forEach((segment, index) => {
    if (index > 0) {
      const sep = document.createElement('span');
      sep.className = 'breadcrumb-sep';
      sep.textContent = '›';
      sep.setAttribute('aria-hidden', 'true');
      fragment.appendChild(sep);
    }
    const isFile = index === parts.length - 1;
    const span = document.createElement(isFile ? 'span' : 'button');
    if (isFile) {
      span.id = 'activeFileName';
      span.className = 'active-file';
      elements.activeFileName = span;
    } else {
      const folder = parts.slice(0, index + 1).join('/') + '/';
      span.type = 'button';
      span.className = 'breadcrumb-seg';
      span.title = '在此目录快速打开 · ' + folder;
      span.setAttribute('aria-haspopup', 'dialog');
      span.setAttribute('aria-controls', 'editorPicker');
      span.addEventListener('click', () => void quickOpen('', folder));
    }
    span.textContent = segment;
    fragment.appendChild(span);
  });
  elements.editorBreadcrumb.replaceChildren(fragment);
  elements.editorBreadcrumb.title = filePath;
  elements.copyFilePathBtn.hidden = false;
}

function activeTab() {
  return state.openTabs.find(tab => tab.path === state.currentFilePath);
}

function tabIsDirty(tab) {
  return !tab.readOnly && tab.model.getAlternativeVersionId() !== tab.savedVersion;
}

function hasDrafts() {
  return state.openTabs.some(tabIsDirty);
}

function releaseInactiveTabs() {
  state.visibleTreeLabels.clear();
  if (state.exportResultPath || (state.lastTaskLog && (!state.currentProject ||
      state.lastTaskLog.projectId !== state.currentProject.id))) {
    updateTaskPanel(MESSAGE_TASK_IDLE, MESSAGE_TASK_IDLE_DETAIL, false, TASK_STATE_IDLE, TASK_PROGRESS_MIN);
  }
  closeEditorMenus();
  resetJumpHistory();
  draggedEditorTab = null;
  comparisonAnchor = null;
  if (tabActionsMenu.open) tabActionsMenu.close();
  searchHistory.length = 0;
  updateSearchHistoryButtons();
  refreshOpenSearchFiles = null;
  if (columnMode) setColumnMode(false);
  restoreBookmarks([]);
  setEditorFocusMode(false);
  stopFileBaseline();
  indexedTree = null;
  fileIndex = null;
  document.getElementById('editorPicker').close();
  renderCompileDiagnostics();
  for (const tab of state.openTabs) {
    if (tab.model !== elements.editor.model) {
      tab.model.dispose();
    }
  }
  state.openTabs = [];
  state.tabVisitSequence = 0;
  state.closedTabs = [];
}


/**
 * 重绘编辑器顶部多文件标签栏。
 */
function renderEditorTabs() {
  if (!state.openTabs.includes(comparisonAnchor)) comparisonAnchor = null;
  refreshOpenSearchFiles?.();
  updateTabMenuActions();
  document.getElementById('recentTabsBtn').disabled = !state.closedTabs.length ||
    Boolean(state.taskStarting || state.currentTask || state.savingTabsForCompile);
  const draftCount = state.openTabs.filter(tabIsDirty).length;
  const saveAll = document.getElementById('saveAllBtn');
  saveAll.hidden = draftCount < 2;
  saveAll.disabled = !draftCount || state.savingTabsForCompile || Boolean(state.currentTask || state.taskStarting);
  scheduleSessionWrite();
  if (!state.currentTask && !state.taskStarting) {
    setButtonLabel(elements.compileBtn, hasDrafts() ? BUTTON_SAVE_COMPILE : BUTTON_TEXT_COMPILE);
  }
  elements.editorTabStrip.hidden = !state.openTabs.length;
  if (!state.openTabs.length) {
    elements.editorTabs.replaceChildren();
    return;
  }
  elements.openTabsBtn.querySelector('.count-badge').textContent = state.openTabs.length;
  const fragment = document.createDocumentFragment();
  const labels = editorTabLabels(state.openTabs);
  for (const tab of state.openTabs) {
    const active = tab.path === state.currentFilePath;
    const fileName = labels.get(tab.path);
    const tabBtn = document.createElement('div');
    tabBtn.className = `editor-tab ${active ? 'active' : ''}`;
    tabBtn.setAttribute('role', 'tab');
    tabBtn.setAttribute('aria-selected', String(active));
    tabBtn.title = tab.path;
    if (tab === comparisonAnchor) {
      tabBtn.dataset.compareLeft = 'true';
      tabBtn.title = '已标记为左侧对比文件 · ' + tab.path;
    }
    if (fileName !== tab.path.split('/').pop()) tabBtn.dataset.ambiguous = 'true';
    tabBtn.tabIndex = active ? 0 : -1;
    bindTabActions(tabBtn, tab);

    if (tabIsDirty(tab)) {
      const dot = document.createElement('span');
      dot.className = 'editor-tab-dot';
      dot.title = MESSAGE_UNSAVED_CHANGES;
      tabBtn.appendChild(dot);
    }

    const nameSpan = document.createElement('span');
    nameSpan.className = 'editor-tab-name';
    nameSpan.textContent = fileName;
    tabBtn.appendChild(nameSpan);

    const pinBtn = document.createElement('button');
    pinBtn.type = 'button';
    pinBtn.className = 'editor-tab-pin';
    pinBtn.title = tab.pinned ? '取消固定标签' : '固定标签，防止自动关闭或批量关闭';
    pinBtn.setAttribute('aria-label', '固定标签 ' + fileName);
    pinBtn.setAttribute('aria-pressed', String(tab.pinned));
    pinBtn.tabIndex = active ? 0 : -1;
    pinBtn.innerHTML = PIN_ICON_SVG;
    pinBtn.addEventListener('click', event => {
      event.stopPropagation();
      if (tab.closing || workspaceOverlayOpen() || state.taskStarting || state.currentTask || state.savingTabsForCompile) return;
      tab.pinned = !tab.pinned;
      groupPinnedTabs();
      renderEditorTabs();
      elements.editorTabs.children[state.openTabs.indexOf(tab)].querySelector('.editor-tab-pin').focus();
    });
    tabBtn.appendChild(pinBtn);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'editor-tab-close';
    closeBtn.setAttribute('aria-label', `关闭 ${fileName}`);
    closeBtn.title = closeTabTitle();
    closeBtn.tabIndex = active ? 0 : -1;
    closeBtn.innerHTML = TAB_CLOSE_ICON_SVG;
    closeBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      void closeEditorTab(tab.path);
    });
    tabBtn.appendChild(closeBtn);
    tabBtn.addEventListener('mousedown', event => {
      if (event.button === 1) event.preventDefault();
    });
    tabBtn.addEventListener('auxclick', event => {
      if (event.button !== 1) return;
      event.preventDefault();
      void closeEditorTab(tab.path);
    });

    tabBtn.addEventListener('click', () => {
      if (tab.path !== state.currentFilePath) {
        void openFile({ path: tab.path, kind: tab.kind, editable: true });
      }
    });
    tabBtn.addEventListener('keydown', async (event) => {
      if (event.target !== tabBtn || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      const tabs = state.openTabs;
      const index = tabs.indexOf(tab);
      let next;
      switch (event.key) {
        case 'ArrowLeft': next = tabs[(index + tabs.length - 1) % tabs.length]; break;
        case 'ArrowRight': next = tabs[(index + 1) % tabs.length]; break;
        case 'Home': next = tabs[0]; break;
        case 'End': next = tabs[tabs.length - 1]; break;
        case 'Enter':
        case ' ': next = tab; break;
        default: return;
      }
      event.preventDefault();
      if (await openFile(next) && activeTab() === next) {
        elements.editorTabs.querySelector('[aria-selected="true"]')?.focus();
      }
    });
    fragment.appendChild(tabBtn);
  }
  elements.editorTabs.replaceChildren(fragment);
}

function groupPinnedTabs() {
  // 保持各组内的相对顺序，方向键切换和关闭后的相邻标签也沿用此顺序。
  state.openTabs.sort((a, b) => Number(b.pinned) - Number(a.pinned));
}

function rememberClosedTab(tab, index = state.openTabs.indexOf(tab)) {
  state.closedTabs.unshift({
    path: tab.path, kind: tab.kind, encoding: tab.encoding, pinned: tab.pinned, index,
    viewState: tab.path === state.currentFilePath ? elements.editor.saveViewState() : tab.viewState
  });
  if (state.closedTabs.length > MAX_RECENTLY_CLOSED_TABS) state.closedTabs.pop();
}

function otherSavedTabs() {
  if (!state.currentFilePath) return [];
  return state.openTabs.filter(tab => tab.path !== state.currentFilePath && !tab.pinned && !tabIsDirty(tab) &&
    !tab.closing && tab !== state.formattingTab && !editorSession?.pending.has(tab.path));
}

function updateTabMenuActions() {
  refreshEditingTools();
  const { draftTabsBtn, closeOtherSavedTabsBtn } = elements;
  const blocked = Boolean(state.taskStarting || state.currentTask || state.savingTabsForCompile || state.currentSavePromise);
  elements.openTabsBtn.disabled = blocked || !state.openTabs.length;
  compareTabsBtn.disabled = blocked || state.openTabs.length < 2;
  recentLocationsBtn.disabled = blocked || !state.currentProject;
  if (!draftTabsBtn.closest('details').open) return;
  document.getElementById('lastEditBtn').disabled = blocked || !lastEditLocation;
  const drafts = state.openTabs.filter(tabIsDirty).length;
  draftTabsBtn.querySelector('span').textContent = drafts ? '（' + drafts + '）' : '';
  draftTabsBtn.disabled = blocked || !drafts;

  const count = otherSavedTabs().length;
  closeOtherSavedTabsBtn.querySelector('span').textContent = count ? '（' + count + '）' : '';
  closeOtherSavedTabsBtn.disabled = blocked || !count;
}

function releaseSavedTabs(tabs) {
  const closing = new Set(tabs);
  const previous = state.openTabs;
  state.openTabs = state.openTabs.filter(tab => !closing.has(tab));
  // 按从右到左的顺序记录，逐个恢复时先填回靠左的空位。
  for (let index = previous.length - 1; index >= 0; index--) {
    const tab = previous[index];
    if (!closing.has(tab)) continue;
    rememberClosedTab(tab, index);
    tab.model.dispose();
  }
}

function closeOtherSavedTabs() {
  if (workspaceOverlayOpen() || state.taskStarting || state.currentTask || state.savingTabsForCompile || state.currentSavePromise) return;
  const closing = otherSavedTabs();
  closeSavedTabGroup(closing);
}

function closeSavedTabGroup(closing) {
  if (!closing.length) return;
  releaseSavedTabs(closing);
  writeEditorSession();
  renderEditorTabs();
  (state.unicodePreviewOpen ? state.unicodePreviewView : elements.editor).focus();
  notify('已关闭 ' + closing.length + ' 个已保存标签', NOTICE_TYPE_INFO);
}

async function confirmTabClose(tab) {
  if (!tabIsDirty(tab)) return true;
  const model = tab.model;
  const version = model.getVersionId();
  const dialogs = window.jarPatchDialogs;
  const choice = await dialogs.confirm({
    title: '关闭前保存修改？',
    details: [{ label: '文件', value: tab.path }],
    tone: dialogs.TONE_WARN,
    actions: [
      { value: false, label: '取消', variant: dialogs.VARIANT_SECONDARY },
      { value: TAB_CLOSE_DISCARD, label: '放弃修改', variant: dialogs.VARIANT_DANGER },
      { value: TAB_CLOSE_SAVE, label: '保存并关闭', variant: dialogs.VARIANT_PRIMARY, autofocus: true }
    ]
  });
  if (!state.openTabs.includes(tab) || tab.model !== model || state.currentSavePromise ||
      state.taskStarting || state.currentTask || state.savingTabsForCompile) return false;
  if (choice === TAB_CLOSE_DISCARD) {
    if (model.getVersionId() === version) return true;
    notify('确认期间文件已有新修改，标签已保留', NOTICE_TYPE_INFO);
    return false;
  }
  if (choice !== TAB_CLOSE_SAVE || !await saveTab(tab, true)) return false;
  if (!state.openTabs.includes(tab) || tab.model !== model) return false;
  if (tabIsDirty(tab)) {
    notify('保存期间文件已有新修改，标签已保留', NOTICE_TYPE_INFO);
    return false;
  }
  return true;
}

/**
 * 关闭指定文件标签；如果关闭的是当前激活文件，先确认未保存改动再切换到相邻标签或恢复空态。
 *
 * @param {string} targetPath 待关闭文件路径
 */
async function closeEditorTab(targetPath) {
  const tab = state.openTabs.find(item => item.path === targetPath);
  if (!tab || tab.closing || workspaceOverlayOpen() || state.taskStarting || state.currentTask || state.savingTabsForCompile) return;
  const focusInTabs = elements.editorTabs.contains(document.activeElement);
  tab.closing = true;
  try {
    if (state.currentSavePromise && !(await state.currentSavePromise)) return;
    if (!state.openTabs.includes(tab) || !await confirmTabClose(tab)) return;
  } finally {
    tab.closing = false;
  }
  if (!state.openTabs.includes(tab) || state.currentSavePromise || state.taskStarting || state.currentTask || state.savingTabsForCompile) return;
  const closingActive = tab.path === state.currentFilePath;
  if (closingActive) recordRecentLocation(currentLocation());
  rememberClosedTab(tab);
  const closingIndex = state.openTabs.indexOf(tab);
  state.openTabs.splice(closingIndex, 1);
  writeEditorSession();
  if (closingActive) {
    state.fileOpenRequestId++;
    clearActiveFileState();
  } else {
    tab.model.dispose();
  }
  const next = state.openTabs[closingIndex] || state.openTabs[closingIndex - 1];
  if (closingActive && next) {
    await openFile(next);
  } else {
    renderEditorTabs();
  }
  if (focusInTabs && !workspaceOverlayOpen()) {
    const focusTarget = elements.editorTabs.querySelector('[aria-selected="true"]') || document.getElementById('openFilePickerBtn');
    focusTarget.focus();
  }
}

/**
 * 清空当前打开的文件状态并回到编辑器空态，同时保持项目已打开。
 */
function clearActiveFileState() {
  if (!state.openTabs.length) setEditorFocusMode(false);
  stopFileBaseline();
  document.getElementById('fileBaselineBtn').disabled = true;
  state.documentSessionId++;
  state.currentFilePath = null;
  closeUnicodePreview();
  elements.editor.closeDocument();
  elements.editor.disabled = true;
  renderBookmarks();
  elements.saveBtn.disabled = true;
  elements.saveBtn.classList.remove('busy');
  elements.fileEncodingSelect.disabled = true;
  elements.activeFileDirtyDot.hidden = true;
  renderEditorBreadcrumb(null);
  elements.activeFileKind.textContent = MESSAGE_ACTIVE_FILE_TIP;
  elements.activeFileKind.dataset.kind = '';
  updateLanguageStatus(null);
  updateCursorStatus(null);
  updateEditorEmptyState();
  updateEditorActionButtons();
  renderEditorTabs();
  renderCurrentTree(true);
}

/**
 * 复制工作区相对路径或可供快速打开解析的文件坐标。
 */
async function copyWorkspacePath(value, message = MESSAGE_PATH_COPIED) {
  const session = state.projectSessionId;
  if (!value) return;
  try {
    await navigator.clipboard.writeText(value);
    if (session === state.projectSessionId) notify(`${message}：${value}`, NOTICE_TYPE_SUCCESS);
  } catch (error) {
    if (session === state.projectSessionId) notify(`${MESSAGE_PATH_COPY_FAILED}：${error.message}`, NOTICE_TYPE_ERROR);
  }
}

function copyCurrentFilePath(withPosition = false) {
  const path = state.currentFilePath;
  if (!path || !withPosition) return copyWorkspacePath(path);
  const view = state.unicodePreviewOpen ? state.unicodePreviewView : elements.editor;
  const position = view.getCursorPosition();
  if (!position) return copyWorkspacePath(path);
  // 中文预览把多个转义字符缩成一列，只有行号与原文一一对应。
  const column = state.unicodePreviewOpen ? '' : ':' + position.column;
  return copyWorkspacePath(path + ':' + position.lineNumber + column, '已复制当前位置');
}

/**
 * 更新底部 IDE 状态栏中的光标行列号显示。
 *
 * @param {{lineNumber: number, column: number}|null} position 光标位置
 */
function updateCursorStatus(position) {
  if (!position || !state.currentFilePath) {
    elements.statusCursorPos.hidden = true;
    return;
  }
  elements.statusCursorPos.textContent = `行 ${position.lineNumber}, 列 ${position.column}`;
  elements.statusCursorPos.hidden = false;
}

/**
 * 更新底部 IDE 状态栏中的语言标识。
 *
 * @param {string|null} filePath 当前文件路径
 */
function updateLanguageStatus(filePath) {
  if (!filePath) {
    elements.statusLanguage.hidden = true;
    return;
  }
  const languageId = window.jarPatchEditor.detectLanguage(filePath);
  elements.statusLanguage.textContent = LANGUAGE_LABEL_MAP[languageId] || languageId;
  elements.statusLanguage.hidden = false;
}

/**
 * 根据当前登录用户角色同步界面管理员权限入口及底部状态栏身份。
 *
 * @param {object|null} user 当前已认证用户
 */
function applyUserRoleUi(user) {
  const admin = Boolean(user && user.role === 'ADMIN');
  elements.settingsBtn.hidden = !admin;
  elements.cleanupWorkspaceBtn.hidden = !admin;
  elements.orphanWorkspacesBtn.hidden = !admin;
  if (!user) {
    elements.statusCurrentUser.textContent = '未登录';
    return;
  }
  const roleLabel = admin ? '管理员' : '普通用户';
  elements.statusCurrentUser.textContent = `${user.displayName || user.username} · ${roleLabel}`;
}

/**
 * 更新带图标按钮的文案节点，避免直接改写 textContent 误删内置 SVG 图标。
 *
 * @param {HTMLButtonElement} button 目标按钮
 * @param {string} text 新文案
 */
function setButtonLabel(button, text) {
  const label = button.querySelector('.btn-label');
  if (label) {
    label.textContent = text;
    return;
  }
  button.textContent = text;
}

/**
 * 解析包类型对应的中文短标签和样式类。
 *
 * @param {string} packageType 后端包类型枚举值
 * @returns {{label: string, className: string}} 展示徽标信息
 */
function getPackageTypeBadge(packageType) {
  return PACKAGE_TYPE_BADGE_MAP[packageType] || { label: packageType || 'JAR', className: 'pkg-jar' };
}

/**
 * 同步顶部工具栏的包类型徽标。
 *
 * @param {object|null} project 当前打开的项目
 */
function updateCurrentProjectBadge(project) {
  if (!project) {
    elements.currentProjectBadge.hidden = true;
    elements.currentProjectBadge.textContent = '';
    elements.currentProjectBadge.className = 'pkg-badge';
    return;
  }
  const badge = getPackageTypeBadge(project.packageType);
  elements.currentProjectBadge.hidden = false;
  elements.currentProjectBadge.textContent = badge.label;
  elements.currentProjectBadge.className = `pkg-badge ${badge.className}`;
}

/**
 * 按当前是否已打开项目和文件更新编辑器欢迎空状态覆盖层。
 */
function updateEditorEmptyState() {
  const hasFile = Boolean(state.currentFilePath);
  elements.editorEmptyState.hidden = hasFile;
  if (hasFile) {
    return;
  }
  const hasProject = Boolean(state.currentProject);
  elements.emptyStateTitle.textContent = hasProject ? MESSAGE_EMPTY_NO_FILE_TITLE : MESSAGE_EMPTY_NO_PROJECT_TITLE;
  elements.emptyStateDesc.textContent = hasProject ? MESSAGE_EMPTY_NO_FILE_DESC : MESSAGE_EMPTY_NO_PROJECT_DESC;
  elements.emptyStateActions.hidden = hasProject;
}

/**
 * 根据编辑器脏状态更新文件提示、未保存圆点、保存按钮以及多文件标签栏。
 */
function updateDirtyIndicator() {
  if (!state.currentFilePath) {
    elements.activeFileDirtyDot.hidden = true;
    return;
  }
  const tab = activeTab();
  const dirty = Boolean(tab && tabIsDirty(tab));
  const kind = elements.activeFileKind.dataset.kind || '';
  elements.activeFileDirtyDot.hidden = !dirty;
  elements.activeFileKind.textContent = dirty ? `${kind} · ${MESSAGE_UNSAVED_CHANGES}` : kind;
  elements.saveBtn.classList.toggle('busy', dirty);
  renderEditorTabs();
  scheduleUnicodePreviewButtonRefresh();
}

/**
 * 判断相对路径是否对应 Java 源码文件。
 *
 * @param {string|null|undefined} filePath 文件树相对路径
 * @returns {boolean} 以 .java 结尾时返回 true
 */
function isJavaSourceFile(filePath) {
  return Boolean(filePath && filePath.toLowerCase().endsWith(JAVA_FILE_EXTENSION));
}

/**
 * 根据文件类型、当前预览状态和已启用能力更新编辑器工具栏按钮。
 */
function updateEditorActionButtons() {
  refreshEditingTools();
  const hasFile = Boolean(state.currentProject && state.currentFilePath);
  focusEditorBtn.hidden = !hasFile;
  updateBookmarkButtons();
  updateFileProblems();
  changeListBtn.hidden = !hasFile || !changeBlocks?.length || state.unicodePreviewOpen;
  // 只读中文预览态禁用源码级修复与 AI 改写入口，避免操作隐藏中的源编辑器。
  const editableView = hasFile && !activeTab()?.readOnly && !state.unicodePreviewOpen;
  const javaFile = editableView && isJavaSourceFile(state.currentFilePath);
  const aiEnabled = Boolean(state.developmentSettings && state.developmentSettings.aiEnabled);
  document.getElementById('javaActions').hidden = !javaFile;
  document.getElementById('aiActions').hidden = !aiEnabled || !editableView;
  document.getElementById('revealFileBtn').disabled = !hasFile;
  elements.copyFileLocationBtn.disabled = !hasFile;
  document.getElementById('fileBaselineBtn').disabled = !hasFile || activeTab()?.baselineText == null || state.unicodePreviewOpen;
  document.getElementById('formatDocumentBtn').disabled = !canFormatDocument() || state.formattingTab === activeTab();
  elements.findInEditorBtn.disabled = !hasFile;
  const references = document.getElementById('referencesBtn');
  references.disabled = !javaFile;
  references.title = elements.editor.hasWorkspaceReferences()
    ? '查找 JDT LS 已索引工作区中的引用' : '查找当前草稿内的局部变量和参数引用';
  document.getElementById('implementationsBtn').disabled = !javaFile || !state.languageServerReady;
  document.getElementById('methodOutlineBtn').disabled = !javaFile;
  document.getElementById('surroundCodeBtn').disabled = !javaFile || elements.editor.disabled;
  document.getElementById('extractVariableBtn').disabled = !javaFile || elements.editor.disabled;
  document.getElementById('postfixBtn').disabled = !javaFile || elements.editor.disabled;
  document.getElementById('insertTemplateBtn').disabled = !javaFile || elements.editor.disabled;
  document.getElementById('generateMembersBtn').disabled = !javaFile || elements.editor.disabled;
  const rename = document.getElementById('renameSymbolBtn');
  rename.disabled = !javaFile || elements.editor.disabled;
  rename.title = elements.editor.canRename() ? '使用 JDT LS 重命名当前文件中的符号'
    : '预览并重命名当前文件中的局部变量或参数';
  elements.quickFixBtn.disabled = !javaFile || !state.languageServerReady;
  elements.organizeImportsBtn.disabled = !javaFile || !state.languageServerReady;
  elements.aiInlineBtn.disabled = !editableView || !aiEnabled;
  elements.aiAssistantBtn.disabled = !editableView || !aiEnabled;
}

/**
 * 展示 Java 语言服务器状态和当前文件诊断数量。
 *
 * @param status Monaco 编辑器返回的语言智能状态
 */
function handleLanguageStatus(status) {
  state.languageServerReady = status.state === 'ready';
  elements.editorIntelligenceStatus.dataset.state = status.state || 'idle';
  elements.editorIntelligenceText.textContent = status.message || MESSAGE_LANGUAGE_SERVER_NOT_CONFIGURED;
  updateEditorActionButtons();
}

/**
 * 按当前开发配置启动项目专属 Java 语言服务器。
 *
 * @param project 当前项目
 */
async function startLanguageIntelligence(project) {
  state.languageServerReady = false;
  updateEditorActionButtons();
  if (!state.developmentSettings || !state.developmentSettings.languageServerEnabled) {
    await elements.editor.stopLanguageServer();
    handleLanguageStatus({ state: 'idle', message: MESSAGE_LANGUAGE_SERVER_NOT_CONFIGURED });
    return;
  }
  try {
    await elements.editor.startLanguageServer(project);
  } catch (error) {
    handleLanguageStatus({ state: 'error', message: `${MESSAGE_LANGUAGE_SERVER_UNAVAILABLE}：${error.message}` });
  }
}

/**
 * 判断字符是否属于常用中文、常用中文标点或全角字符范围（与后端 JavaUnicodeEscapeService 保持一致）。
 *
 * @param {string} value 待判断字符
 * @returns {boolean} 可以转换为中文可读内容时返回 true
 */
function isChineseReadableCharacter(value) {
  const codePoint = value.codePointAt(0);
  return CHINESE_READABLE_PUNCTUATION_CODES.has(codePoint)
    || CHINESE_READABLE_RANGES.some(([start, end]) => codePoint >= start && codePoint <= end);
}

/**
 * 将文本中符合 Java 反斜杠规则的中文 Unicode 转义转换为只读预览内容，
 * 并同步记录每段连续解码中文在预览文本中的 1-based 行列区间，供 Monaco 高亮与上下处跳转。
 * 连续偶数个反斜杠表示转义后的字面量，不参与转换，避免改变原代码含义。
 *
 * @param {string} content 编辑器原始文本
 * @returns {{content: string, convertedCount: number, ranges: Array<object>, lineCount: number}} 预览文本、转换字数、连续区间与涉及行数
 */
function decodeChineseUnicodeEscapes(content) {
  let index = 0;
  let convertedCount = 0;
  let lineNumber = UNICODE_PREVIEW_FIRST_LINE;
  let column = UNICODE_PREVIEW_FIRST_COLUMN;
  const previewParts = [];
  const ranges = [];
  const decodedLines = new Set();
  let activeSpan = null;

  /**
   * 结束当前连续中文解码区间并写入结果数组。
   */
  const flushActiveSpan = () => {
    if (activeSpan) {
      ranges.push(activeSpan);
      activeSpan = null;
    }
  };

  while (index < content.length) {
    const ch = content[index];
    if (ch !== '\\') {
      flushActiveSpan();
      if (ch === '\r') {
        if (content[index + 1] === '\n') {
          previewParts.push('\r\n');
          index += CRLF_SEQUENCE_LENGTH;
        } else {
          previewParts.push('\r');
          index++;
        }
        lineNumber++;
        column = UNICODE_PREVIEW_FIRST_COLUMN;
        continue;
      }
      if (ch === '\n') {
        previewParts.push('\n');
        lineNumber++;
        column = UNICODE_PREVIEW_FIRST_COLUMN;
        index++;
        continue;
      }
      previewParts.push(ch);
      column++;
      index++;
      continue;
    }

    let slashEnd = index;
    while (slashEnd < content.length && content[slashEnd] === '\\') {
      slashEnd++;
    }
    const slashCount = slashEnd - index;
    if (slashCount % BACKSLASH_ESCAPE_PAIR_LENGTH === 0) {
      flushActiveSpan();
      previewParts.push(content.slice(index, slashEnd));
      column += slashCount;
      index = slashEnd;
      continue;
    }

    const prefixSlashCount = slashCount - 1;
    if (prefixSlashCount > 0) {
      flushActiveSpan();
      previewParts.push(content.slice(index, slashEnd - 1));
      column += prefixSlashCount;
    }

    let unicodeEnd = slashEnd;
    while (unicodeEnd < content.length && content[unicodeEnd] === 'u') {
      unicodeEnd++;
    }
    const hexadecimal = content.slice(unicodeEnd, unicodeEnd + UNICODE_ESCAPE_HEX_LENGTH);
    if (unicodeEnd > slashEnd && UNICODE_ESCAPE_HEX_PATTERN.test(hexadecimal)) {
      const decoded = String.fromCharCode(Number.parseInt(hexadecimal, UNICODE_HEX_RADIX));
      if (isChineseReadableCharacter(decoded)) {
        previewParts.push(decoded);
        // 连续的中文转义合并为同一高亮区间，便于整词高亮与“上一处/下一处”按片段跳转。
        if (activeSpan && activeSpan.endLineNumber === lineNumber && activeSpan.endColumn === column) {
          activeSpan.endColumn += decoded.length;
        } else {
          flushActiveSpan();
          activeSpan = {
            startLineNumber: lineNumber,
            startColumn: column,
            endLineNumber: lineNumber,
            endColumn: column + decoded.length
          };
        }
        decodedLines.add(lineNumber);
        column += decoded.length;
        convertedCount++;
        index = unicodeEnd + UNICODE_ESCAPE_HEX_LENGTH;
        continue;
      }
    }
    flushActiveSpan();
    previewParts.push('\\');
    column++;
    index = slashEnd;
  }

  flushActiveSpan();
  return {
    content: previewParts.join(''),
    convertedCount,
    ranges,
    lineCount: decodedLines.size
  };
}

/**
 * 懒加载创建独立的只读 Monaco 中文预览实例，并接入底部状态栏光标同步。
 *
 * @returns {object} 只读预览视图控制器
 */
function ensureUnicodePreviewView() {
  if (!state.unicodePreviewView) {
    state.unicodePreviewView = window.jarPatchEditor.createUnicodePreviewView(elements.unicodePreview);
    state.unicodePreviewView.setReadingOptions(readingOptions());
    state.unicodePreviewView.onCursorChange((position) => {
      if (state.unicodePreviewOpen) {
        updateCursorStatus(position);
      }
    });
  }
  return state.unicodePreviewView;
}

/**
 * 更新中文预览栏中的当前定位计数与上下处按钮可用态。
 */
function updateUnicodePreviewMatchStatus() {
  const total = state.unicodePreviewRanges.length;
  const activeRange = total > 0 && state.unicodePreviewActiveIndex >= UNICODE_PREVIEW_FIRST_INDEX
    ? state.unicodePreviewRanges[state.unicodePreviewActiveIndex]
    : null;
  if (activeRange) {
    elements.unicodePreviewMatchStatus.textContent = `${state.unicodePreviewActiveIndex + 1}${MESSAGE_UNICODE_PREVIEW_MATCH_SEPARATOR}${total}${MESSAGE_UNICODE_PREVIEW_LINE_PREFIX}${activeRange.startLineNumber}${MESSAGE_UNICODE_PREVIEW_LINE_SUFFIX}`;
  } else {
    elements.unicodePreviewMatchStatus.textContent = '';
  }
  const canNavigate = total >= UNICODE_PREVIEW_MIN_NAVIGABLE_COUNT;
  elements.unicodePreviewPrevBtn.disabled = !canNavigate;
  elements.unicodePreviewNextBtn.disabled = !canNavigate;
}

/**
 * 根据当前文件类型与可编辑状态更新预览栏中的“转为中文并编辑”按钮。
 * 仅对可编辑的 .java 文件开放，避免把 .properties 等按 ISO-8859-1 读取的资源文件改写导致乱码。
 *
 * @param {{convertedCount: number}|null} decoded 当前解码统计
 */
function updateUnicodePreviewApplyButton(decoded) {
  const canApply = Boolean(
    state.currentProject
    && state.currentFilePath
    && isJavaSourceFile(state.currentFilePath)
    && !elements.editor.disabled
    && decoded
    && decoded.convertedCount > 0
  );
  elements.unicodePreviewApplyBtn.hidden = !canApply;
  elements.unicodePreviewApplyBtn.disabled = !canApply;
}

/**
 * 刷新只读中文预览顶部提示条摘要信息。
 *
 * @param {{convertedCount: number, ranges: Array<object>, lineCount: number}} decoded 解码统计结果
 */
function renderUnicodePreviewSummary(decoded) {
  const tailUnit = isJavaSourceFile(state.currentFilePath)
    ? MESSAGE_UNICODE_PREVIEW_SUMMARY_LINE_UNIT
    : MESSAGE_UNICODE_PREVIEW_SUMMARY_RESOURCE_UNIT;
  elements.unicodePreviewSummary.textContent = `${MESSAGE_UNICODE_PREVIEW_SUMMARY_PREFIX}${decoded.ranges.length}${MESSAGE_UNICODE_PREVIEW_SUMMARY_SPAN_UNIT}${decoded.convertedCount}${MESSAGE_UNICODE_PREVIEW_SUMMARY_CHAR_UNIT}${decoded.lineCount}${tailUnit}`;
  updateUnicodePreviewMatchStatus();
  updateUnicodePreviewApplyButton(decoded);
}

/**
 * 在只读中文预览中跳转到上一处或下一处解码中文位置。
 *
 * @param {number} step 步进方向（-1 表示上一处，1 表示下一处）
 */
function navigateUnicodePreviewMatch(step) {
  if (!state.unicodePreviewOpen || !state.unicodePreviewView || !state.unicodePreviewRanges.length) {
    return;
  }
  state.unicodePreviewActiveIndex = state.unicodePreviewView.revealRange(state.unicodePreviewActiveIndex + step);
  updateUnicodePreviewMatchStatus();
  state.unicodePreviewView.focus();
}

/**
 * 保存后刷新当前打开的只读中文预览内容，保持滚动位置不变。
 */
function refreshUnicodePreviewContent() {
  if (!state.unicodePreviewOpen || !state.unicodePreviewView) {
    return;
  }
  const decoded = decodeChineseUnicodeEscapes(elements.editor.value);
  if (!decoded.convertedCount) {
    closeUnicodePreview({ syncScrollToEditor: true });
    return;
  }
  state.unicodePreviewRanges = decoded.ranges;
  state.unicodePreviewActiveIndex = state.unicodePreviewView.updateContent({
    content: decoded.content,
    language: elements.editor.getLanguageId(),
    ranges: decoded.ranges
  });
  renderUnicodePreviewSummary(decoded);
}

/**
 * 输入路径上的 Unicode 预览按钮刷新按固定间隔合帧；全文转义检查随文件大小线性，
 * 逐键执行会让大文件输入持续卡顿。打开文件、保存等一次性路径仍直接调用
 * updateUnicodePreviewButton。
 */
function scheduleUnicodePreviewButtonRefresh() {
  if (state.unicodePreviewRefreshTimer) {
    return;
  }
  state.unicodePreviewRefreshTimer = setTimeout(() => {
    state.unicodePreviewRefreshTimer = null;
    updateUnicodePreviewButton();
  }, UNICODE_PREVIEW_REFRESH_DELAY_MS);
}

/**
 * 根据当前文件内容与预览状态更新中文预览按钮可用性。
 */
function updateUnicodePreviewButton() {
  elements.unicodePreviewBtn.disabled = elements.editor.disabled
    || !state.currentFilePath
    || (!state.unicodePreviewOpen && !elements.editor.value.includes('\\u'));
}

/**
 * 关闭只读中文预览并恢复原始编辑器；原始文本始终保存在 editor 中，不参与替换。
 *
 * @param {{syncScrollToEditor?: boolean}} [options] 关闭选项；用户主动返回原文时同步预览滚动位置回主编辑器
 */
function closeUnicodePreview(options = {}) {
  const { syncScrollToEditor = false } = options;
  const previewScrollTop = state.unicodePreviewOpen && syncScrollToEditor && state.unicodePreviewView
    ? state.unicodePreviewView.getScrollTop()
    : null;
  state.unicodePreviewOpen = false;
  state.unicodePreviewRanges = [];
  state.unicodePreviewActiveIndex = UNICODE_PREVIEW_NO_ACTIVE_INDEX;
  if (state.unicodePreviewView) {
    state.unicodePreviewView.clear();
  }
  elements.unicodePreviewPanel.hidden = true;
  elements.unicodePreviewSummary.textContent = '';
  elements.unicodePreviewMatchStatus.textContent = '';
  elements.unicodePreviewPrevBtn.disabled = true;
  elements.unicodePreviewNextBtn.disabled = true;
  elements.unicodePreviewApplyBtn.hidden = true;
  elements.unicodePreviewApplyBtn.disabled = true;
  elements.editor.hidden = false;
  if (previewScrollTop !== null) {
    // 预览与原文行号严格 1:1 对齐，返回原文时同步纵向位置便于直接定位修改。
    elements.editor.scrollTop = previewScrollTop;
  }
  if (state.currentFilePath) {
    updateCursorStatus(elements.editor.getCursorPosition());
  }
  setButtonLabel(elements.unicodePreviewBtn, BUTTON_TEXT_UNICODE_PREVIEW);
  elements.unicodePreviewBtn.setAttribute('aria-pressed', 'false');
  updateEditorActionButtons();
  updateUnicodePreviewButton();
}

/**
 * 在原始 Monaco 编辑器和只读 Monaco 中文预览之间切换。
 * 入口为顶部“中文预览 / 返回原文”按钮；渲染结果仅落在独立只读预览模型，不改写源文件。
 */
function toggleUnicodePreview() {
  if (state.unicodePreviewOpen) {
    closeUnicodePreview({ syncScrollToEditor: true });
    elements.editor.focus();
    return;
  }
  const decoded = decodeChineseUnicodeEscapes(elements.editor.value);
  if (!decoded.convertedCount) {
    notify(MESSAGE_UNICODE_PREVIEW_EMPTY, NOTICE_TYPE_INFO);
    return;
  }
  const sourceScrollTop = elements.editor.scrollTop;
  // 先切换面板可见性，再初始化并打开 Monaco 只读预览，确保视口高度与滚动定位计算准确。
  elements.editor.hidden = true;
  elements.unicodePreviewPanel.hidden = false;
  const previewView = ensureUnicodePreviewView();
  const openResult = previewView.open({
    content: decoded.content,
    language: elements.editor.getLanguageId(),
    ranges: decoded.ranges,
    initialScrollTop: sourceScrollTop
  });
  state.unicodePreviewRanges = decoded.ranges;
  state.unicodePreviewActiveIndex = openResult.activeIndex;
  state.unicodePreviewOpen = true;
  renderUnicodePreviewSummary(decoded);
  setButtonLabel(elements.unicodePreviewBtn, BUTTON_TEXT_UNICODE_SOURCE);
  elements.unicodePreviewBtn.setAttribute('aria-pressed', 'true');
  updateEditorActionButtons();
  updateUnicodePreviewButton();
  previewView.focus();
}

/**
 * 将当前 Java 文件中的中文 Unicode 转义一键还原到主编辑器并切回可编辑状态。
 * 入口为预览栏“转为中文并编辑”按钮；实际执行点在主编辑器 Monaco 的可撤销编辑接口，
 * 结果先落在内存文档（支持 Ctrl+Z 一步撤回并自动触发 JDT LS 同步），由用户保存后再原子落盘。
 */
function applyUnicodeDecodeToEditor() {
  if (!state.unicodePreviewOpen || !state.currentProject || !state.currentFilePath || elements.editor.disabled) {
    return;
  }
  if (!isJavaSourceFile(state.currentFilePath)) {
    notify(MESSAGE_UNICODE_APPLY_JAVA_ONLY, NOTICE_TYPE_INFO);
    return;
  }
  const decoded = decodeChineseUnicodeEscapes(elements.editor.value);
  if (!decoded.convertedCount) {
    closeUnicodePreview({ syncScrollToEditor: true });
    elements.editor.focus();
    return;
  }
  // 先记录预览中的滚动位置与光标坐标，切回主编辑器完成替换后再原位落焦，避免视线跳动。
  const previewScrollTop = state.unicodePreviewView ? state.unicodePreviewView.getScrollTop() : null;
  const previewCursor = state.unicodePreviewView ? state.unicodePreviewView.getCursorPosition() : null;
  closeUnicodePreview({ syncScrollToEditor: false });
  const applied = elements.editor.replaceContentUndoable(decoded.content, {
    cursorPosition: previewCursor,
    scrollTop: previewScrollTop
  });
  if (!applied) {
    return;
  }
  // 立即刷新按钮可用态，避免等待输入防抖定时器才更新“中文预览”按钮状态。
  updateEditorActionButtons();
  updateUnicodePreviewButton();
  notify(
    `${MESSAGE_UNICODE_APPLY_SUCCESS_PREFIX}${decoded.ranges.length}${MESSAGE_UNICODE_APPLY_SUCCESS_MIDDLE}${decoded.convertedCount}${MESSAGE_UNICODE_APPLY_SUCCESS_SUFFIX}`,
    NOTICE_TYPE_SUCCESS
  );
}

/**
 * 解析任务日志中的进度信息。
 *
 * @param message 任务日志文本
 * @return 进度和正文
 */
function parseTaskProgress(message) {
  const match = MESSAGE_TASK_PROGRESS_PATTERN.exec(message);
  if (!match) {
    return { progress: null, detail: message };
  }
  return {
    progress: Number.parseInt(match[1], NUMBER_PARSE_RADIX),
    detail: match[2] || message
  };
}

/**
 * 更新任务状态栏文案、可视化状态点与进度条百分比。
 *
 * @param title    标题文案
 * @param detail   详情文案
 * @param active   是否处于执行中
 * @param barState 任务栏视觉状态（idle / running / done / failed / canceled）
 * @param progress 进度百分比（0-100），传入 null 时保持当前进度条
 */
function updateTaskPanel(title, detail, active, barState = null, progress = null) {
  setExportResultPath(null);
  state.lastTaskLog = null;
  elements.lastTaskLogBtn.hidden = true;
  elements.taskStatusText.textContent = title;
  updateTaskDetail(detail);
  elements.cancelTaskBtn.hidden = !active;
  elements.cancelTaskBtn.disabled = !active || state.currentTaskCancelRequested;
  elements.taskBar.dataset.state = barState || (active ? TASK_STATE_RUNNING : TASK_STATE_IDLE);
  elements.dismissTaskBtn.hidden = barState !== TASK_STATE_FAILED;
  updateCompileRetryButton();
  if (typeof progress === 'number' && !Number.isNaN(progress)) {
    const clamped = Math.min(Math.max(progress, TASK_PROGRESS_MIN), TASK_PROGRESS_MAX);
    elements.taskProgressFill.style.width = `${clamped}%`;
  }
}

function updateTaskDetail(detail) {
  elements.taskStatusDetail.textContent = detail;
  elements.taskStatusDetail.title = detail;
}

function updateCompileRetryButton() {
  elements.retryCompileBtn.hidden = elements.taskBar.dataset.state !== TASK_STATE_FAILED
    || !state.currentProject || state.failedCompileProjectId !== state.currentProject.id;
}

function dismissTaskFailure() {
  renderCompileDiagnostics();
  state.failedCompileProjectId = null;
  updateTaskPanel(MESSAGE_TASK_IDLE, MESSAGE_TASK_IDLE_DETAIL, false, TASK_STATE_IDLE, TASK_PROGRESS_MIN);
}

/**
 * 恢复工作台可操作状态。
 */
function restoreWorkspaceControls() {
  if (state.taskStarting || state.currentTask) {
    return;
  }
  document.getElementById('saveAllBtn').disabled = !hasDrafts() || state.savingTabsForCompile;
  elements.openArchiveBtn.disabled = false;
  elements.sidebarQuickOpenBtn.disabled = false;
  elements.settingsBtn.disabled = false;
  elements.errorGuideBtn.disabled = false;
  elements.projectSettingsBtn.disabled = !state.currentProject;
  elements.projectHistoryBtn.disabled = !state.currentProject;
  elements.cleanupWorkspaceBtn.disabled = !state.currentProject;
  elements.orphanWorkspacesBtn.disabled = false;
  elements.projectList.inert = false;
  elements.editorTabs.inert = false;
  elements.fileTree.inert = false;
  elements.editorBreadcrumb.inert = false;
  elements.searchResults.inert = false;
  elements.analysisToggleBtn.disabled = false;
  elements.analysisCloseBtn.disabled = false;
  document.getElementById('openFilePickerBtn').disabled = !state.currentProject;
  everywhereBtn.disabled = !state.currentProject;
  document.getElementById('recentTabsBtn').disabled = !state.closedTabs.length || state.savingTabsForCompile;
  updateTabMenuActions();
  elements.compactFoldersBtn.disabled = !state.currentProject;
  elements.collapseTreeBtn.disabled = !state.currentProject;
  setProjectSearchDisabled(!state.currentProject);
  const noActiveFile = !state.currentProject || !state.currentFilePath;
  const readOnly = Boolean(activeTab()?.readOnly);
  elements.saveBtn.disabled = noActiveFile || readOnly;
  elements.fileEncodingSelect.disabled = !state.currentFilePath || isJavaSourceFile(state.currentFilePath);
  elements.editor.setReadOnly(noActiveFile || readOnly, noActiveFile);
  updateUnicodePreviewButton();
  updateEditorActionButtons();
  elements.analyzeBtn.disabled = !state.currentProject;
  elements.diffBtn.disabled = !state.currentProject;
  elements.compileBtn.disabled = !state.currentProject;
  const patchImportUnavailable = !state.currentProject || state.patchDirectoryOpening || state.nestedArchiveReplacing;
  elements.patchDirectoryBtn.disabled = patchImportUnavailable;
  elements.replaceNestedArchiveBtn.disabled = patchImportUnavailable;
  elements.exportBtn.disabled = !state.currentProject;
  elements.compileBtn.classList.remove('busy');
  elements.exportBtn.classList.remove('busy');
  setButtonLabel(elements.compileBtn, hasDrafts() ? BUTTON_SAVE_COMPILE : BUTTON_TEXT_COMPILE);
  setButtonLabel(elements.exportBtn, BUTTON_TEXT_EXPORT);
  setButtonLabel(elements.analyzeBtn, BUTTON_TEXT_ANALYZE);
  elements.cancelTaskBtn.disabled = true;
  updateCompileRetryButton();
}

/**
 * 锁定工作台控件，避免任务执行期间并发修改。
 */
function lockWorkspaceControls() {
  everywhereBtn.disabled = true;
  setEditorFocusMode(false);
  focusEditorBtn.hidden = true;
  bookmarkToggle.disabled = true;
  elements.openArchiveBtn.disabled = true;
  elements.sidebarQuickOpenBtn.disabled = true;
  elements.settingsBtn.disabled = true;
  elements.errorGuideBtn.disabled = true;
  elements.projectSettingsBtn.disabled = true;
  elements.projectHistoryBtn.disabled = true;
  elements.cleanupWorkspaceBtn.disabled = true;
  elements.orphanWorkspacesBtn.disabled = true;
  elements.projectList.inert = true;
  elements.editorTabs.inert = true;
  elements.openTabsBtn.disabled = true;
  elements.fileTree.inert = true;
  elements.editorBreadcrumb.inert = true;
  elements.copyFileLocationBtn.disabled = true;
  elements.searchResults.inert = true;
  elements.analysisToggleBtn.disabled = true;
  elements.analysisCloseBtn.disabled = true;
  elements.compactFoldersBtn.disabled = true;
  elements.collapseTreeBtn.disabled = true;
  setProjectSearchDisabled(true);
  elements.saveBtn.disabled = true;
  elements.fileEncodingSelect.disabled = true;
  elements.unicodePreviewBtn.disabled = true;
  elements.editor.disabled = true;
  document.getElementById('surroundCodeBtn').disabled = true;
  editingToolsMenu.hidden = true;
  columnModeBtn.hidden = true;
  document.getElementById('extractVariableBtn').disabled = true;
  document.getElementById('postfixBtn').disabled = true;
  document.getElementById('insertTemplateBtn').disabled = true;
  document.getElementById('generateMembersBtn').disabled = true;
  recentLocationsBtn.disabled = true;
  compareTabsBtn.disabled = true;
  document.getElementById('renameSymbolBtn').disabled = true;
  for (const id of ['openFilePickerBtn', 'recentTabsBtn', 'lastEditBtn', 'draftTabsBtn', 'closeOtherSavedTabsBtn', 'fileBaselineBtn', 'referencesBtn', 'implementationsBtn', 'methodOutlineBtn', 'saveAllBtn', 'formatDocumentBtn']) {
    document.getElementById(id).disabled = true;
  }
  elements.quickFixBtn.disabled = true;
  elements.organizeImportsBtn.disabled = true;
  elements.aiInlineBtn.disabled = true;
  elements.aiAssistantBtn.disabled = true;
  elements.analyzeBtn.disabled = true;
  elements.diffBtn.disabled = true;
  elements.compileBtn.disabled = true;
  elements.patchDirectoryBtn.disabled = true;
  elements.replaceNestedArchiveBtn.disabled = true;
  elements.exportBtn.disabled = true;
}

/**
 * 关闭当前任务 WebSocket。
 */
function closeTaskSocket() {
  if (state.currentTaskSocket) {
    state.currentTaskSocket.onopen = null;
    state.currentTaskSocket.onmessage = null;
    state.currentTaskSocket.onerror = null;
    state.currentTaskSocket.onclose = null;
    state.currentTaskSocket.close();
    state.currentTaskSocket = null;
  }
}

/**
 * 打开当前任务的实时日志 WebSocket。
 *
 * @param taskId 任务 ID
 * @return 连接完成后的 Promise
 */
async function openTaskSocket(taskId) {
  closeTaskSocket();
  let socket;
  try {
    socket = new WebSocket(window.jarPatchApiClient.taskWebSocketUrl(taskId));
  } catch (error) {
    appendLog(`${MESSAGE_TASK_LOG_UNAVAILABLE}：${error.message}`);
    return null;
  }
  state.currentTaskSocket = socket;
  return new Promise((resolve) => {
    let settled = false;
    const settle = (value) => {
      if (!settled) {
        settled = true;
        resolve(value);
      }
    };
    const taskLabel = state.currentTask ? getTaskLabel(state.currentTask.taskType) : MESSAGE_TASK_PANEL_LABEL;
    socket.onopen = () => {
      updateTaskPanel(`${taskLabel} · 0%`, MESSAGE_TASK_CONNECTED, true, TASK_STATE_RUNNING, TASK_PROGRESS_MIN);
      settle(socket);
    };
    socket.onmessage = (event) => {
      const message = String(event.data || '');
      appendLog(message);
      const parsed = parseTaskProgress(message);
      if (parsed.progress == null) {
        updateTaskDetail(parsed.detail);
        return;
      }
      updateTaskPanel(`${taskLabel} · ${parsed.progress}%`, parsed.detail, true, TASK_STATE_RUNNING, parsed.progress);
    };
    socket.onerror = () => {
      appendLog(MESSAGE_TASK_LOG_UNAVAILABLE);
      settle(null);
    };
    socket.onclose = () => settle(null);
    setTimeout(() => settle(null), 1500);
  });
}

/**
 * 开始一条可实时追踪的任务会话。
 *
 * @param task 任务记录
 */
function beginTaskSession(task) {
  state.currentTask = task;
  state.taskStarting = false;
  state.currentTaskAbortController = new AbortController();
  state.currentTaskCancelRequested = false;
  updateTaskPanel(`${getTaskLabel(task.taskType)} · 0%`, task.message || MESSAGE_TASK_PANEL_READY, true, TASK_STATE_RUNNING, TASK_PROGRESS_MIN);
}

/**
 * 结束当前任务会话。
 *
 * @param taskType 任务类型
 * @param status   最终状态文案
 * @param detail   最终详情文案
 * @param barState 任务栏结束态标识
 */
function endTaskSession(taskType, status, detail, barState) {
  const label = getTaskLabel(taskType);
  const finalProgress = barState === TASK_STATE_DONE ? TASK_PROGRESS_MAX : null;
  updateTaskPanel(`${label} · ${status}`, detail, false, barState, finalProgress);
  closeTaskSocket();
  state.taskStarting = false;
  state.currentTaskAbortController = null;
  state.currentTaskCancelRequested = false;
  state.currentTask = null;
  restoreWorkspaceControls();
}

/**
 * 创建任务、连接实时日志并执行后续请求。
 *
 * @param taskType     任务类型
 * @param projectId    项目 ID，可为空
 * @param message      初始消息
 * @param requestRunner 具体业务请求
 * @return 业务请求结果
 */
async function executeTaskOperation(taskType, projectId, message, requestRunner) {
  if (state.taskStarting || state.currentTask) {
    throw new Error(MESSAGE_TASK_IN_PROGRESS);
  }
  const session = state.projectSessionId;
  let operation;
  state.taskStarting = true;
  state.failedCompileProjectId = null;
  lockWorkspaceControls();
  if (taskType === TASK_TYPE_COMPILE) {
    setActionButtonRunning(elements.compileBtn, BUTTON_TEXT_COMPILE_RUNNING);
  } else if (taskType === TASK_TYPE_EXPORT) {
    setActionButtonRunning(elements.exportBtn, BUTTON_TEXT_EXPORT_RUNNING);
  }
  updateTaskPanel(`${getTaskLabel(taskType)} · 0%`, message, false, TASK_STATE_RUNNING, TASK_PROGRESS_MIN);
  try {
    const task = await api('/api/tasks', {
      method: 'POST',
      body: JSON.stringify({ taskType, projectId, message })
    });
    operation = { operationId: task.id, operationType: taskType, projectId };
    beginTaskSession(task);
    await openTaskSocket(task.id);
    const result = await requestRunner(task, state.currentTaskAbortController.signal);
    // 导入任务创建时还没有项目 ID，只有成功落库后才能关联新项目的源码。
    if (taskType === TASK_TYPE_IMPORT && result) operation.projectId = result.id;
    endTaskSession(taskType, MESSAGE_TASK_PANEL_DONE, result && result.message ? result.message : MESSAGE_TASK_COMPLETED, TASK_STATE_DONE);
    return result;
  } catch (error) {
    if (state.currentTask && isTaskCanceledError(error)) {
      endTaskSession(taskType, MESSAGE_TASK_PANEL_CANCELED, MESSAGE_TASK_CANCELED, TASK_STATE_CANCELED);
      notify(MESSAGE_TASK_CANCELED, NOTICE_TYPE_INFO);
      return null;
    }
    if (taskType === TASK_TYPE_COMPILE) {
      state.failedCompileProjectId = projectId;
    }
    const failureMessage = state.taskStarting ? MESSAGE_TASK_START_FAILED : MESSAGE_TASK_FAILED;
    endTaskSession(taskType, MESSAGE_TASK_PANEL_FAILED, error.message || failureMessage, TASK_STATE_FAILED);
    throw error;
  } finally {
    if (operation?.operationId && session === state.projectSessionId) {
      state.lastTaskLog = operation;
      elements.lastTaskLogBtn.hidden = false;
    }
  }
}

/**
 * 取消当前执行中的任务。
 */
async function cancelCurrentTask() {
  if (!state.currentTask || state.currentTaskCancelRequested) {
    return;
  }
  const task = state.currentTask;
  const controller = state.currentTaskAbortController;
  state.currentTaskCancelRequested = true;
  updateTaskPanel(`${getTaskLabel(task.taskType)} · ${MESSAGE_TASK_PANEL_RUNNING}`, MESSAGE_TASK_CANCELING, true);
  try {
    const latest = await api(`/api/tasks/${task.id}/cancel`, { method: 'POST' });
    if (!state.currentTask || state.currentTask.id !== task.id) {
      return;
    }
    if (latest.status === TASK_STATUS_CANCELED) {
      if (controller) {
        controller.abort();
      }
    } else {
      // 最终提交先于取消完成时保留业务响应，由实际结果结束会话。
      state.currentTaskCancelRequested = false;
      updateTaskPanel(`${getTaskLabel(task.taskType)} · ${MESSAGE_TASK_PANEL_RUNNING}`, latest.message, true);
    }
  } catch (error) {
    if (state.currentTask && state.currentTask.id === task.id) {
      state.currentTaskCancelRequested = false;
      updateTaskPanel(`${getTaskLabel(task.taskType)} · ${MESSAGE_TASK_PANEL_RUNNING}`, `${MESSAGE_TASK_CANCEL_FAILED}：${error.message}`, true);
      notify(`${MESSAGE_TASK_CANCEL_FAILED}：${error.message}`, NOTICE_TYPE_ERROR);
    }
  }
}

/**
 * 切换开发能力配置弹窗的分段标签页。
 *
 * @param {string} tabName 目标标签名（jdk / jdtls / ai）
 */
function selectSettingsTab(tabName) {
  const normalized = tabName === SETTINGS_TAB_JDTLS || tabName === SETTINGS_TAB_AI
    ? tabName
    : SETTINGS_TAB_JDK;
  state.activeSettingsTab = normalized;
  elements.settingsTabs.querySelectorAll('[data-settings-tab]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.settingsTab === normalized));
  });
  elements.settingsDialog.querySelectorAll('[data-settings-pane]').forEach((pane) => {
    pane.hidden = pane.dataset.settingsPane !== normalized;
  });
}

/**
 * 同步开发能力配置标签页的实时状态指示圆点。
 */
function updateSettingsTabDots() {
  const jdkReady = Boolean(state.jdkSettings && state.jdkSettings.effectiveValid);
  elements.settingsDotJdk.className = `tab-status-dot ${jdkReady ? 'ready' : 'warn'}`;

  const jdtlsEnabled = elements.languageServerEnabledInput.checked;
  elements.settingsDotJdtls.className = `tab-status-dot ${jdtlsEnabled ? 'ready' : ''}`.trim();

  const aiEnabled = elements.aiEnabledInput.checked;
  elements.settingsDotAi.className = `tab-status-dot ${aiEnabled ? 'ready' : ''}`.trim();
}

/**
 * 打开开发能力配置弹窗，同时读取编译 JDK、JDT LS 与 AI 配置。
 */
async function openSettingsDialog() {
  if (!window.jarPatchAuth.isAdmin()) {
    notify(MESSAGE_ADMIN_ONLY_ACTION, NOTICE_TYPE_INFO);
    return;
  }
  selectSettingsTab(SETTINGS_TAB_JDK);
  elements.settingsDialog.classList.add('open');
  elements.settingsDialog.setAttribute('aria-hidden', 'false');
  renderJdkSettings(null, MESSAGE_SETTINGS_LOADING);
  void loadBundledJdkVersion();
  try {
    const [jdkSettings, developmentSettings] = await Promise.all([
      api('/api/settings/jdk'),
      window.jarPatch.getDevelopmentSettings()
    ]);
    state.jdkSettings = jdkSettings;
    state.developmentSettings = developmentSettings;
    renderJdkSettings(jdkSettings, MESSAGE_DEVELOPMENT_SETTINGS_SUMMARY);
    renderDevelopmentSettings(developmentSettings);
    updateSettingsTabDots();
    updateEditorActionButtons();
  } catch (error) {
    renderJdkSettings(null, MESSAGE_SETTINGS_LOADING);
    updateSettingsTabDots();
    notify(`${MESSAGE_DEVELOPMENT_SETTINGS_LOAD_FAILED}：${error.message}`, NOTICE_TYPE_ERROR);
  }
}

/**
 * 读取并显示随发布包分发的编译 JDK 版本。
 */
async function loadBundledJdkVersion() {
  elements.bundledJdkVersion.textContent = MESSAGE_SETTINGS_LOADING;
  try {
    const version = await window.jarPatch.getBundledJdkVersion();
    elements.bundledJdkVersion.textContent = version || MESSAGE_BUNDLED_JDK_NOT_INCLUDED;
  } catch (error) {
    console.error(MESSAGE_BUNDLED_JDK_LOAD_FAILED, error);
    elements.bundledJdkVersion.textContent = MESSAGE_BUNDLED_JDK_LOAD_FAILED;
  }
}

/**
 * 关闭 JDK 配置弹窗。
 */
function closeSettingsDialog() {
  elements.settingsDialog.classList.remove('open');
  elements.settingsDialog.setAttribute('aria-hidden', 'true');
}

/**
 * 渲染 JDK 配置状态。
 *
 * @param settings JDK 配置视图
 * @param summary  弹窗说明文案
 */
function renderJdkSettings(settings, summary) {
  const view = settings || {
    configuredJavaHome: '',
    configuredJavacPath: '',
    configuredValid: false,
    effectiveJavaHome: '',
    effectiveJavacPath: '',
    effectiveValid: false,
    message: MESSAGE_SETTINGS_LOADING
  };
  elements.settingsDialogSummary.textContent = summary || MESSAGE_SETTINGS_SUMMARY;
  elements.jdkHomeInput.value = view.configuredJavaHome || '';
  elements.jdkSettingsTip.textContent = MESSAGE_SETTINGS_TIP;
  elements.jdkSettingsStatus.innerHTML = `
    <div class="settings-status-item">
      <div class="settings-status-label">已保存路径</div>
      <div class="settings-status-value">${escapeHtml(view.configuredJavaHome || '未保存')}</div>
    </div>
    <div class="settings-status-item">
      <div class="settings-status-label">已保存 javac</div>
      <div class="settings-status-value">${escapeHtml(view.configuredJavacPath || '未校验')}</div>
    </div>
    <div class="settings-status-item">
      <div class="settings-status-label">生效路径</div>
      <div class="settings-status-value">${escapeHtml(view.effectiveJavaHome || '未检测到')}</div>
    </div>
    <div class="settings-status-item">
      <div class="settings-status-label">生效 javac</div>
      <div class="settings-status-value">${escapeHtml(view.effectiveJavacPath || '未检测到')}</div>
    </div>
    <div class="settings-status-item">
      <div class="settings-status-label">状态说明</div>
      <div class="settings-status-value">${escapeHtml(view.message || MESSAGE_SETTINGS_SUMMARY)}</div>
    </div>
  `;
}

/**
 * 渲染脱敏后的 JDT LS 与 AI 配置。
 *
 * @param settings Electron 主进程返回的开发能力配置
 */
function renderDevelopmentSettings(settings) {
  const view = settings || {
    languageServerEnabled: false,
    jdtLsHome: '',
    jdtLsJavaHome: '',
    aiEnabled: false,
    aiProtocol: 'responses',
    aiMessagesAuth: 'x-api-key',
    aiEndpoint: '',
    aiModel: '',
    hasAiApiKey: false
  };
  elements.languageServerEnabledInput.checked = view.languageServerEnabled;
  elements.jdtLsHomeInput.value = view.jdtLsHome || '';
  elements.jdtLsJavaHomeInput.value = view.jdtLsJavaHome || '';
  elements.jdtLsHomeInput.placeholder = view.bundledLanguageServerAvailable
    ? '留空使用内置 Eclipse JDT LS'
    : '包含 plugins 和 config_win 等目录';
  elements.jdtLsJavaHomeInput.placeholder = view.bundledLanguageServerAvailable
    ? '留空使用内置 JDK 21'
    : 'Java 21 或更高版本的 JDK 目录';
  elements.aiEnabledInput.checked = view.aiEnabled;
  elements.aiProtocolSelect.value = view.aiProtocol || 'responses';
  elements.aiMessagesAuthSelect.value = view.aiMessagesAuth || 'x-api-key';
  updateAiProtocolFields();
  elements.aiEndpointInput.value = view.aiEndpoint || '';
  elements.aiModelInput.value = view.aiModel || '';
  elements.aiApiKeyInput.value = '';
  elements.clearAiApiKeyInput.checked = false;
  elements.developmentSettingsStatus.textContent = view.hasAiApiKey
    ? MESSAGE_AI_KEY_SAVED
    : MESSAGE_AI_KEY_EMPTY;
}

/**
 * 根据所选 AI 协议展示地址示例和适用的鉴权选项。
 */
function updateAiProtocolFields() {
  const option = elements.aiProtocolSelect.selectedOptions[0];
  const example = option?.dataset.endpointExample;
  elements.aiEndpointInput.placeholder = example ? `例如：${example}` : '';
  elements.aiMessagesAuthField.hidden = option?.value !== 'anthropic-messages';
}

/**
 * 设置 JDK 配置弹窗中的按钮状态。
 *
 * @param busy 是否忙碌
 */
function setSettingsDialogBusy(busy) {
  elements.jdkHomeInput.disabled = busy;
  elements.browseJdkBtn.disabled = busy;
  elements.saveJdkSettingsBtn.disabled = busy;
  elements.closeSettingsBtn.disabled = busy;
  elements.languageServerEnabledInput.disabled = busy;
  elements.jdtLsHomeInput.disabled = busy;
  elements.browseJdtLsBtn.disabled = busy;
  elements.jdtLsJavaHomeInput.disabled = busy;
  elements.browseJdtLsJavaBtn.disabled = busy;
  elements.aiEnabledInput.disabled = busy;
  elements.aiProtocolSelect.disabled = busy;
  elements.aiMessagesAuthSelect.disabled = busy;
  elements.aiEndpointInput.disabled = busy;
  elements.aiModelInput.disabled = busy;
  elements.aiApiKeyInput.disabled = busy;
  elements.clearAiApiKeyInput.disabled = busy;
}

/**
 * 浏览并填充 JDK 安装目录。
 */
async function pickJdkHomeDirectory() {
  const initialPath = elements.jdkHomeInput.value.trim()
    || (state.jdkSettings && state.jdkSettings.configuredJavaHome)
    || (state.jdkSettings && state.jdkSettings.effectiveJavaHome)
    || '';
  const selectedPath = await window.jarPatch.pickDirectory(initialPath, '选择 JDK 安装目录');
  if (!selectedPath) {
    return;
  }
  elements.jdkHomeInput.value = selectedPath;
}

/**
 * 浏览并填充 Eclipse JDT LS 解压目录。
 */
async function pickJdtLsHomeDirectory() {
  const selectedPath = await window.jarPatch.pickDirectory(
    elements.jdtLsHomeInput.value.trim(),
    '选择 Eclipse JDT LS 解压目录'
  );
  if (selectedPath) {
    elements.jdtLsHomeInput.value = selectedPath;
  }
}

/**
 * 浏览并填充 JDT LS 专用 Java 21+ 运行 JDK。
 */
async function pickJdtLsJavaHomeDirectory() {
  const selectedPath = await window.jarPatch.pickDirectory(
    elements.jdtLsJavaHomeInput.value.trim(),
    '选择 JDT LS 运行 JDK（Java 21+）'
  );
  if (selectedPath) {
    elements.jdtLsJavaHomeInput.value = selectedPath;
  }
}

/**
 * 保存编译 JDK、Java 语言服务器与 AI 配置，并分别报告两个独立配置域的结果。
 */
async function saveJdkSettings() {
  const javaHome = elements.jdkHomeInput.value.trim();
  setSettingsDialogBusy(true);
  try {
    const developmentRequest = {
      languageServerEnabled: elements.languageServerEnabledInput.checked,
      jdtLsHome: elements.jdtLsHomeInput.value.trim(),
      jdtLsJavaHome: elements.jdtLsJavaHomeInput.value.trim(),
      aiEnabled: elements.aiEnabledInput.checked,
      aiProtocol: elements.aiProtocolSelect.value,
      aiMessagesAuth: elements.aiMessagesAuthSelect.value,
      aiEndpoint: elements.aiEndpointInput.value.trim(),
      aiModel: elements.aiModelInput.value.trim(),
      aiApiKey: elements.aiApiKeyInput.value.trim(),
      clearAiApiKey: elements.clearAiApiKeyInput.checked
    };
    const jdkPromise = javaHome
      ? api('/api/settings/jdk', {
        method: 'PUT',
        body: JSON.stringify({ javaHome })
      })
      : Promise.resolve(state.jdkSettings);
    const [jdkResult, developmentResult] = await Promise.allSettled([
      jdkPromise,
      window.jarPatch.saveDevelopmentSettings(developmentRequest)
    ]);
    const failures = [];
    if (jdkResult.status === 'fulfilled') {
      state.jdkSettings = jdkResult.value;
      renderJdkSettings(jdkResult.value, MESSAGE_DEVELOPMENT_SETTINGS_SUMMARY);
    } else {
      failures.push(`${MESSAGE_COMPILE_JDK_LABEL}：${jdkResult.reason.message}`);
    }
    if (developmentResult.status === 'fulfilled') {
      state.developmentSettings = developmentResult.value;
      renderDevelopmentSettings(developmentResult.value);
      if (state.currentProject) {
        await startLanguageIntelligence(state.currentProject);
      }
    } else {
      failures.push(`${MESSAGE_DEVELOPMENT_SETTINGS_LABEL}：${developmentResult.reason.message}`);
    }
    updateSettingsTabDots();
    if (failures.length) {
      notify(`${MESSAGE_DEVELOPMENT_SETTINGS_PARTIAL}：${failures.join('；')}`, NOTICE_TYPE_ERROR);
      return;
    }
    notify(`${MESSAGE_SETTINGS_SAVE_SUCCESS}；${MESSAGE_DEVELOPMENT_SETTINGS_SAVE_SUCCESS}`, NOTICE_TYPE_SUCCESS);
    closeSettingsDialog();
  } catch (error) {
    notify(`${MESSAGE_SETTINGS_SAVE_FAILED}：${error.message}`, NOTICE_TYPE_ERROR);
  } finally {
    setSettingsDialogBusy(false);
  }
}

/**
 * 打开并加载当前项目设置。
 */
async function openProjectSettingsDialog() {
  if (!state.currentProject) {
    return;
  }
  elements.projectSettingsDialog.classList.add('open');
  elements.projectSettingsDialog.setAttribute('aria-hidden', 'false');
  try {
    const settings = await api(`/api/projects/${state.currentProject.id}/settings`);
    state.projectSettings = settings;
    elements.projectJavaVersionInput.value = `Java ${settings.targetJavaVersion}`;
    elements.defaultExportDirectoryInput.value = settings.defaultExportDirectory || '';
    elements.maxEditableFileMbInput.value = settings.maxEditableFileBytes / BYTES_PER_MEGABYTE;
    elements.projectDefaultEncodingSelect.value = settings.defaultEncoding || 'UTF-8';
    elements.selectedNestedJarsInput.value = (settings.selectedNestedJars || []).join('\n');
    elements.uiPreferencesInput.value = settings.uiPreferencesJson || EMPTY_JSON_OBJECT;
  } catch (error) {
    notify(`${MESSAGE_PROJECT_SETTINGS_LOAD_FAILED}：${error.message}`, NOTICE_TYPE_ERROR);
    closeProjectSettingsDialog();
  }
}

/**
 * 关闭项目设置弹窗。
 */
function closeProjectSettingsDialog() {
  elements.projectSettingsDialog.classList.remove('open');
  elements.projectSettingsDialog.setAttribute('aria-hidden', 'true');
}

/**
 * 切换项目历史弹窗的分段标签页并渲染对应列表。
 *
 * @param {string} tabName 目标标签名（operations / analyses / validations）
 */
function selectHistoryTab(tabName) {
  const normalized = tabName === HISTORY_TAB_ANALYSES || tabName === HISTORY_TAB_VALIDATIONS
    ? tabName
    : HISTORY_TAB_OPERATIONS;
  state.activeHistoryTab = normalized;
  elements.projectHistoryTabs.querySelectorAll('[data-history-tab]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.historyTab === normalized));
  });
  if (state.currentProjectHistory) {
    renderActiveProjectHistoryTab();
  }
}

/**
 * 加载并展示当前项目最近的业务操作、分析和导出校验历史。
 */
async function openProjectHistoryDialog() {
  if (!state.currentProject) {
    return;
  }
  const session = state.projectSessionId;
  state.historyController?.abort();
  const controller = new AbortController();
  state.historyController = controller;
  const current = () => !controller.signal.aborted && session === state.projectSessionId;
  state.currentProjectHistory = null;
  selectHistoryTab(HISTORY_TAB_OPERATIONS);
  elements.projectHistoryDialog.classList.add('open');
  elements.projectHistoryDialog.setAttribute('aria-hidden', 'false');
  elements.projectHistoryContent.innerHTML = '<div class="empty">正在读取项目历史...</div>';
  try {
    const history = await api(`/api/projects/${state.currentProject.id}/history`, { signal: controller.signal });
    if (current()) renderProjectHistory(history);
  } catch (error) {
    if (!current()) return;
    elements.projectHistoryContent.innerHTML = '<div class="empty">项目历史读取失败</div>';
    notify(`${MESSAGE_PROJECT_HISTORY_LOAD_FAILED}：${error.message}`, NOTICE_TYPE_ERROR);
  }
}

/**
 * 关闭项目历史弹窗。
 */
function closeProjectHistoryDialog() {
  state.historyController?.abort();
  state.historyController = null;
  if (elements.taskLogDialog.open) elements.taskLogDialog.close();
  state.currentProjectHistory = null;
  elements.projectHistoryContent.replaceChildren();
  elements.projectHistoryDialog.classList.remove('open');
  elements.projectHistoryDialog.setAttribute('aria-hidden', 'true');
}

/** 从时间线按需读取该次任务的完整记录，刷新失败时仍可查阅上次成功加载的内容。 */
async function loadTaskLog(operation) {
  const session = state.projectSessionId;
  const projectId = operation.projectId;
  state.taskLogController?.abort();
  const controller = new AbortController();
  state.taskLogController = controller;
  const current = () => !controller.signal.aborted && elements.taskLogDialog.open && session === state.projectSessionId;
  elements.reloadTaskLogBtn.disabled = true;
  elements.taskLogStatus.textContent = '正在读取任务日志…';
  try {
    const logs = await api('/api/tasks/' + encodeURIComponent(operation.operationId) + '/logs', { signal: controller.signal });
    if (!current()) return;
    historyLog.clear(false);
    for (const entry of logs) {
      const status = getHistoryStatusMeta(entry.status);
      const prefix = `[${formatProjectTime(entry.createdAt)}] [${status.label} · ${entry.progress}%]`;
      historyLog.append(prefix + ' ' + (entry.message || ''), entry.status === HISTORY_STATUS_FAILED, projectId);
    }
    historyLog.updateToolbar();
    elements.taskLogStatus.textContent = logs.length ? '按记录顺序显示，复制前请检查敏感信息。' : '此任务暂无日志。';
  } catch (error) {
    if (current()) elements.taskLogStatus.textContent = '读取任务日志失败，可点击刷新重试。' + error.message;
  } finally {
    if (current()) elements.reloadTaskLogBtn.disabled = false;
  }
}

function openTaskLog(operation) {
  const dialog = elements.taskLogDialog;
  if (!operation?.operationId || dialog.open || state.taskLogController || !window.jarPatchAuth.getCurrentUser()) return;
  if (operation.projectId && operation.projectId !== state.currentProject?.id) return;
  elements.taskLogTitle.textContent = getTaskLabel(operation.operationType) + ' · 任务日志';
  const projectLabel = operation.projectId ? state.currentProject.name : '未关联项目';
  elements.taskLogMeta.textContent = projectLabel + ' · 操作 ID ' + operation.operationId;
  historyLog.clear();
  dialog.showModal();
  const refresh = () => loadTaskLog(operation);
  const copyId = async () => {
    const request = state.taskLogController;
    let message;
    try {
      await navigator.clipboard.writeText(operation.operationId);
      message = '已复制操作 ID';
    } catch (error) {
      message = '复制操作 ID 失败：' + error.message;
    }
    if (dialog.open && request === state.taskLogController) elements.taskLogStatus.textContent = message;
  };
  elements.reloadTaskLogBtn.addEventListener('click', refresh);
  elements.copyTaskIdBtn.addEventListener('click', copyId);
  dialog.addEventListener('close', () => {
    state.taskLogController?.abort();
    state.taskLogController = null;
    elements.reloadTaskLogBtn.removeEventListener('click', refresh);
    elements.copyTaskIdBtn.removeEventListener('click', copyId);
    historyLog.clear();
    elements.taskLogMeta.textContent = '';
    elements.taskLogStatus.textContent = '';
  }, { once: true });
  void refresh();
}

/** 只在产生日志的项目内查找源码，保留快速打开对同名文件和嵌套包的选择流程。 */
function openLogLocation(query, projectId) {
  if (!state.currentProject || projectId !== state.currentProject.id) {
    showNotification('请先打开这条日志对应的项目', NOTICE_TYPE_INFO);
    return;
  }
  if (state.currentTask || state.taskStarting) {
    showNotification(MESSAGE_TASK_IN_PROGRESS, NOTICE_TYPE_INFO);
    return;
  }
  if (elements.taskLogDialog.open) {
    elements.taskLogDialog.close();
    if (elements.projectHistoryDialog.classList.contains('open')) closeProjectHistoryDialog();
  }
  void quickOpen(query);
}

/**
 * 解析历史操作状态对应的中文文案与徽标样式类。
 *
 * @param {string} status 后端操作状态值
 * @returns {{label: string, className: string}} 展示元数据
 */
function getHistoryStatusMeta(status) {
  const key = String(status || '').toUpperCase();
  return HISTORY_STATUS_META_MAP[key] || { label: status || '未知', className: 'status-running' };
}

/**
 * 保存并渲染项目历史聚合视图。
 *
 * @param {object} history 后端历史聚合数据
 */
function renderProjectHistory(history) {
  state.currentProjectHistory = history || { operations: [], analyses: [], exportValidations: [] };
  renderActiveProjectHistoryTab();
}

/**
 * 根据当前选中的项目历史分段渲染对应内容，展示操作人与状态徽标。
 */
function renderActiveProjectHistoryTab() {
  const history = state.currentProjectHistory || { operations: [], analyses: [], exportValidations: [] };
  if (state.activeHistoryTab === HISTORY_TAB_ANALYSES) {
    const analyses = (history.analyses || []).map((item) => {
      const risks = item.report && Array.isArray(item.report.risks) ? item.report.risks.length : 0;
      const badgeClass = risks > 0 ? 'status-canceled' : 'status-success';
      const badgeText = risks > 0 ? `${risks} 项风险` : '无风险';
      return `
        <div class="history-item">
          <div class="history-item-head">
            <strong>${escapeHtml(item.createdAt)}</strong>
            <span class="history-status-badge ${badgeClass}">${escapeHtml(badgeText)}</span>
          </div>
          <span>包类型：${escapeHtml(item.report && item.report.packageType ? item.report.packageType : '-')} · 修改文件：${item.report && Array.isArray(item.report.modifiedFiles) ? item.report.modifiedFiles.length : 0}</span>
        </div>`;
    }).join('') || '<div class="empty">暂无结构分析记录</div>';
    elements.projectHistoryContent.innerHTML = `<section class="history-section"><h3>结构分析历史</h3>${analyses}</section>`;
    return;
  }

  if (state.activeHistoryTab === HISTORY_TAB_VALIDATIONS) {
    const validations = (history.exportValidations || []).map((item) => `
      <div class="history-item">
        <div class="history-item-head">
          <strong>${escapeHtml(item.createdAt)}</strong>
          <span class="history-status-badge ${item.valid ? 'status-success' : 'status-failed'}">${item.valid ? '校验通过' : '未通过'}</span>
        </div>
        <span>${escapeHtml(item.outputPath || '-')}</span>
        <span>检查 ${item.checks ? item.checks.length : 0} 项，错误 ${item.errors ? item.errors.length : 0} 项</span>
      </div>`).join('') || '<div class="empty">暂无导出校验记录</div>';
    elements.projectHistoryContent.innerHTML = `<section class="history-section"><h3>导出校验历史</h3>${validations}</section>`;
    return;
  }

  renderOperationTimeline(history.operations || []);
}

/** 时间线按秒倒序，同一秒内的进度顺序不确定，合并时优先保留明确的终态。 */
function renderOperationTimeline(operations) {
  const summaries = new Map();
  operations.forEach((item, index) => {
    if (!item.operationId) return;
    const previous = summaries.get(item.operationId);
    if (previous === undefined ||
        (operations[previous].status === HISTORY_STATUS_RUNNING && item.status !== HISTORY_STATUS_RUNNING)) {
      summaries.set(item.operationId, index);
    }
  });
  const rows = operations.map((item, index) => {
    const statusMeta = getHistoryStatusMeta(item.status);
    const operator = item.operator || DEFAULT_OPERATOR_NAME;
    return `
      <div class="history-item">
        <div class="history-item-head">
          <strong>${escapeHtml(formatProjectTime(item.createdAt))} · ${escapeHtml(getTaskLabel(item.operationType))}</strong>
          <span class="history-status-badge ${statusMeta.className}">${escapeHtml(statusMeta.label)}</span>
          <span class="history-operator-tag">@${escapeHtml(operator)}</span>
          ${item.operationId ? `<button class="mini-text-btn history-log-btn" type="button" data-log-index="${index}" aria-haspopup="dialog" aria-controls="taskLogDialog">查看日志</button>` : ''}
        </div>
        <span>操作 ID：${escapeHtml(item.operationId || '-')}</span>
        <span>${escapeHtml(item.details || '')}</span>
      </div>`;
  }).join('') || '<div class="empty">暂无操作记录</div>';
  elements.projectHistoryContent.innerHTML = `
    <section class="history-section">
      <div class="history-operation-tools">
        <strong>操作时间线</strong>
        <label><input type="checkbox" class="history-merge" checked> 合并同一任务</label>
        <label><input type="checkbox" class="history-failures"> 仅看失败</label>
        <span role="status"></span>
      </div>
      ${rows}
    </section>`;
  const tools = elements.projectHistoryContent.querySelector('.history-operation-tools');
  const items = elements.projectHistoryContent.querySelectorAll('.history-item');
  const merge = tools.querySelector('.history-merge');
  const failures = tools.querySelector('.history-failures');
  const status = tools.querySelector('[role="status"]');
  function filterOperations() {
    let count = 0;
    items.forEach((row, index) => {
      const item = operations[index];
      row.hidden = (merge.checked && item.operationId && summaries.get(item.operationId) !== index)
        || (failures.checked && item.status !== HISTORY_STATUS_FAILED);
      if (!row.hidden) count++;
    });
    status.textContent = count || !items.length ? '显示 ' + count + ' 条' : '当前记录中没有失败任务';
    elements.projectHistoryContent.scrollTop = 0;
  }
  tools.addEventListener('change', filterOperations);
  filterOperations();
}

/**
 * 选择当前项目的默认导出目录。
 */
async function pickExportDirectory() {
  const selectedPath = await window.jarPatch.pickDirectory(
    elements.defaultExportDirectoryInput.value.trim(),
    '选择默认导出目录'
  );
  if (selectedPath) {
    elements.defaultExportDirectoryInput.value = selectedPath;
  }
}

/**
 * 保存当前项目设置。
 */
async function saveProjectSettings() {
  if (!state.currentProject || !state.projectSettings) {
    return;
  }
  const maxEditableFileMb = Number(elements.maxEditableFileMbInput.value);
  const selectedNestedJars = elements.selectedNestedJarsInput.value
    .split(/\r?\n/)
    .map((value) => value.trim())
    .filter(Boolean);
  try {
    const settings = await api(`/api/projects/${state.currentProject.id}/settings`, {
      method: 'PUT',
      body: JSON.stringify({
        targetJavaVersion: state.projectSettings.targetJavaVersion,
        defaultExportDirectory: elements.defaultExportDirectoryInput.value.trim() || null,
        selectedNestedJars,
        maxEditableFileBytes: maxEditableFileMb * BYTES_PER_MEGABYTE,
        defaultEncoding: elements.projectDefaultEncodingSelect.value,
        uiPreferencesJson: elements.uiPreferencesInput.value.trim()
      })
    });
    state.projectSettings = settings;
    notify(MESSAGE_PROJECT_SETTINGS_SAVE_SUCCESS, NOTICE_TYPE_SUCCESS);
    closeProjectSettingsDialog();
  } catch (error) {
    notify(`${MESSAGE_PROJECT_SETTINGS_SAVE_FAILED}：${error.message}`, NOTICE_TYPE_ERROR);
  }
}

/**
 * 预览并确认清理当前项目工作区。
 */
async function cleanupCurrentWorkspace() {
  if (!window.jarPatchAuth.isAdmin()) {
    notify(MESSAGE_ADMIN_ONLY_ACTION, NOTICE_TYPE_INFO);
    return;
  }
  if (!state.currentProject || !(await confirmDiscardUnsavedChanges())) {
    return;
  }
  try {
    const preview = await api(`/api/projects/${state.currentProject.id}/workspace/cleanup-preview`);
    const confirmed = await window.jarPatchDialogs.confirm({
      title: '确认清理当前工作区',
      message: MESSAGE_WORKSPACE_CLEANUP_CONFIRM,
      tone: window.jarPatchDialogs.TONE_DANGER,
      details: [
        { label: '项目名称', value: preview.projectName },
        { label: '工作区路径', value: preview.workspacePath },
        { label: '文件数量', value: `${preview.fileCount} 个` },
        { label: '占用空间', value: formatBytes(preview.totalBytes) },
        { label: '最后使用', value: preview.lastUsedAt }
      ],
      actions: [
        { value: false, label: '取消', variant: window.jarPatchDialogs.VARIANT_SECONDARY },
        { value: true, label: '确认清理工作区', variant: window.jarPatchDialogs.VARIANT_DANGER }
      ]
    });
    if (!confirmed) {
      return;
    }
    await api(`/api/projects/${state.currentProject.id}/workspace?confirmationId=${encodeURIComponent(preview.confirmationId)}`, {
      method: 'DELETE'
    });
    await eraseEditorSession(state.currentProject);
    resetCurrentProject();
    await loadProjects();
    notify(MESSAGE_WORKSPACE_CLEANUP_SUCCESS, NOTICE_TYPE_SUCCESS);
  } catch (error) {
    notify(`${MESSAGE_WORKSPACE_CLEANUP_FAILED}：${error.message}`, NOTICE_TYPE_ERROR);
  }
}

/**
 * 打开错误排查向导。
 */
async function openErrorGuideDialog() {
  elements.errorGuideDialog.classList.add('open');
  elements.errorGuideDialog.setAttribute('aria-hidden', 'false');
  elements.errorGuideContent.innerHTML = `<div class="empty">${MESSAGE_ERROR_GUIDE_LOADING}</div>`;
  try {
    const items = await api('/api/system/error-guide');
    elements.errorGuideContent.innerHTML = items.map((item) => `
      <section class="error-guide-item">
        <h3>${escapeHtml(item.title)}</h3>
        <p><strong>现象：</strong>${escapeHtml(item.symptom)}</p>
        <p><strong>检查：</strong></p>
        <ul>${item.checks.map((value) => `<li>${escapeHtml(value)}</li>`).join('')}</ul>
        <p><strong>处理：</strong></p>
        <ul>${item.actions.map((value) => `<li>${escapeHtml(value)}</li>`).join('')}</ul>
      </section>
    `).join('');
  } catch (error) {
    elements.errorGuideContent.innerHTML = `<div class="empty">${escapeHtml(error.message)}</div>`;
    notify(`${MESSAGE_ERROR_GUIDE_LOAD_FAILED}：${error.message}`, NOTICE_TYPE_ERROR);
  }
}

/**
 * 关闭错误排查向导。
 */
function closeErrorGuideDialog() {
  elements.errorGuideDialog.classList.remove('open');
  elements.errorGuideDialog.setAttribute('aria-hidden', 'true');
}

/**
 * 请求后端生成脱敏诊断快照，并通过系统保存对话框导出 JSON。
 */
async function exportDiagnostics() {
  elements.diagnosticBtn.disabled = true;
  try {
    const snapshot = await api('/api/system/diagnostics');
    const content = `${JSON.stringify(snapshot, null, JSON_INDENT_SPACES)}\n`;
    const savedPath = await window.jarPatch.saveDiagnostic(DIAGNOSTIC_DEFAULT_FILE_NAME, content);
    if (savedPath) {
      notify(`${MESSAGE_DIAGNOSTIC_EXPORT_SUCCESS}：${savedPath}`, NOTICE_TYPE_SUCCESS);
    }
  } catch (error) {
    notify(`${MESSAGE_DIAGNOSTIC_EXPORT_FAILED}：${error.message}`, NOTICE_TYPE_ERROR);
  } finally {
    elements.diagnosticBtn.disabled = false;
  }
}

/**
 * 把字节数格式化为便于确认的容量文本。
 *
 * @param bytes 字节数
 * @return 容量文本
 */
function formatBytes(bytes) {
  return `${(bytes / BYTES_PER_MEGABYTE).toFixed(2)} MB`;
}

function readPinnedProjects(userId) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PINNED_PROJECTS + userId);
    const ids = raw === null ? [] : JSON.parse(raw);
    if (!Array.isArray(ids) || !ids.every(id => typeof id === 'string')) throw new Error('置顶记录格式无效');
    return new Set(ids);
  } catch (error) {
    notify('读取项目置顶设置失败：' + error.message, NOTICE_TYPE_ERROR);
    return new Set();
  }
}

function togglePinnedProject(project) {
  const user = window.jarPatchAuth.getCurrentUser();
  if (!user || elements.projectList.inert) return;
  const pinned = new Set(state.allProjects.filter(row => state.pinnedProjectIds.has(row.id)).map(row => row.id));
  if (pinned.has(project.id)) pinned.delete(project.id);
  else pinned.add(project.id);
  try {
    localStorage.setItem(STORAGE_KEY_PINNED_PROJECTS + user.id, JSON.stringify([...pinned]));
  } catch (error) {
    notify('保存项目置顶设置失败：' + error.message, NOTICE_TYPE_ERROR);
    return;
  }
  state.pinnedProjectIds = pinned;
  renderFilteredProjects();
  document.getElementById('project-pin-' + project.id)?.focus();
}

// 对完整历史生成同名提示，筛选到单条记录时仍保留来源。
function projectSourceLabels(projects) {
  const labels = new Map();
  const groups = new Map();
  for (const project of projects) {
    const name = String(project.name || '').toLowerCase();
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(project);
  }
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const byDirectory = new Map();
    for (const project of group) {
      const path = (project.originalPath || '').replaceAll('\\', '/');
      const slash = path.lastIndexOf('/');
      const directory = slash < 0 ? '' : path.slice(0, slash) || '/';
      if (!byDirectory.has(directory)) byDirectory.set(directory, []);
      byDirectory.get(directory).push(project);
    }
    const directories = [...byDirectory.keys()];
    for (const [directory, imports] of byDirectory) {
      const peers = directories.filter(other => other !== directory);
      const source = directory ? shortestPathSuffix(directory, peers) || directory : '来源未知';
      for (const project of imports) {
        let label = source;
        if (imports.length > 1) {
          const workspace = (project.workspacePath || '').replaceAll('\\', '/').split('/').filter(Boolean).pop();
          label += ' · ' + (workspace || project.id);
        }
        labels.set(project.id, label);
      }
    }
  }
  return labels;
}

/**
 * 从后端拉取历史项目列表并按当前筛选框实时渲染。
 */
async function loadProjects() {
  const request = ++state.projectListRequestId;
  const userId = window.jarPatchAuth.getCurrentUser()?.id;
  if (!userId) return;
  const isCurrent = () => request === state.projectListRequestId && userId === window.jarPatchAuth.getCurrentUser()?.id;
  try {
    const projects = await api('/api/projects');
    if (!isCurrent()) return;
    state.allProjects = Array.isArray(projects) ? projects : [];
    state.projectSourceLabels = projectSourceLabels(state.allProjects);
    renderFilteredProjects();
  } catch (error) {
    if (isCurrent()) appendLog(`读取项目历史失败：${error.message}`);
  }
}

/**
 * 按左侧项目筛选框关键词过滤并重绘历史项目列表。
 */
function renderFilteredProjects() {
  const normalize = value => String(value || '').toLowerCase().replaceAll('\\', '/');
  const keyword = normalize(elements.projectSearchInput.value.trim());
  const filtered = state.allProjects.filter(project => !keyword ||
    [project.name, project.packageType, project.workspacePath, project.originalPath].some(value => normalize(value).includes(keyword)));
  filtered.sort((left, right) => Number(state.pinnedProjectIds.has(right.id)) - Number(state.pinnedProjectIds.has(left.id)));
  renderProjects(filtered, Boolean(keyword));
}

/**
 * 渲染左侧历史项目列表，展示包类型徽标、更新时间与管理员专属删除操作。
 *
 * @param {Array<object>} projects 过滤后的项目历史列表
 * @param {boolean} isFiltering    当前是否处于关键词筛选态
 */
function renderProjects(projects, isFiltering = false) {
  elements.projectList.innerHTML = '';
  const totalCount = state.allProjects.length;
  elements.projectCountBadge.textContent = isFiltering
    ? `${projects.length}/${totalCount}`
    : String(totalCount);
  if (!projects.length) {
    const emptyText = isFiltering ? MESSAGE_PROJECT_FILTER_EMPTY : MESSAGE_PROJECT_HISTORY_EMPTY;
    elements.projectList.innerHTML = `<div class="empty">${emptyText}</div>`;
    return;
  }
  const canDelete = window.jarPatchAuth && window.jarPatchAuth.isAdmin();
  projects.forEach((project) => {
    const item = document.createElement('div');
    item.className = `project-item ${state.currentProject && state.currentProject.id === project.id ? 'active' : ''}`;

    const selectButton = document.createElement('button');
    selectButton.className = 'project-main';
    selectButton.type = 'button';
    selectButton.title = [project.name, project.originalPath, project.workspacePath].filter(Boolean).join('\n');
    const sourceLabel = state.projectSourceLabels.get(project.id);
    const badge = getPackageTypeBadge(project.packageType);
    const cleanedBadge = project.workspaceCleanedAt
      ? `<span class="pkg-badge pkg-cleaned">${MESSAGE_WORKSPACE_CLEANED_MARKER}</span>`
      : '';
    selectButton.innerHTML = `
      <strong>${escapeHtml(project.name)}</strong>
      ${sourceLabel ? `<span class="project-source">${escapeHtml(sourceLabel)}</span>` : ''}
      <div class="project-meta-row">
        <span class="pkg-badge ${badge.className}">${escapeHtml(badge.label)}</span>
        ${cleanedBadge}
        <span class="project-time">${escapeHtml(formatProjectTime(project.updatedAt))}</span>
      </div>`;
    selectButton.disabled = Boolean(project.workspaceCleanedAt);
    selectButton.addEventListener('click', () => selectProject(project));
    item.appendChild(selectButton);

    const pinned = state.pinnedProjectIds.has(project.id);
    const pinButton = document.createElement('button');
    pinButton.id = 'project-pin-' + project.id;
    pinButton.className = 'project-pin';
    pinButton.type = 'button';
    pinButton.title = pinned ? '取消置顶' : '置顶项目';
    pinButton.setAttribute('aria-label', '置顶项目 ' + project.name + (sourceLabel ? ' · ' + sourceLabel : ''));
    pinButton.setAttribute('aria-pressed', String(pinned));
    pinButton.innerHTML = PIN_ICON_SVG;
    pinButton.addEventListener('click', () => togglePinnedProject(project));
    item.appendChild(pinButton);

    if (canDelete) {
      const deleteButton = document.createElement('button');
      deleteButton.className = 'project-delete';
      deleteButton.type = 'button';
      deleteButton.title = MESSAGE_PROJECT_HISTORY_DELETE;
      deleteButton.setAttribute('aria-label', `${MESSAGE_PROJECT_HISTORY_DELETE}：${project.name}`);
      deleteButton.innerHTML = DELETE_ICON_SVG;
      deleteButton.addEventListener('click', () => deleteProjectHistory(project));
      item.appendChild(deleteButton);
    }

    elements.projectList.appendChild(item);
  });
}

async function selectProject(project) {
  if (project.workspaceCleanedAt || !(await confirmDiscardUnsavedChanges())) {
    return;
  }
  endEditorSession(true);
  elements.appShell.inert = true;
  window.jarPatch.stopBytecode();
  const projectSessionId = ++state.projectSessionId;
  state.fileOpenRequestId++;
  state.documentSessionId++;
  state.currentProject = project;
  state.projectSettings = null;
  state.currentFilePath = null;
  state.currentTree = null;
  releaseInactiveTabs();
  state.expandedPaths = new Set(['']);
  elements.editor.closeDocument();
  updateCurrentProjectBadge(project);
  elements.currentProjectName.textContent = project.name;
  elements.currentProjectName.title = project.name;
  elements.currentProjectMeta.textContent = project.workspacePath;
  elements.currentProjectMeta.title = project.workspacePath;
  restoreWorkspaceControls();
  setProjectSearchDisabled(false);
  resetProjectSearch();
  elements.saveBtn.disabled = true;
  elements.saveBtn.classList.remove('busy');
  elements.activeFileDirtyDot.hidden = true;
  closeUnicodePreview();
  elements.editor.disabled = true;
  renderEditorTabs();
  renderEditorBreadcrumb(null);
  elements.activeFileKind.textContent = MESSAGE_ACTIVE_FILE_TIP;
  elements.activeFileKind.dataset.kind = '';
  updateLanguageStatus(null);
  updateCursorStatus(null);
  updateEditorEmptyState();
  resetAnalysisPanel();
  try {
    await loadTree(project.id);
    if (state.projectSessionId !== projectSessionId) return;
    await loadProjects();
    if (state.projectSessionId !== projectSessionId) return;
    await elements.editor.stopLanguageServer();
    if (state.projectSessionId !== projectSessionId) return;
    await restoreEditorSession(project, projectSessionId);
  } finally {
    if (state.projectSessionId === projectSessionId) elements.appShell.inert = false;
  }
  if (state.projectSessionId === projectSessionId) {
    if (elements.followEditorFile.checked) void revealCurrentFile(false);
    await startLanguageIntelligence(project);
  }
}

/**
 * 管理员删除指定项目的历史记录，支持一步选择是否连同清理工作区目录。
 *
 * @param {object} project 待删除项目
 */
async function deleteProjectHistory(project) {
  if (!window.jarPatchAuth.isAdmin()) {
    notify(MESSAGE_ADMIN_ONLY_ACTION, NOTICE_TYPE_INFO);
    return;
  }
  if (state.currentProject && state.currentProject.id === project.id && !(await confirmDiscardUnsavedChanges())) {
    return;
  }
  const details = [
    { label: '项目名称', value: project.name },
    { label: '原包路径', value: project.originalPath || '-' },
    { label: '工作区路径', value: project.workspacePath || '-' }
  ];
  try {
    if (!project.workspaceCleanedAt) {
      const choice = await window.jarPatchDialogs.confirm({
        title: '删除项目历史记录',
        message: '请选择仅移除历史记录，或连同清理本地工作区目录。保留工作区目录后，可在「扫描孤立工作区」中查看。',
        tone: window.jarPatchDialogs.TONE_DANGER,
        cancelValue: DELETE_ACTION_CANCEL,
        details,
        actions: [
          { value: DELETE_ACTION_CANCEL, label: '取消', variant: window.jarPatchDialogs.VARIANT_SECONDARY },
          { value: DELETE_ACTION_HISTORY_ONLY, label: '仅删除历史', variant: window.jarPatchDialogs.VARIANT_SECONDARY },
          { value: DELETE_ACTION_WITH_WORKSPACE, label: '清理工作区并删除', variant: window.jarPatchDialogs.VARIANT_DANGER }
        ]
      });
      if (choice === DELETE_ACTION_CANCEL) {
        return;
      }
      if (choice === DELETE_ACTION_WITH_WORKSPACE) {
        const cleaned = await previewAndCleanProjectWorkspace(project);
        if (!cleaned) {
          return;
        }
      }
    } else {
      const confirmed = await window.jarPatchDialogs.confirm({
        title: '确认删除项目历史',
        details,
        message: `${MESSAGE_PROJECT_HISTORY_DELETE_CONFIRM_PREFIX}${project.name}${MESSAGE_PROJECT_HISTORY_DELETE_CONFIRM_SUFFIX}`,
        tone: window.jarPatchDialogs.TONE_DANGER,
        actions: [
          { value: false, label: '取消', variant: window.jarPatchDialogs.VARIANT_SECONDARY },
          { value: true, label: '确认删除历史', variant: window.jarPatchDialogs.VARIANT_DANGER }
        ]
      });
      if (!confirmed) {
        return;
      }
    }
    await api(`/api/projects/${project.id}`, { method: 'DELETE' });
    await eraseEditorSession(project);
    if (state.currentProject && state.currentProject.id === project.id) {
      resetCurrentProject();
    }
    await loadProjects();
    notify(`${MESSAGE_PROJECT_HISTORY_DELETE_SUCCESS}：${project.name}`, NOTICE_TYPE_SUCCESS);
  } catch (error) {
    notify(`${MESSAGE_PROJECT_HISTORY_DELETE_FAILED}：${error.message}`, NOTICE_TYPE_ERROR);
  }
}

function resetCurrentProject() {
  elements.appShell.inert = false;
  endEditorSession();
  window.jarPatch.stopBytecode();
  state.projectSessionId++;
  state.fileOpenRequestId++;
  state.documentSessionId++;
  state.currentProject = null;
  state.projectSettings = null;
  state.currentFilePath = null;
  state.currentTree = null;
  releaseInactiveTabs();
  state.expandedPaths = new Set(['']);
  updateCurrentProjectBadge(null);
  elements.currentProjectName.textContent = MESSAGE_PROJECT_NOT_OPENED;
  elements.currentProjectName.title = '';
  elements.currentProjectMeta.textContent = MESSAGE_PROJECT_OPEN_TIP;
  elements.currentProjectMeta.title = '';
  restoreWorkspaceControls();
  setProjectSearchDisabled(true);
  elements.saveBtn.disabled = true;
  elements.fileEncodingSelect.disabled = true;
  resetProjectSearch();
  elements.fileTree.classList.add('empty');
  elements.fileTree.textContent = MESSAGE_FILE_TREE_EMPTY;
  closeUnicodePreview();
  elements.editor.closeDocument();
  elements.editor.disabled = true;
  elements.activeFileDirtyDot.hidden = true;
  renderEditorTabs();
  renderEditorBreadcrumb(null);
  elements.activeFileKind.textContent = MESSAGE_ACTIVE_FILE_TIP;
  elements.activeFileKind.dataset.kind = '';
  elements.saveBtn.classList.remove('busy');
  updateLanguageStatus(null);
  updateCursorStatus(null);
  updateEditorEmptyState();
  elements.editor.stopLanguageServer().catch((error) => {
    handleLanguageStatus({ state: 'error', message: `${MESSAGE_LANGUAGE_SERVER_UNAVAILABLE}：${error.message}` });
  });
  handleLanguageStatus({ state: 'idle', message: MESSAGE_LANGUAGE_SERVER_NOT_CONFIGURED });
  resetAnalysisPanel();
}

async function loadTree(projectId) {
  const projectSessionId = state.projectSessionId;
  try {
    state.visibleTreeLabels.clear();
    elements.fileTree.classList.add('empty');
    elements.fileTree.textContent = MESSAGE_FILE_TREE_LOADING;
    const tree = await api(`/api/projects/${projectId}/tree`);
    if (state.projectSessionId !== projectSessionId || !state.currentProject || state.currentProject.id !== projectId) {
      return;
    }
    state.currentTree = tree;
    renderCurrentTree(false);
  } catch (error) {
    if (state.projectSessionId === projectSessionId) {
      elements.fileTree.innerHTML = `<div class="empty">文件树加载失败：${escapeHtml(error.message)}</div>`;
    }
  }
}

function renderCurrentTree(keepScroll) {
  if (!state.currentTree) {
    return;
  }
  const scrollTop = keepScroll ? elements.fileTree.scrollTop : 0;
  const scrollLeft = keepScroll ? elements.fileTree.scrollLeft : 0;
  const focused = elements.fileTree.contains(document.activeElement) ? document.activeElement.dataset.path : undefined;
  state.visibleTreeLabels.clear();
  const fragment = document.createDocumentFragment();
  fragment.appendChild(renderTreeNode(state.currentTree, focused));
  elements.fileTree.classList.remove('empty');
  elements.fileTree.innerHTML = '';
  elements.fileTree.appendChild(fragment);
  elements.fileTree.scrollTop = scrollTop;
  elements.fileTree.scrollLeft = scrollLeft;
  const target = elements.fileTree.querySelector('[data-restore-focus]') ||
    elements.fileTree.querySelector('.tree-label.active') || elements.fileTree.querySelector('.tree-label');
  if (target) {
    target.removeAttribute('data-restore-focus');
    target.tabIndex = 0;
    if (focused !== undefined) target.focus({ preventScroll: true });
  }
}

/** 切换已展示的文件时只移动高亮，不重建其他目录或中断键盘导航。 */
function syncTreeSelection() {
  const previous = elements.fileTree.querySelector('.tree-label.active');
  const active = state.visibleTreeLabels.get(state.currentFilePath);
  if (previous === active) return;
  previous?.classList.remove('active');
  previous?.removeAttribute('aria-current');
  if (!active) return;
  active.classList.add('active');
  active.setAttribute('aria-current', 'true');
  if (!elements.fileTree.contains(document.activeElement)) {
    const tabStop = elements.fileTree.querySelector('.tree-label[tabindex="0"]');
    if (tabStop) tabStop.tabIndex = -1;
    active.tabIndex = 0;
  }
}

/**
 * 根据文件树节点类型与扩展名返回对应的 SVG 图标与语义着色类。
 *
 * @param {object} node     文件树节点
 * @param {boolean} expanded 目录是否展开
 * @returns {{svg: string, className: string}} 图标配置
 */
function getTreeNodeIcon(node, expanded) {
  if (node.kind === 'DIRECTORY') {
    return {
      svg: expanded ? TREE_ICON_SVG_MAP.dirOpen : TREE_ICON_SVG_MAP.dirClosed,
      className: 'tree-icon-dir'
    };
  }
  if (node.kind === 'SIGNATURE') {
    return { svg: TREE_ICON_SVG_MAP.signature, className: 'tree-icon-signature' };
  }
  if (node.kind === 'BINARY') {
    const lowerName = String(node.name || '').toLowerCase();
    if (lowerName.endsWith('.jar') || lowerName.endsWith('.war')) {
      return { svg: TREE_ICON_SVG_MAP.archive, className: 'tree-icon-archive' };
    }
    return { svg: TREE_ICON_SVG_MAP.binary, className: 'tree-icon-binary' };
  }
  const lowerName = String(node.name || '').toLowerCase();
  if (lowerName.endsWith('.java')) {
    return { svg: TREE_ICON_SVG_MAP.java, className: 'tree-icon-java' };
  }
  if (lowerName.endsWith('.yml') || lowerName.endsWith('.yaml') || lowerName.endsWith('.properties') || lowerName.endsWith('.conf')) {
    return { svg: TREE_ICON_SVG_MAP.config, className: 'tree-icon-config' };
  }
  if (lowerName.endsWith('.xml') || lowerName.endsWith('.json') || lowerName.endsWith('.html')) {
    return { svg: TREE_ICON_SVG_MAP.markup, className: 'tree-icon-markup' };
  }
  return { svg: TREE_ICON_SVG_MAP.file, className: 'tree-icon-file' };
}

/**
 * 初始化文件树“合并单子目录包路径（Compact Folders）”偏好状态。
 */
function initializeCompactFolders() {
  const saved = localStorage.getItem(STORAGE_KEY_COMPACT_FOLDERS);
  state.compactFolders = saved !== '0';
  syncCompactFoldersButton();
}

/**
 * 同步包路径合并切换按钮的激活态与无障碍属性。
 */
function syncCompactFoldersButton() {
  elements.compactFoldersBtn.classList.toggle('active', state.compactFolders);
  elements.compactFoldersBtn.setAttribute('aria-pressed', String(state.compactFolders));
}

/**
 * 切换文件树“合并单子目录包路径”显示模式并立即重绘。
 */
function toggleCompactFolders() {
  state.compactFolders = !state.compactFolders;
  localStorage.setItem(STORAGE_KEY_COMPACT_FOLDERS, state.compactFolders ? '1' : '0');
  syncCompactFoldersButton();
  renderCurrentTree(true);
}

/**
 * 在开启 Compact Folders 时，沿已加载的单子目录链折叠生成显示标签与末尾节点。
 *
 * @param {object} node 起始目录节点
 * @returns {{tail: object, chain: Array<object>, displayName: string}} 合并结果
 */
function resolveCompactChain(node) {
  const chain = [node];
  if (!state.compactFolders || node.kind !== 'DIRECTORY' || !node.path || !node.childrenLoaded) {
    return { tail: node, chain, displayName: node.name };
  }
  let current = node;
  while (current.childrenLoaded
      && Array.isArray(current.children)
      && current.children.length === 1
      && current.children[0].kind === 'DIRECTORY') {
    current = current.children[0];
    chain.push(current);
  }
  const javaPackageContext = node.path.startsWith('sources/') || node.path.includes('/classes/');
  const separator = javaPackageContext ? '.' : '/';
  return {
    tail: current,
    chain,
    displayName: chain.map((item) => item.name).join(separator)
  };
}

function renderTreeNode(node, focused) {
  const { tail, chain, displayName } = resolveCompactChain(node);
  const wrapper = document.createElement('div');
  const hasChildren = Boolean(tail.hasChildren);
  const expanded = state.expandedPaths.has(tail.path);
  const isActive = Boolean(state.currentFilePath && tail.path === state.currentFilePath);
  wrapper.className = `tree-node ${hasChildren && !expanded ? 'collapsed' : ''}`;

  const label = document.createElement('button');
  label.type = 'button';
  label.tabIndex = -1;
  label.dataset.path = tail.path;
  state.visibleTreeLabels.set(tail.path, label);
  if (focused !== undefined && chain.some(item => item.path === focused)) label.dataset.restoreFocus = '';
  if (isActive) label.setAttribute('aria-current', 'true');
  const canOpen = hasChildren || tail.editable || tail.kind === 'DIRECTORY' || tail.kind === NESTED_XML_KIND;
  label.className = `tree-label ${canOpen ? '' : 'disabled'} ${isActive ? 'active' : ''}`.trim();
  label.title = tail.path || tail.name;
  if (hasChildren) label.setAttribute('aria-expanded', String(expanded));
  const toggle = hasChildren ? (expanded ? '▾' : '▸') : '';
  const icon = getTreeNodeIcon(tail, expanded);
  label.innerHTML = `<span class="tree-toggle">${toggle}</span><span class="tree-icon ${icon.className}" aria-hidden="true">${icon.svg}</span><span>${escapeHtml(displayName)}</span>`;
  label.addEventListener('click', () => handleTreeClick(tail, chain));
  label.addEventListener('contextmenu', event => openTreeActions(event, tail));
  label.addEventListener('keydown', event => {
    if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) openTreeActions(event, tail);
  });
  if (tail.kind === 'BINARY' && isExtractedJarPath(tail.path)) {
    const row = document.createElement('div');
    row.className = 'tree-archive-row';
    const replace = document.createElement('button');
    replace.type = 'button';
    replace.className = 'tree-archive-action';
    replace.textContent = '替换';
    replace.title = LABEL_REPLACE_NESTED_ARCHIVE;
    replace.setAttribute('aria-label', `${LABEL_REPLACE_NESTED_ARCHIVE} ${tail.name}`);
    replace.addEventListener('click', () => void replaceNestedArchive(tail.path));
    row.append(label, replace);
    wrapper.appendChild(row);
  } else {
    wrapper.appendChild(label);
  }

  if (tail.childrenLoaded && tail.children && tail.children.length && expanded) {
    const children = document.createElement('div');
    children.className = 'tree-children';
    tail.children.forEach((child) => children.appendChild(renderTreeNode(child, focused)));
    wrapper.appendChild(children);
  }
  return wrapper;
}

/** 目录用自身作为范围，普通文件用父目录，子包以内部 XML 的虚拟目录为范围。 */
function treeFolder(node) {
  if (node.kind === 'DIRECTORY') return node.path + '/';
  if (isExtractedJarPath(node.path)) return nestedXmlFolder(node.path);
  return node.path.slice(0, node.path.lastIndexOf('/') + 1);
}

function nestedXmlFolder(treePath) {
  const archive = treePath.slice('extracted/'.length).replace(/%/g, '%25').replace(/!/g, '%21');
  return NESTED_XML_PATH_PREFIX + archive + NESTED_XML_SEPARATOR;
}

function openTreeActions(event, node) {
  event.preventDefault();
  if (!node.path || state.taskStarting || state.currentTask || workspaceOverlayOpen()) return;
  const label = event.currentTarget;
  const menu = elements.treeActions;
  const session = state.projectSessionId;
  const rect = label.getBoundingClientRect();
  label.focus({ preventScroll: true });
  document.getElementById('treeActionName').textContent = node.name;
  const search = menu.querySelector('[data-tree-action="search"]');
  const archive = node.kind === 'BINARY' && isExtractedJarPath(node.path);
  search.hidden = node.path.startsWith(NESTED_XML_PATH_PREFIX) || archive ||
    (node.kind !== 'DIRECTORY' && !node.editable);
  menu.querySelector('[data-tree-action="browse"]').textContent =
    archive ? '快速打开子包 XML' : '在此目录快速打开';
  menu.showModal();
  const x = event.clientX || Math.max(rect.left, elements.fileTree.getBoundingClientRect().left);
  const y = event.clientY || rect.bottom;
  menu.style.left = Math.max(0, Math.min(x, window.innerWidth - menu.offsetWidth)) + 'px';
  menu.style.top = Math.max(0, Math.min(y, window.innerHeight - menu.offsetHeight)) + 'px';
  const choose = click => {
    const action = click.target.closest('[data-tree-action]')?.dataset.treeAction;
    if (!action && click.target !== menu) return;
    menu.close();
    if (session !== state.projectSessionId) return;
    if (action === 'browse') void quickOpen('', treeFolder(node));
    if (action === 'name') void copyWorkspacePath(node.path.split('/').pop(), '已复制名称');
    if (action === 'path') void copyWorkspacePath(node.path);
    if (action === 'search') {
      elements.searchPath.value = node.kind === 'DIRECTORY' ? node.path + '/' : node.path;
      resetProjectSearch(false);
      setSearchOptionsOpen(true);
      elements.searchInput.focus();
      elements.searchInput.select();
    }
  };
  menu.addEventListener('click', choose);
  menu.addEventListener('close', () => menu.removeEventListener('click', choose), { once: true });
}

/** 折叠目录不渲染子项，因此可直接沿可见节点移动，避免每按一次方向键就扫描整棵树。 */
function adjacentTreeLabel(wrapper, backward) {
  if (backward) {
    let node = wrapper.previousElementSibling;
    if (!node) return wrapper.parentElement.closest('.tree-node')?.querySelector('.tree-label');
    while (node.lastElementChild.classList.contains('tree-children')) {
      node = node.lastElementChild.lastElementChild;
    }
    return node.querySelector('.tree-label');
  }
  const child = wrapper.querySelector(':scope > .tree-children .tree-label');
  if (child) return child;
  let node = wrapper;
  while (node && !node.nextElementSibling) node = node.parentElement.closest('.tree-node');
  return node?.nextElementSibling?.querySelector('.tree-label');
}

/** 按显示顺序导航，合并目录和带替换按钮的子包各占一个位置。 */
function navigateFileTree(event) {
  const label = event.target.closest('.tree-label');
  if (!label || event.isComposing || event.shiftKey || event.altKey || workspaceOverlayOpen()) return;
  if (event.ctrlKey || event.metaKey) {
    if (event.code === 'KeyC' && label.dataset.path) {
      event.preventDefault();
      void copyWorkspacePath(label.dataset.path);
    }
    return;
  }
  const wrapper = label.closest('.tree-node');
  const expanded = label.getAttribute('aria-expanded');
  let next;
  switch (event.key) {
    case 'ArrowDown':
    case 'ArrowUp': next = adjacentTreeLabel(wrapper, event.key === 'ArrowUp'); break;
    case 'Home': next = elements.fileTree.querySelector('.tree-label'); break;
    case 'End': next = [...elements.fileTree.querySelectorAll('.tree-label')].at(-1); break;
    case 'ArrowRight':
      if (expanded === 'false') label.click();
      else next = wrapper.querySelector(':scope > .tree-children .tree-label');
      break;
    case 'ArrowLeft':
      if (expanded === 'true') label.click();
      else next = wrapper.parentElement.closest('.tree-node')?.querySelector('.tree-label');
      break;
    default: return;
  }
  event.preventDefault();
  if (next) {
    next.focus({ preventScroll: true });
    next.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
}

async function handleTreeClick(node, chain = [node]) {
  if (state.taskStarting || state.currentTask || workspaceOverlayOpen()) return;
  const projectSessionId = state.projectSessionId;
  const tree = state.currentTree;
  const revision = state.treeRevision;
  const currentTree = () => state.projectSessionId === projectSessionId && tree === state.currentTree &&
    revision === state.treeRevision && !state.taskStarting && !state.currentTask;
  if (node.hasChildren) {
    if (state.expandedPaths.has(node.path)) {
      state.treeRevision++;
      state.expandedPaths.delete(node.path);
    } else {
      try {
        let current = node;
        if (!current.childrenLoaded) {
          await loadTreeChildren(current);
          if (!currentTree()) return;
        }
        if (node.kind === 'BINARY' && !node.hasChildren) {
          notify(MESSAGE_NESTED_JAR_NO_XML, NOTICE_TYPE_INFO);
          renderCurrentTree(true);
          return;
        }
        const paths = chain.map(item => item.path);
        // 开启 Compact Folders 时自动预载单子目录链（如 com/example/service），一次点击直达包内容。
        if (state.compactFolders && current.path) {
          let depth = 0;
          while (depth < COMPACT_FOLDER_MAX_DEPTH
              && current.childrenLoaded
              && Array.isArray(current.children)
              && current.children.length === 1
              && current.children[0].kind === 'DIRECTORY') {
            current = current.children[0];
            if (!current.childrenLoaded) {
              await loadTreeChildren(current);
              if (!currentTree()) return;
            }
            paths.push(current.path);
            depth++;
          }
        }
        paths.forEach(path => state.expandedPaths.add(path));
      } catch (error) {
        if (currentTree()) notify(`文件树加载失败：${error.message}`, NOTICE_TYPE_ERROR);
        return;
      }
    }
    renderCurrentTree(true);
    return;
  }
  if (node.editable || node.kind === NESTED_XML_KIND) {
    if (await jumpToLocation(node) && !workspaceOverlayOpen()) {
      (state.unicodePreviewOpen ? state.unicodePreviewView : elements.editor).focus();
    }
    return;
  }
  if (node.kind === 'SIGNATURE') {
    notify(MESSAGE_FILE_SIGNATURE_READONLY, NOTICE_TYPE_INFO);
    return;
  }
  if (node.kind === 'BINARY') {
    notify(MESSAGE_FILE_BINARY_READONLY, NOTICE_TYPE_INFO);
    return;
  }
  notify(MESSAGE_FILE_OPEN_FAILED, NOTICE_TYPE_INFO);
}

/**
 * 从后端懒加载一个目录的直接子节点。
 *
 * @param node 待展开目录节点
 */
async function loadTreeChildren(node) {
  if (!state.currentProject || node.childrenLoaded) {
    return;
  }
  if (node.loadingChildren) return node.loadingChildren;
  const projectSessionId = state.projectSessionId;
  node.loadingChildren = api(`/api/projects/${state.currentProject.id}/tree/children?path=${encodeURIComponent(node.path)}`)
    .then(children => {
      if (state.projectSessionId !== projectSessionId) return;
      node.children = children;
      node.childrenLoaded = true;
      node.hasChildren = children.length > 0;
    }).finally(() => { delete node.loadingChildren; });
  return node.loadingChildren;
}

async function openFile(node, encoding = null, initialViewState = null) {
  if (!state.currentProject) {
    return;
  }
  if (state.taskStarting || state.currentTask) return false;
  const requestId = ++state.fileOpenRequestId;
  if (node.path === state.currentFilePath && !encoding) {
    return true;
  }
  const project = state.currentProject;
  const projectSessionId = state.projectSessionId;
  const isCurrentRequest = () => state.projectSessionId === projectSessionId
    && state.fileOpenRequestId === requestId
    && (!node.searchSelection || (node.searchSelection === state.selectedSearchResult
      && !elements.searchInput.disabled && !workspaceOverlayOpen()));
  try {
    let tab = state.openTabs.find(item => item.path === node.path);
    const openingNewTab = !tab;
    let contentView;
    const reloadVersion = encoding && tab ? tab.model.getVersionId() : null;
    if (!tab || encoding) {
      if (state.currentSavePromise && !(await state.currentSavePromise)) return false;
      if (!isCurrentRequest()) return false;
      const encodingQuery = encoding ? `&encoding=${encodeURIComponent(encoding)}` : '';
      contentView = await api(`/api/projects/${project.id}/files/content?path=${encodeURIComponent(node.path)}${encodingQuery}`);
      if (!isCurrentRequest()) return false;
      if (reloadVersion !== null && tab.model.getVersionId() !== reloadVersion) {
        notify('重新读取期间文件已有新输入，已保留草稿', NOTICE_TYPE_INFO);
        return false;
      }
    }
    const previous = activeTab();
    if (previous && previous.path !== node.path) recordRecentLocation(currentLocation());
    if (previous) previous.viewState = elements.editor.saveViewState();
    closeUnicodePreview();
    state.documentSessionId++;
    const normalizedWorkspacePath = project.workspacePath.replace(/[\\/]$/, '');
    elements.editor.openDocument({
      content: contentView?.content,
      model: contentView ? null : tab.model,
      viewState: tab?.viewState ?? initialViewState,
      path: node.path,
      absolutePath: `${normalizedWorkspacePath}/${node.path}`,
      language: window.jarPatchEditor.detectLanguage(node.path)
    });
    if (!tab) {
      const kind = node.path.startsWith(NESTED_XML_PATH_PREFIX) ? NESTED_XML_KIND : node.kind;
      tab = { path: node.path, kind, pinned: node.pinned === true };
      const restoring = state.closedTabs.includes(node) && Number.isInteger(node.index) && node.index >= 0;
      if (restoring) state.openTabs.splice(Math.min(node.index, state.openTabs.length), 0, tab);
      else state.openTabs.push(tab);
      if (tab.pinned || restoring) groupPinnedTabs();
      state.closedTabs = state.closedTabs.filter(entry => entry.path !== tab.path);
    }
    if (contentView) {
      Object.assign(tab, { model: elements.editor.model,
        savedVersion: elements.editor.alternativeVersionId, hash: contentView.contentHash,
        encoding: contentView.encoding, readOnly: Boolean(contentView.readOnly) });
    }
    state.currentFilePath = tab.path;
    tab.lastVisit = ++state.tabVisitSequence;
    elements.fileEncodingSelect.value = tab.encoding;
    elements.fileEncodingSelect.disabled = isJavaSourceFile(tab.path);
    elements.editor.setReadOnly(tab.readOnly);
    trackRecentLocations();
    renderBookmarks();
    elements.saveBtn.disabled = tab.readOnly;
    const excess = state.openTabs.length - MAX_OPEN_EDITOR_TABS;
    if (openingNewTab && excess > 0 && !editorSession?.loading) {
      const oldest = otherSavedTabs().sort((a, b) => a.lastVisit - b.lastVisit);
      releaseSavedTabs(oldest.slice(0, excess));
    }
    renderEditorBreadcrumb(node.path);
    const kindLabel = tab.kind === NESTED_XML_KIND
      ? (tab.readOnly ? LABEL_NESTED_XML_READONLY : LABEL_NESTED_XML) : tab.kind;
    elements.activeFileKind.textContent = kindLabel;
    elements.activeFileKind.dataset.kind = kindLabel;
    updateLanguageStatus(node.path);
    updateCursorStatus(elements.editor.getCursorPosition());
    updateEditorEmptyState();
    applyCompileMarkers(tab);
    void loadFileBaseline(tab);
    updateDirtyIndicator();
    updateEditorActionButtons();
    elements.editorTabs.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    syncTreeSelection();
    if (elements.followEditorFile.checked) void revealCurrentFile(false);
    return true;
  } catch (error) {
    if (isCurrentRequest()) {
      notify(`${MESSAGE_FILE_OPEN_FAILED}：${error.message}`, NOTICE_TYPE_ERROR);
    }
  }
}

function setProjectSearchDisabled(disabled) {
  elements.searchInput.disabled = disabled;
  elements.searchFilterBtn.disabled = disabled;
  elements.searchOptions.disabled = disabled;
  elements.searchBtn.disabled = disabled;
  updateSearchHistoryButtons();
}

function updateSearchHistoryButtons() {
  elements.searchHistoryBtn.disabled = elements.clearSearchHistoryBtn.disabled =
    elements.searchInput.disabled || !searchHistory.length;
}

function rememberProjectSearch(params) {
  const key = params.toString();
  const existing = searchHistory.findIndex(item => item.key === key);
  if (existing >= 0) searchHistory.splice(existing, 1);
  const mode = [...elements.searchMode.options].find(option => option.value === params.get('mode'));
  const label = [params.get('keyword'), mode.textContent, params.get('caseSensitive') === 'true' ? '区分大小写' : '忽略大小写',
    params.get('pathContains')].filter(Boolean).join(' · ');
  searchHistory.unshift({ key, label, params });
  if (searchHistory.length > SEARCH_HISTORY_LIMIT) searchHistory.pop();
  updateSearchHistoryButtons();
}

function showProjectSearchHistory() {
  if (elements.searchHistoryBtn.disabled || workspaceOverlayOpen()) return;
  const session = state.projectSessionId;
  return showLocationPicker(SEARCH_HISTORY_TITLE, () => ({
    files: searchHistory.map(({ label, params }) => ({ label, path: params.get('keyword'), searchText: label, params })),
    hint: '回车恢复关键词、范围、大小写和路径，并重新搜索'
  }), ({ params }) => {
    if (session !== state.projectSessionId || elements.searchInput.disabled) return;
    setEditorFocusMode(false);
    resetProjectSearch(false);
    elements.searchInput.value = params.get('keyword');
    elements.searchMode.value = params.get('mode');
    elements.searchPath.value = params.get('pathContains');
    elements.searchCaseSensitive.checked = params.get('caseSensitive') === 'true';
    updateSearchOptions();
    elements.searchInput.focus();
    return searchProject();
  });
}

function cancelProjectSearch() {
  if (!state.searchController) return;
  resetProjectSearch(false);
  showSearchMessage('已取消本次请求，按 Enter 重新搜索。');
  elements.searchInput.focus();
}

function setSearchOptionsOpen(open) {
  elements.searchOptions.hidden = !open;
  elements.searchFilterBtn.setAttribute('aria-expanded', String(open));
}

function resetSearchFilters() {
  elements.searchMode.value = SEARCH_MODE_ALL;
  elements.searchCaseSensitive.checked = true;
  elements.searchPath.value = '';
}

function updateSearchOptions() {
  const path = elements.searchPath.value.trim();
  const active = elements.searchMode.value !== SEARCH_MODE_ALL || !elements.searchCaseSensitive.checked || Boolean(path);
  elements.resetSearchFiltersBtn.disabled = !active;
  elements.searchFilterBtn.classList.toggle('active', active);
  elements.searchFilterBtn.title = active ? [
    elements.searchMode.selectedOptions[0].textContent,
    elements.searchCaseSensitive.checked ? '区分大小写' : '忽略大小写',
    path && '路径包含 ' + path
  ].filter(Boolean).join(' · ') : SEARCH_OPTIONS_LABEL;
  elements.searchFilterBtn.setAttribute('aria-label', elements.searchFilterBtn.title);
}

async function searchProject() {
  if (!state.currentProject || elements.searchInput.disabled) return;
  const keyword = elements.searchInput.value.trim();
  if (!keyword) {
    elements.searchInput.focus();
    notify(MESSAGE_SEARCH_KEYWORD_EMPTY, NOTICE_TYPE_INFO);
    return;
  }
  if (state.lastSearchKeyword === keyword && elements.searchResults.getAttribute('aria-busy') === 'true') return;
  const request = ++state.searchRequestId;
  const controller = new AbortController();
  state.searchController = controller;
  state.selectedSearchResult = null;
  state.lastSearchKeyword = keyword;
  elements.searchResults.setAttribute('aria-busy', 'true');
  const pending = showSearchMessage('正在搜索“' + keyword + '”…');
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.className = 'mini-text-btn';
  cancel.textContent = '取消';
  cancel.addEventListener('click', cancelProjectSearch);
  pending.appendChild(cancel);
  try {
    const params = new URLSearchParams({
      keyword,
      mode: elements.searchMode.value,
      pathContains: elements.searchPath.value.trim(),
      caseSensitive: String(elements.searchCaseSensitive.checked)
    });
    const results = await api(`/api/projects/${state.currentProject.id}/search?${params}`, { signal: controller.signal });
    if (request !== state.searchRequestId) return;
    renderSearchResults(results);
    rememberProjectSearch(params);
    notify(`${MESSAGE_SEARCH_SUCCESS}：${keyword}，返回 ${results.length} 条结果`, NOTICE_TYPE_SUCCESS);
  } catch (error) {
    if (request !== state.searchRequestId) return;
    showSearchMessage('搜索失败，可按 Enter 重试。');
    notify(`${MESSAGE_SEARCH_FAILED}：${error.message}`, NOTICE_TYPE_ERROR);
  } finally {
    if (request === state.searchRequestId) {
      state.searchController = null;
      elements.searchResults.removeAttribute('aria-busy');
    }
  }
}

/**
 * 对搜索结果预览文本进行 HTML 转义并安全高亮命中关键词。
 *
 * @param {string} preview 原始预览片段
 * @param {RegExp} pattern 按搜索选项生成的字面量匹配模式
 * @returns {string} 高亮后的安全 HTML
 */
function highlightSearchPreview(preview, pattern) {
  const source = String(preview || '');
  let cursor = 0;
  let output = '';
  for (const match of source.matchAll(pattern)) {
    output += escapeHtml(source.slice(cursor, match.index));
    output += `<mark class="search-hit">${escapeHtml(match[0])}</mark>`;
    cursor = match.index + match[0].length;
  }
  return output + escapeHtml(source.slice(cursor));
}

function showSearchMessage(message) {
  refreshOpenSearchFiles = null;
  const header = document.createElement('div');
  header.className = 'search-results-header';
  const status = document.createElement('span');
  status.setAttribute('role', 'status');
  status.textContent = message;
  header.appendChild(status);
  elements.searchResults.replaceChildren(header);
  updateSearchClearButton();
  return header;
}

function addSearchGroupToggle(header) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'tool-btn search-group-toggle';
  button.textContent = SEARCH_COLLAPSE_ALL;
  button.addEventListener('click', () => {
    const expand = !elements.searchResults.querySelector('details[open]');
    for (const group of elements.searchResults.querySelectorAll('details')) group.open = expand;
    button.textContent = expand ? SEARCH_COLLAPSE_ALL : SEARCH_EXPAND_ALL;
  });
  header.appendChild(button);
}

function stepSearchResult(backward) {
  if (elements.searchInput.disabled || workspaceOverlayOpen()) return;
  const hits = [...elements.searchResults.querySelectorAll('.search-result')];
  if (!hits.length) return;
  const current = hits.findIndex(hit => hit.hasAttribute('aria-current'));
  const start = current < 0 && backward ? 0 : current;
  hits[(start + (backward ? -1 : 1) + hits.length) % hits.length].click();
}

function addSearchNavigation(header) {
  for (const backward of [true, false]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'mini-icon-btn';
    button.title = backward ? '上一条搜索结果（Shift+F4）' : '下一条搜索结果（F4）';
    button.setAttribute('aria-label', button.title);
    button.setAttribute('aria-keyshortcuts', backward ? 'Shift+F4' : 'F4');
    button.textContent = backward ? '↑' : '↓';
    button.addEventListener('click', () => stepSearchResult(backward));
    header.appendChild(button);
  }
}

function renderSearchResults(results) {
  if (!results.length) {
    showSearchMessage('没有匹配项，请检查关键词或调整搜索选项。');
    return;
  }
  const header = showSearchMessage('');
  const status = header.querySelector('[role="status"]');
  addSearchNavigation(header);
  addSearchGroupToggle(header);
  const toggle = header.querySelector('.search-group-toggle');
  if (results.length >= PROJECT_SEARCH_LIMIT) {
    const note = document.createElement('span');
    note.className = 'search-limit-note';
    note.textContent = '已达显示上限，可在搜索选项中限定路径后重搜。';
    header.appendChild(note);
  }
  const list = document.createElement('div');
  list.className = 'search-results-list';
  const filters = document.getElementById('searchRefineTemplate').content.firstElementChild.cloneNode(true);
  const query = filters.querySelector('input[type="search"]');
  const type = filters.querySelector('[data-type]');
  const order = filters.querySelector('[data-sort]');
  const opened = filters.querySelector('input[type="checkbox"]');
  const restore = filters.querySelector('[data-restore]');
  const copy = filters.querySelector('[data-copy]');
  const excluded = new Set();
  const collapsed = new Set();
  let visible = [];
  let openPaths = new Set();
  elements.searchResults.append(filters, list);

  // 仅整理本次请求返回的命中，不读取草稿或为筛选重新请求项目。
  function refresh() {
    for (const group of list.children) {
      if (group.open) collapsed.delete(group.dataset.path);
      else collapsed.add(group.dataset.path);
    }
    const terms = query.value.trim().toLowerCase().split(/\s+/);
    const groups = new Map();
    for (const result of results) {
      if (excluded.has(result.path) || (opened.checked && !openPaths.has(result.path))) continue;
      if (type.value !== 'all' && (result.fileNameMatch ? 'name' : 'text') !== type.value) continue;
      const text = (result.path + ' ' + (result.preview || '')).toLowerCase();
      if (!terms.every(term => text.includes(term))) continue;
      if (!groups.has(result.path)) groups.set(result.path, []);
      groups.get(result.path).push(result);
    }
    const rows = [...groups];
    if (order.value === 'path') rows.sort(([a], [b]) => a.localeCompare(b));
    if (order.value === 'count') rows.sort((a, b) => b[1].length - a[1].length);
    visible = rows.flatMap(([, hits]) => hits);
    if (!visible.includes(state.selectedSearchResult)) state.selectedSearchResult = null;
    const summary = groups.size + ' 个文件 · ' + visible.length + ' 条' +
      (visible.length === results.length ? '' : '（共返回 ' + results.length + ' 条）');
    const current = visible.indexOf(state.selectedSearchResult);
    status.textContent = current < 0 ? summary : summary + ' · 第 ' + (current + 1) + ' 条';
    copy.disabled = !visible.length;
    restore.disabled = !excluded.size;
    restore.textContent = excluded.size ? '恢复排除 (' + excluded.size + ')' : '恢复排除';
    toggle.hidden = groups.size < 2;
    for (const button of header.querySelectorAll('.mini-icon-btn')) button.disabled = !visible.length;
    const fragment = document.createDocumentFragment();
    renderSearchGroups(fragment, rows, collapsed, status, summary, path => {
      excluded.add(path);
      refresh();
      query.focus();
    });
    list.replaceChildren(fragment);
    toggle.textContent = list.querySelector('details[open]') ? SEARCH_COLLAPSE_ALL : SEARCH_EXPAND_ALL;
  }

  refreshOpenSearchFiles = () => {
    if (!opened.checked) return;
    const paths = new Set(state.openTabs.map(tab => tab.path));
    if (paths.size === openPaths.size && [...paths].every(path => openPaths.has(path))) return;
    openPaths = paths;
    refresh();
  };
  filters.addEventListener('input', () => {
    if (opened.checked) openPaths = new Set(state.openTabs.map(tab => tab.path));
    refresh();
  });
  restore.addEventListener('click', () => {
    excluded.clear();
    refresh();
    query.focus();
  });
  copy.addEventListener('click', async () => {
    const locations = visible.map(hit => hit.fileNameMatch ? hit.path : [hit.path, hit.lineNumber, hit.columnNumber].join(':'));
    if (!locations.length) return;
    try {
      await navigator.clipboard.writeText(locations.join('\n'));
      notify('已复制 ' + locations.length + ' 条结果位置', NOTICE_TYPE_SUCCESS);
    } catch (error) {
      notify('复制位置失败：' + error.message, NOTICE_TYPE_ERROR);
    }
  });
  refresh();
}

function renderSearchGroups(list, rows, collapsed, status, summaryText, exclude) {
  const literal = state.lastSearchKeyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(literal, elements.searchCaseSensitive.checked ? 'gu' : 'giu');
  let position = 0;
  for (const [path, hits] of rows) {
    const group = document.createElement('details');
    group.className = 'search-file';
    group.dataset.path = path;
    group.open = !collapsed.has(path);
    const summary = document.createElement('summary');
    summary.textContent = `${path}（${hits.length}）`;
    const hide = document.createElement('button');
    hide.type = 'button';
    hide.className = 'mini-text-btn exclude-search-file';
    hide.textContent = '排除';
    hide.title = '从本次结果中隐藏 ' + path;
    hide.setAttribute('aria-label', hide.title);
    hide.addEventListener('click', event => {
      event.preventDefault();
      exclude(path);
    });
    summary.prepend(hide);
    group.appendChild(summary);

    for (const result of hits) {
      const number = ++position;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'search-result';
      const label = result.fileNameMatch ? '文件名' : Number(result.lineNumber);
      const location = result.fileNameMatch ? '文件名' : `第 ${result.lineNumber} 行，第 ${result.columnNumber} 列`;
      button.title = `${path} · ${location}\n${result.preview}`;
      button.innerHTML = `<strong>${label}</strong><span>${highlightSearchPreview(result.preview, pattern)}</span>`;
      button.setAttribute('aria-label', button.title);
      if (result === state.selectedSearchResult) button.setAttribute('aria-current', 'location');
      button.addEventListener('click', () => {
        if (elements.searchInput.disabled) return;
        group.open = true;
        elements.searchResults.querySelector('[aria-current]')?.removeAttribute('aria-current');
        button.setAttribute('aria-current', 'location');
        status.textContent = summaryText + ' · 第 ' + number + ' 条';
        button.scrollIntoView({ block: 'nearest' });
        void openSearchResult(result);
      });
      group.appendChild(button);
    }
    list.appendChild(group);
  }
}

async function openSearchResult(result) {
  const request = state.searchRequestId;
  const beforeOpen = state.fileOpenRequestId;
  state.selectedSearchResult = result;
  const stillSelected = () => request === state.searchRequestId && result === state.selectedSearchResult &&
    beforeOpen === state.fileOpenRequestId && !elements.searchInput.disabled && !workspaceOverlayOpen();
  try {
    if (!state.visibleTreeLabels.has(result.path)) {
      if (!state.currentTree) await loadTree(state.currentProject.id);
      if (!stillSelected()) return;
      if (state.currentTree && await expandPathParents(result.path, false, stillSelected)) renderCurrentTree(true);
    }
    if (!stillSelected()) return;
    const opened = await jumpToLocation({
      path: result.path, kind: 'SEARCH_RESULT', searchSelection: result,
      line: result.fileNameMatch ? undefined : result.lineNumber, column: result.columnNumber
    });
    if (opened && result.fileNameMatch && state.selectedSearchResult === result && !workspaceOverlayOpen()) {
      (state.unicodePreviewOpen ? state.unicodePreviewView : elements.editor).focus();
    }
  } catch (error) {
    if (stillSelected()) notify(MESSAGE_FILE_OPEN_FAILED + '：' + error.message, NOTICE_TYPE_ERROR);
  }
}

async function expandPathParents(path, expandArchive = false, isCurrent = () => true) {
  const session = state.projectSessionId;
  const tree = state.currentTree;
  const revision = state.treeRevision;
  const currentRequest = () => tree === state.currentTree && revision === state.treeRevision &&
    session === state.projectSessionId && isCurrent();
  const nestedXml = path.startsWith(NESTED_XML_PATH_PREFIX);
  let treePath = expandArchive ? `${path}/` : path;
  if (nestedXml) {
    const archive = path.slice(NESTED_XML_PATH_PREFIX.length).split(NESTED_XML_SEPARATOR, 1)[0];
    treePath = `extracted/${archive.replace(/%21/g, '!').replace(/%25/g, '%')}/`;
  }
  const parts = treePath.split('/');
  let current = '';
  let currentNode = tree;
  const parents = [''];
  for (let index = 0; index < parts.length - 1; index++) {
    current = current ? `${current}/${parts[index]}` : parts[index];
    parents.push(current);
    if (!currentNode) {
      continue;
    }
    if (!currentNode.childrenLoaded) {
      await loadTreeChildren(currentNode);
    }
    if (!currentRequest()) return false;
    currentNode = (currentNode.children || []).find((child) => child.path === current) || null;
  }
  if (currentNode && !currentNode.childrenLoaded) await loadTreeChildren(currentNode);
  if (!currentRequest()) return false;
  // 所有父级加载完成后一次性展开，避免快速切换或主动折叠时旧请求重新展开目录。
  parents.forEach(parent => state.expandedPaths.add(parent));
  return true;
}

/**
 * 预览并确认清理指定项目工作区，供删除历史和独立清理入口复用。
 *
 * @param project 项目记录
 * @return 用户确认且清理完成时返回 true
 */
async function previewAndCleanProjectWorkspace(project) {
  const preview = await api(`/api/projects/${project.id}/workspace/cleanup-preview`);
  const confirmed = await window.jarPatchDialogs.confirm({
    title: '确认清理项目工作区',
    message: MESSAGE_WORKSPACE_CLEANUP_CONFIRM,
    tone: window.jarPatchDialogs.TONE_DANGER,
    details: [
      { label: '项目名称', value: preview.projectName },
      { label: '工作区路径', value: preview.workspacePath },
      { label: '文件数量', value: `${preview.fileCount} 个` },
      { label: '占用空间', value: formatBytes(preview.totalBytes) },
      { label: '最后使用', value: preview.lastUsedAt }
    ],
    actions: [
      { value: false, label: '取消', variant: window.jarPatchDialogs.VARIANT_SECONDARY },
      { value: true, label: '确认清理工作区', variant: window.jarPatchDialogs.VARIANT_DANGER }
    ]
  });
  if (!confirmed) {
    return false;
  }
  await api(`/api/projects/${project.id}/workspace?confirmationId=${encodeURIComponent(preview.confirmationId)}`, {
    method: 'DELETE'
  });
  return true;
}

/**
 * 扫描并显式确认清理全部孤立工作区。
 */
async function cleanupOrphanWorkspaces() {
  if (!window.jarPatchAuth.isAdmin()) {
    notify(MESSAGE_ADMIN_ONLY_ACTION, NOTICE_TYPE_INFO);
    return;
  }
  try {
    const preview = await api('/api/workspaces/orphans/cleanup-preview');
    if (!preview.entries || !preview.entries.length) {
      notify(MESSAGE_ORPHAN_WORKSPACE_EMPTY, NOTICE_TYPE_INFO);
      return;
    }
    const confirmed = await window.jarPatchDialogs.confirm({
      title: '清理孤立工作区',
      message: `扫描到 ${preview.entries.length} 个无项目记录关联的本地工作目录，确认后将永久删除这些目录及其内容。`,
      tone: window.jarPatchDialogs.TONE_DANGER,
      listItems: preview.entries.map((entry) => ({
        title: entry.workspacePath,
        meta: `${entry.fileCount} 个文件 · ${formatBytes(entry.totalBytes)} · 最后修改 ${entry.lastModifiedAt}`
      })),
      actions: [
        { value: false, label: '取消', variant: window.jarPatchDialogs.VARIANT_SECONDARY },
        { value: true, label: `确认清理全部 ${preview.entries.length} 个目录`, variant: window.jarPatchDialogs.VARIANT_DANGER }
      ]
    });
    if (!confirmed) {
      return;
    }
    const cleanedCount = await api(`/api/workspaces/orphans?confirmationId=${encodeURIComponent(preview.confirmationId)}`, {
      method: 'DELETE'
    });
    notify(`${MESSAGE_ORPHAN_WORKSPACE_CLEAN_SUCCESS}：${cleanedCount} 个`, NOTICE_TYPE_SUCCESS);
  } catch (error) {
    notify(`${MESSAGE_ORPHAN_WORKSPACE_CLEAN_FAILED}：${error.message}`, NOTICE_TYPE_ERROR);
  }
}

/**
 * 按用户明确选择的编码重新打开当前文件，不做编码猜测或自动写回。
 */
async function reopenCurrentFileWithEncoding() {
  if (!state.currentProject || !state.currentFilePath) {
    return;
  }
  const tab = activeTab();
  if (!tab || isJavaSourceFile(tab.path)) return;
  const encoding = elements.fileEncodingSelect.value;
  if (await confirmDiscardUnsavedChanges([tab]) && activeTab() === tab) {
    await openFile(tab, encoding);
  }
  if (activeTab() === tab) elements.fileEncodingSelect.value = tab.encoding;
}

function focusEditorLine(lineNumber) {
  elements.editor.focusLine(lineNumber);
}

async function saveCurrentFile() {
  const tab = activeTab();
  if (!tab || tab.readOnly || state.savingTabsForCompile || state.taskStarting || state.currentTask) return false;
  if (state.currentSavePromise) {
    notify(MESSAGE_SAVE_IN_PROGRESS, NOTICE_TYPE_INFO);
    return state.currentSavePromise;
  }
  if (!tabIsDirty(tab)) {
    notify(MESSAGE_SAVE_UNCHANGED, NOTICE_TYPE_INFO);
    return true;
  }
  return saveTab(tab);
}

/** 串行保存该标签的快照，响应只推进提交时刻的版本，期间新输入仍是草稿。 */
async function saveTab(tab, revealConflict = false) {
  const saving = writeTabSnapshot(tab, revealConflict);
  state.currentSavePromise = saving;
  updateTabMenuActions();
  try {
    return await saving;
  } finally {
    if (state.currentSavePromise === saving) {
      state.currentSavePromise = null;
      updateTabMenuActions();
    }
  }
}

const HTTP_FILE_VERSION_CONFLICT = 409;

async function resolveSaveConflict(tab, projectId, revealConflict) {
  const session = state.projectSessionId;
  const isOpen = () => session === state.projectSessionId && state.openTabs.includes(tab);
  if (!isOpen()) return;
  if (activeTab() !== tab) {
    if (!(state.savingTabsForCompile || revealConflict) || workspaceOverlayOpen() || !await openFile(tab)) {
      notify('磁盘版本已变化，请返回该标签保存以对比：' + tab.path, NOTICE_TYPE_INFO);
      return;
    }
  }
  const model = tab.model;
  const version = model.getVersionId();
  const documentId = state.documentSessionId;
  const current = () => isOpen() && activeTab() === tab && tab.model === model && documentId === state.documentSessionId &&
    model.getVersionId() === version && !state.currentTask && !state.taskStarting;
  const url = '/api/projects/' + projectId + '/files/content?path=' + encodeURIComponent(tab.path) +
    '&encoding=' + encodeURIComponent(tab.encoding);
  const disk = await api(url);
  if (!current() || workspaceOverlayOpen()) {
    if (isOpen()) notify('草稿已保留，请再次保存以对比最新版本', NOTICE_TYPE_INFO);
    return;
  }
  const draft = model.getValue();
  const choice = await compareText('保存冲突 · ' + tab.path, { path: tab.path,
    originalContent: disk.content, currentContent: draft, originalLabel: '当前磁盘版本', currentLabel: '未保存的草稿'
  }, 'conflict');
  if (!current() || (choice !== 'disk' && choice !== 'draft')) return;
  const latest = await api(url);
  if (!current()) return;
  if (latest.contentHash !== disk.contentHash || (choice === 'draft' && latest.readOnly)) {
    notify('磁盘版本或写入权限已变化，草稿已保留，请重新核对', NOTICE_TYPE_INFO);
    return;
  }
  const cursorPosition = elements.editor.getCursorPosition();
  tab.applyingDiskVersion = true;
  try {
    if (draft !== latest.content && !elements.editor.replaceContentUndoable(latest.content, { cursorPosition })) return;
    Object.assign(tab, { hash: latest.contentHash, savedVersion: model.getAlternativeVersionId(),
      encoding: latest.encoding, readOnly: Boolean(latest.readOnly) });
    if (choice === 'draft' && draft !== latest.content) elements.editor.replaceContentUndoable(draft, { cursorPosition });
  } finally {
    tab.applyingDiskVersion = false;
  }
  elements.editor.setReadOnly(tab.readOnly);
  elements.saveBtn.disabled = tab.readOnly;
  elements.fileEncodingSelect.value = tab.encoding;
  updateDirtyIndicator();
  updateEditorActionButtons();
  writeEditorSession();
  notify(choice === 'disk' ? '已载入磁盘版本' : '已核对磁盘版本，可继续编辑并手动保存', NOTICE_TYPE_INFO);
}

async function writeTabSnapshot(tab, revealConflict) {
  const documentId = state.documentSessionId;
  const projectId = state.currentProject.id;
  const model = tab.model;
  const version = model.getAlternativeVersionId();
  const content = model.getValue();
  try {
    const result = await api(`/api/projects/${projectId}/files/content`, {
      method: 'PUT',
      body: JSON.stringify({ path: tab.path, content, expectedHash: tab.hash, encoding: tab.encoding })
    });
    if (!state.openTabs.includes(tab) || model !== tab.model) return false;
    Object.assign(tab, { savedVersion: version, hash: result.contentHash, encoding: result.encoding });
    writeEditorSession();
    if (activeTab() === tab) {
      if (!tabIsDirty(tab)) elements.editor.didSave();
      updateDirtyIndicator();
    } else {
      renderEditorTabs();
    }
    notify(`${MESSAGE_SAVE_SUCCESS}：${tab.path}`, NOTICE_TYPE_SUCCESS);
    return true;
  } catch (error) {
    if (error.httpStatus === HTTP_FILE_VERSION_CONFLICT && state.openTabs.includes(tab) && model === tab.model) {
      try {
        await resolveSaveConflict(tab, projectId, revealConflict && documentId === state.documentSessionId);
      } catch (readError) {
        notify('读取或对比磁盘版本失败，草稿已保留：' + readError.message, NOTICE_TYPE_ERROR);
      }
      return false;
    }
    notify(`${MESSAGE_SAVE_FAILED}：${tab.path} · ${error.message}`, NOTICE_TYPE_ERROR);
    return false;
  }
}

/**
 * 由 Monaco 显式 AI 行内补全 Provider 调用，自动输入过程不会访问网络。
 *
 * @param context 光标前后代码上下文
 * @return AI 补全结果
 */
async function provideAiInlineCompletion(context) {
  if (!state.developmentSettings || !state.developmentSettings.aiEnabled) {
    notify(MESSAGE_AI_NOT_CONFIGURED, NOTICE_TYPE_INFO);
    return null;
  }
  try {
    return await window.jarPatch.aiAssist({
      action: AI_ACTION_COMPLETE,
      instruction: '',
      path: state.currentFilePath,
      language: context.language,
      source: '',
      selection: '',
      prefix: context.prefix,
      suffix: context.suffix,
      diagnostics: elements.editor.getDiagnostics()
    });
  } catch (error) {
    notify(`${MESSAGE_AI_FAILED}：${error.message}`, NOTICE_TYPE_ERROR);
    return null;
  }
}

/**
 * 打开 AI 助手并冻结本次请求对应的原始选区和源码快照。
 */
function openAiAssistantDialog() {
  if (!state.currentFilePath) {
    notify(MESSAGE_AI_NO_FILE, NOTICE_TYPE_INFO);
    return;
  }
  if (!state.developmentSettings || !state.developmentSettings.aiEnabled) {
    notify(MESSAGE_AI_NOT_CONFIGURED, NOTICE_TYPE_INFO);
    return;
  }
  const context = elements.editor.getSelectionContext();
  state.aiRequestContext = {
    originalSource: context.source,
    source: context.source.length <= AI_CONTEXT_MAX_SOURCE_CHARACTERS ? context.source : '',
    selection: context.text,
    range: context.range
  };
  state.aiResult = null;
  const scopeText = context.text
    ? `${MESSAGE_AI_CONTEXT_SELECTION}：${context.text.length} ${MESSAGE_AI_CONTEXT_SUFFIX}`
    : `${MESSAGE_AI_CONTEXT_FILE}：${context.source.length} ${MESSAGE_AI_CONTEXT_SUFFIX}`;
  elements.aiContextSummary.textContent = `${state.currentFilePath} · ${scopeText}`;
  elements.aiResultSummary.textContent = MESSAGE_AI_PREVIEW_DEFAULT;
  elements.aiResultOutput.value = '';
  elements.applyAiResultBtn.disabled = true;
  elements.aiAssistantDialog.classList.add('open');
  elements.aiAssistantDialog.setAttribute('aria-hidden', 'false');
}

/**
 * 关闭 AI 助手弹窗，不改变编辑器内容。
 */
function closeAiAssistantDialog() {
  elements.aiAssistantDialog.classList.remove('open');
  elements.aiAssistantDialog.setAttribute('aria-hidden', 'true');
}

/**
 * 设置 AI 助手执行期间的控件状态。
 *
 * @param busy 是否正在等待模型响应
 */
function setAiAssistantBusy(busy) {
  elements.aiActionSelect.disabled = busy;
  elements.aiInstructionInput.disabled = busy;
  elements.closeAiAssistantBtn.disabled = busy;
  elements.runAiAssistantBtn.disabled = busy;
  setButtonLabel(elements.runAiAssistantBtn, busy ? BUTTON_TEXT_AI_RUNNING : BUTTON_TEXT_AI_RUN);
  if (busy) {
    elements.applyAiResultBtn.disabled = true;
  }
}

/**
 * 提交解释、修复或重构请求，并只把结构化结果放入预览区。
 */
async function runAiAssistant() {
  if (!state.aiRequestContext || !state.currentFilePath) {
    notify(MESSAGE_AI_NO_FILE, NOTICE_TYPE_INFO);
    return;
  }
  setAiAssistantBusy(true);
  elements.aiResultSummary.textContent = MESSAGE_AI_RUNNING;
  try {
    const result = await window.jarPatch.aiAssist({
      action: elements.aiActionSelect.value,
      instruction: elements.aiInstructionInput.value.trim(),
      path: state.currentFilePath,
      language: window.jarPatchEditor.detectLanguage(state.currentFilePath),
      source: state.aiRequestContext.source,
      selection: state.aiRequestContext.selection,
      prefix: '',
      suffix: '',
      diagnostics: elements.editor.getDiagnostics()
    });
    state.aiResult = result;
    elements.aiResultOutput.value = result.content;
    const replacement = result.resultType === AI_RESULT_TYPE_REPLACEMENT;
    elements.aiResultSummary.textContent = `${result.summary} · ${replacement
      ? MESSAGE_AI_RESULT_REPLACEMENT : MESSAGE_AI_RESULT_EXPLANATION}`;
    elements.applyAiResultBtn.disabled = !replacement;
  } catch (error) {
    state.aiResult = null;
    elements.aiResultSummary.textContent = `${MESSAGE_AI_FAILED}：${error.message}`;
    notify(`${MESSAGE_AI_FAILED}：${error.message}`, NOTICE_TYPE_ERROR);
  } finally {
    setAiAssistantBusy(false);
    elements.applyAiResultBtn.disabled = !state.aiResult
      || state.aiResult.resultType !== AI_RESULT_TYPE_REPLACEMENT;
  }
}

/**
 * 在确认源码未变化后应用 AI 替换；解释类结果永远不能写入编辑器。
 */
function applyAiResult() {
  if (!state.aiRequestContext || !state.aiResult
      || state.aiResult.resultType !== AI_RESULT_TYPE_REPLACEMENT) {
    return;
  }
  if (elements.editor.value !== state.aiRequestContext.originalSource) {
    notify(MESSAGE_AI_STALE_RESULT, NOTICE_TYPE_ERROR);
    elements.applyAiResultBtn.disabled = true;
    return;
  }
  elements.editor.applyAiReplacement(state.aiRequestContext.range, state.aiResult.content);
  updateDirtyIndicator();
  notify(MESSAGE_AI_APPLIED, NOTICE_TYPE_SUCCESS);
  closeAiAssistantDialog();
}

/**
 * 打开语言服务器提供的标准快速修复菜单。
 */
async function showQuickFix() {
  await elements.editor.showQuickFix();
}

/**
 * 请求 JDT LS 整理 import，并把编辑保留在未保存状态供用户检查。
 */
async function organizeImports() {
  try {
    const applied = await elements.editor.organizeImports();
    notify(applied ? MESSAGE_ORGANIZE_IMPORTS_SUCCESS : MESSAGE_ORGANIZE_IMPORTS_EMPTY,
      applied ? NOTICE_TYPE_SUCCESS : NOTICE_TYPE_INFO);
  } catch (error) {
    notify(`${MESSAGE_LANGUAGE_SERVER_UNAVAILABLE}：${error.message}`, NOTICE_TYPE_ERROR);
  }
}

/**
 * 显式触发一次 AI 行内补全；模型返回后由 Monaco 以灰字展示，用户按 Tab 接受。
 */
async function triggerAiInlineCompletion() {
  if (!state.developmentSettings || !state.developmentSettings.aiEnabled) {
    notify(MESSAGE_AI_NOT_CONFIGURED, NOTICE_TYPE_INFO);
    return;
  }
  notify(MESSAGE_AI_INLINE_REQUESTED, NOTICE_TYPE_INFO);
  await elements.editor.triggerAiCompletion();
}

async function importArchive() {
  const session = state.projectSessionId;
  const userId = window.jarPatchAuth.getCurrentUser()?.id;
  const isCurrent = () => userId && session === state.projectSessionId && window.jarPatchAuth.getCurrentUser()?.id === userId;
  if (!isCurrent()) return;
  if (!(await confirmDiscardUnsavedChanges())) {
    return;
  }
  if (!isCurrent()) return;
  const filePath = await window.jarPatch.openArchive();
  if (!isCurrent()) return;
  if (!filePath) {
    notify(MESSAGE_OPEN_CANCELED, NOTICE_TYPE_INFO);
    return;
  }
  notify(`${MESSAGE_INSPECTING}：${filePath}`, NOTICE_TYPE_INFO);
  try {
    const inspection = await api('/api/projects/inspect', {
      method: 'POST',
      body: JSON.stringify({ filePath })
    });
    if (!isCurrent()) return;
    const selectedNestedJars = await openDecompileDialog(inspection);
    if (!isCurrent()) return;
    if (!selectedNestedJars) {
      notify(MESSAGE_IMPORT_SELECTION_CANCELED, NOTICE_TYPE_INFO);
      return;
    }
    const project = await executeTaskOperation(TASK_TYPE_IMPORT, null, `${MESSAGE_IMPORTING}：${filePath}`, async (task, signal) => api('/api/projects/import', {
      method: 'POST',
      signal,
      body: JSON.stringify({ filePath, selectedNestedJars, taskId: task.id })
    }));
    if (project && isCurrent()) {
      notify(`${MESSAGE_IMPORT_SUCCESS}：${project.name}`, NOTICE_TYPE_SUCCESS);
      await selectProject(project);
    }
  } catch (error) {
    notify(`${MESSAGE_IMPORT_FAILED}：${error.message}`, NOTICE_TYPE_ERROR);
  }
}

function openDecompileDialog(inspection) {
  if (state.currentInspection) {
    throw new Error('已有导入范围正在确认，请先完成当前选择');
  }
  state.currentInspection = cloneInspection(inspection);
  const previousFocus = document.activeElement;
  elements.decompileFilterInput.value = '';
  elements.decompileSelectedOnly.checked = false;
  renderDecompileDialog();
  elements.decompileDialog.classList.add('open');
  elements.decompileDialog.setAttribute('aria-hidden', 'false');
  (inspection.candidates?.length ? elements.decompileFilterInput : elements.confirmDecompileBtn).focus();
  return new Promise((resolve) => {
    const cleanup = () => {
      elements.confirmDecompileBtn.removeEventListener('click', confirmHandler);
      elements.cancelDecompileBtn.removeEventListener('click', cancelHandler);
      elements.decompileDialog.classList.remove('open');
      elements.decompileDialog.setAttribute('aria-hidden', 'true');
      state.currentInspection = null;
      if (previousFocus?.isConnected && window.jarPatchAuth.getCurrentUser()) previousFocus.focus();
    };
    const confirmHandler = () => {
      const selected = state.currentInspection.candidates
        .filter((candidate) => candidate.selected)
        .map((candidate) => candidate.path);
      cleanup();
      resolve(selected);
    };
    const cancelHandler = () => {
      cleanup();
      resolve(null);
    };
    elements.confirmDecompileBtn.addEventListener('click', confirmHandler);
    elements.cancelDecompileBtn.addEventListener('click', cancelHandler);
  });
}

function cloneInspection(inspection) {
  return {
    ...inspection,
    candidates: (inspection.candidates || []).map((candidate) => ({ ...candidate, recommended: Boolean(candidate.selected) }))
  };
}

function visibleJarCandidates(candidates) {
  const normalize = text => String(text || '').toLowerCase().replaceAll('\\', '/');
  const keyword = normalize(elements.decompileFilterInput.value.trim());
  return candidates.filter(candidate =>
    (!elements.decompileSelectedOnly.checked || candidate.selected) &&
    (!keyword || [candidate.name, candidate.path, candidate.reason].some(value => normalize(value).includes(keyword))));
}

function updateJarSelectionControls(candidates, visible) {
  const filtered = Boolean(elements.decompileFilterInput.value.trim()) || elements.decompileSelectedOnly.checked;
  const totalSelected = candidates.filter(candidate => candidate.selected).length;
  const visibleSelected = visible.filter(candidate => candidate.selected).length;
  elements.decompileSelectedBadge.textContent = '已选 ' + totalSelected + ' / ' + candidates.length +
    (filtered ? ' · 当前显示 ' + visible.length : '');
  elements.selectAllJarsBtn.textContent = filtered ? '全选结果' : '全选';
  elements.clearJarSelectionBtn.textContent = filtered ? '清空结果' : '清空';
  elements.selectRecommendedBtn.textContent = filtered ? '恢复结果推荐' : '恢复推荐';
  elements.selectAllJarsBtn.disabled = visibleSelected === visible.length;
  elements.clearJarSelectionBtn.disabled = visibleSelected === 0;
  elements.selectRecommendedBtn.disabled = !visible.some(candidate => Boolean(candidate.selected) !== candidate.recommended);
}

function renderDecompileDialog() {
  const inspection = state.currentInspection;
  if (!inspection) return;
  const candidates = inspection.candidates;
  const visible = visibleJarCandidates(candidates);
  updateJarSelectionControls(candidates, visible);
  elements.decompileDialogMeta.textContent = inspection.packageType + ' · ' + inspection.filePath;
  elements.decompileDialogSummary.textContent = candidates.length
    ? 'pom.xml 模块：' + renderPomModuleSummary(inspection.pomModules)
    : MESSAGE_DECOMPILE_NO_CANDIDATE;
  if (!visible.length) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = !candidates.length ? MESSAGE_DECOMPILE_NO_CANDIDATE : MESSAGE_CANDIDATE_FILTER_EMPTY;
    elements.decompileCandidateList.replaceChildren(empty);
    return;
  }
  const fragment = document.createDocumentFragment();
  visible.forEach(candidate => fragment.appendChild(renderCandidateItem(candidate)));
  elements.decompileCandidateList.replaceChildren(fragment);
}

function renderPomModuleSummary(modules) {
  if (!modules || !modules.length) {
    return MESSAGE_POM_MODULE_EMPTY;
  }
  return modules.slice(0, 8).join('、') + (modules.length > 8 ? ` 等 ${modules.length} 个` : '');
}

function renderCandidateItem(candidate) {
  const item = document.createElement('label');
  item.className = 'candidate-item';
  item.innerHTML = `
    <input type="checkbox" ${candidate.selected ? 'checked' : ''}>
    <div>
      <div class="candidate-name">${escapeHtml(candidate.name)}</div>
      <div class="candidate-path">${escapeHtml(candidate.path)}</div>
      <div class="candidate-reason">${escapeHtml(candidate.reason)}</div>
    </div>
    <div class="candidate-count">${candidate.classCount} class</div>
  `;
  const checkbox = item.querySelector('input');
  checkbox.addEventListener('change', () => {
    candidate.selected = checkbox.checked;
    const candidates = state.currentInspection.candidates;
    if (elements.decompileSelectedOnly.checked && !candidate.selected) {
      const neighbor = item.nextElementSibling || item.previousElementSibling;
      const focusTarget = neighbor?.querySelector('input') || elements.decompileSelectedOnly;
      item.remove();
      if (!neighbor) {
        renderDecompileDialog();
        focusTarget.focus();
        return;
      }
      focusTarget.focus();
    }
    updateJarSelectionControls(candidates, visibleJarCandidates(candidates));
  });
  return item;
}

function changeVisibleJarSelection(selection) {
  if (!state.currentInspection) return;
  const visible = visibleJarCandidates(state.currentInspection.candidates);
  for (const candidate of visible) {
    candidate.selected = selection === 'recommended' ? candidate.recommended : selection;
  }
  renderDecompileDialog();
}

async function analyzeProject() {
  if (!state.currentProject) {
    return;
  }
  if (hasDrafts()) {
    notify(MESSAGE_UNSAVED_CHANGES_BLOCK_ACTION, NOTICE_TYPE_INFO);
    return;
  }
  try {
    const report = await executeTaskOperation(TASK_TYPE_ANALYZE, state.currentProject.id, '开始分析包结构', (task, signal) => api(`/api/projects/${state.currentProject.id}/analyze`, {
      method: 'POST',
      signal,
      headers: {
        'X-Task-Id': task.id
      }
    }));
    if (report) {
      renderAnalysis(report);
      setAnalysisPanelOpen(true);
      notify(MESSAGE_ANALYZE_SUCCESS, NOTICE_TYPE_SUCCESS);
    }
  } catch (error) {
    notify(`${MESSAGE_ANALYZE_FAILED}：${error.message}`, NOTICE_TYPE_ERROR);
  }
}

/**
 * 渲染右侧包结构分析报告，展示风险等级徽标及可点击跳转的已修改文件清单。
 *
 * @param {object} report 后端返回的结构分析报告
 */
function renderAnalysis(report) {
  state.analysisReport = report;
  elements.analysisResult.classList.remove('empty');
  const risks = report.risks.length
    ? report.risks.map((risk) => {
      const levelLabel = RISK_LEVEL_LABEL_MAP[risk.level] || risk.level;
      return `
        <div class="risk ${escapeHtml(risk.level)}">
          <div class="risk-head">
            <span class="risk-badge">${escapeHtml(levelLabel)}</span>
            <strong>${escapeHtml(risk.title)}</strong>
          </div>
          <div>${escapeHtml(risk.detail)}</div>
        </div>`;
    }).join('')
    : '<div class="empty">未发现导出风险</div>';
  updateAnalysisBadge(report);
  const modifiedFiles = Array.isArray(report.modifiedFiles) ? report.modifiedFiles : [];
  elements.analysisResult.innerHTML = `
    <div class="metric"><span>包类型</span><strong>${escapeHtml(report.packageType)}</strong></div>
    <div class="metric"><span>入口类</span><strong>${escapeHtml(report.entryClass || '未识别')}</strong></div>
    <div class="metric"><span>Manifest</span><strong>${report.manifestExists ? '存在' : '不存在'}</strong></div>
    <div class="metric"><span>Class数量</span><strong>${report.classCount}</strong></div>
    <div class="metric"><span>依赖数量</span><strong>${report.dependencyCount}</strong></div>
    <div class="metric"><span>修改文件</span><strong>${modifiedFiles.length}</strong></div>
    ${risks}
  `;
  if (modifiedFiles.length) {
    const modifiedSection = document.createElement('section');
    modifiedSection.className = 'analysis-modified-section';
    const subtitle = document.createElement('div');
    subtitle.className = 'analysis-subtitle';
    subtitle.textContent = `已修改文件（点击跳转打开）`;
    const list = document.createElement('div');
    list.className = 'analysis-modified-list';
    modifiedFiles.forEach((filePath) => {
      const link = document.createElement('button');
      link.type = 'button';
      link.className = 'analysis-file-link';
      link.textContent = filePath;
      link.title = `打开 ${filePath}`;
      link.addEventListener('click', () => {
        void openFileFromAnalysis(filePath);
      });
      list.appendChild(link);
    });
    modifiedSection.appendChild(subtitle);
    modifiedSection.appendChild(list);
    elements.analysisResult.appendChild(modifiedSection);
  }
}

/**
 * 从右侧分析面板的“已修改文件”清单展开目录树并在编辑器中打开对应文件。
 *
 * @param {string} filePath 工作区相对路径
 */
async function openFileFromAnalysis(filePath) {
  if (!state.currentProject || !filePath) {
    return;
  }
  const session = state.projectSessionId;
  const archive = isExtractedJarPath(filePath);
  await expandPathParents(filePath, archive);
  if (session !== state.projectSessionId) return;
  if (state.currentTree) {
    renderCurrentTree(true);
  }
  if (archive) return;
  await jumpToLocation({
    path: filePath,
    kind: filePath.toLowerCase().endsWith('.java') ? 'SOURCE' : 'RESOURCE',
    editable: true
  });
}

function setAnalysisPanelOpen(open) {
  if (open) setEditorFocusMode(false);
  state.analysisOpen = open;
  elements.contentGrid.classList.toggle('analysis-open', open);
  elements.analysisPanel.setAttribute('aria-hidden', String(!open));
  elements.analysisToggleBtn.setAttribute('aria-expanded', String(open));
  setTreePanelWidth(state.treePanelWidth, true);
}

function resetAnalysisPanel() {
  state.analysisReport = null;
  elements.analysisResult.classList.add('empty');
  elements.analysisResult.textContent = MESSAGE_ANALYSIS_EMPTY;
  elements.analysisBadge.textContent = MESSAGE_ANALYSIS_NOT_RUN;
  setAnalysisPanelOpen(false);
}

function updateAnalysisBadge(report) {
  const riskCount = report.risks.length;
  elements.analysisBadge.textContent = riskCount ? `${riskCount} ${MESSAGE_ANALYSIS_RISK_COUNT_SUFFIX}` : MESSAGE_ANALYSIS_NO_RISK;
}

function applyCompileMarkers(tab) {
  const problems = state.staleCompilePaths.has(tab.path) || tabIsDirty(tab)
    ? [] : state.compileProblems.filter(problem => problem.path === tab.path);
  elements.editor.setCompileMarkers(tab.model, problems);
}

function normalizeIssueText(value) {
  return value.toLowerCase().replaceAll('\\', '/');
}

function filterCompileProblems(resetScroll = true) {
  const keyword = normalizeIssueText(elements.compileProblemQuery.value.trim());
  const hideStale = elements.hideStaleProblems.checked;
  const list = elements.compileDiagnosticList;
  let visible = 0;
  for (const button of list.children) {
    button.hidden = (hideStale && state.staleCompilePaths.has(button.dataset.problemPath))
      || (Boolean(keyword) && !normalizeIssueText(button.textContent).includes(keyword));
    if (!button.hidden) visible++;
  }
  const count = keyword || hideStale ? `筛选后 ${visible} / ${list.childElementCount}` : visible;
  elements.compileDiagnostics.querySelector('summary').textContent = `编译问题（${count}）`;
  elements.resetCompileFiltersBtn.hidden = visible > 0 || !list.childElementCount;
  elements.prevCompileProblemBtn.disabled = !visible;
  elements.nextCompileProblemBtn.disabled = !visible;
  elements.copyCompileProblemsBtn.disabled = !visible;
  if (resetScroll) list.scrollTop = 0;
}

function stepCompileProblem(backward) {
  const buttons = elements.compileDiagnosticList.children;
  const count = buttons.length;
  let index = state.compileProblemIndex < 0 && backward ? 0 : state.compileProblemIndex;
  // 保留原始顺序。编辑中的文件被隐藏后，仍从它的相邻问题继续。
  for (let step = 0; step < count; step++) {
    index = (index + (backward ? -1 : 1) + count) % count;
    if (!buttons[index].hidden) {
      buttons[index].click();
      return;
    }
  }
  elements.compileDiagnostics.open = true;
  elements.resetCompileFiltersBtn.focus();
}

async function copyCompileProblems() {
  const problems = Array.from(elements.compileDiagnosticList.querySelectorAll('button:not([hidden])'));
  if (!problems.length) return;
  const diagnostics = state.compileProblems;
  try {
    await navigator.clipboard.writeText(problems.map(button => button.textContent).join('\n'));
    if (diagnostics === state.compileProblems) notify(`已复制 ${problems.length} 条编译问题`, NOTICE_TYPE_SUCCESS);
  } catch (error) {
    if (diagnostics === state.compileProblems) notify(`${MESSAGE_PROBLEM_COPY_FAILED}：${error.message}`, NOTICE_TYPE_ERROR);
  }
}

function renderCompileDiagnostics(diagnostics = []) {
  state.compileProblems = diagnostics;
  state.compileProblemIndex = -1;
  state.staleCompilePaths.clear();
  for (const tab of state.openTabs) {
    if (tabIsDirty(tab)) state.staleCompilePaths.add(tab.path);
    applyCompileMarkers(tab);
  }
  const panel = elements.compileDiagnostics;
  elements.compileProblemQuery.value = '';
  elements.hideStaleProblems.checked = false;
  elements.compileDiagnosticList.replaceChildren();
  panel.hidden = !diagnostics.length;
  panel.open = Boolean(diagnostics.length);
  const session = state.projectSessionId;
  for (const [index, problem] of diagnostics.entries()) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = problem.archive + ' · ' + problem.path + ' (' + problem.line + ') · '
      + problem.origin + ' · ' + problem.message;
    button.dataset.problemPath = problem.path;
    if (state.staleCompilePaths.has(problem.path)) button.textContent += LABEL_STALE_PROBLEM;
    button.addEventListener('click', async () => {
      if (session !== state.projectSessionId || state.taskStarting || state.currentTask || button.hidden) return;
      elements.compileDiagnosticList.children[state.compileProblemIndex]?.removeAttribute('aria-current');
      state.compileProblemIndex = index;
      if (panel.open) button.scrollIntoView({ block: 'nearest' });
      const opened = await jumpToLocation({ path: problem.path, kind: 'SOURCE', line: problem.line });
      if (opened && diagnostics === state.compileProblems && index === state.compileProblemIndex) {
        button.setAttribute('aria-current', 'true');
      }
    });
    elements.compileDiagnosticList.appendChild(button);
  }
  filterCompileProblems();
}

async function saveAllDrafts(session, reportSuccess = false) {
  if (state.currentSavePromise && !(await state.currentSavePromise)) return false;
  const saved = [];
  for (const tab of state.openTabs.slice()) {
    if (session !== state.projectSessionId) return false;
    if (!state.openTabs.includes(tab) || !tabIsDirty(tab)) continue;
    const ok = await saveTab(tab);
    if (session !== state.projectSessionId) return false;
    if (ok) saved.push(tab.path);
    if (!ok || tabIsDirty(tab)) {
      await openFile(tab);
      if (session === state.projectSessionId) notify('批量保存已停止于 ' + tab.path +
        (saved.length ? ' · 已写入：' + saved.join('、') : ' · 本次未写入文件'), NOTICE_TYPE_INFO);
      return false;
    }
  }
  if (session !== state.projectSessionId) return false;
  if (hasDrafts()) {
    notify('保存期间出现新修改，请再次保存', NOTICE_TYPE_INFO);
    return false;
  }
  if (reportSuccess) notify('全部保存完成 · ' + saved.length + ' 个文件', NOTICE_TYPE_SUCCESS);
  return true;
}

async function saveAllFiles() {
  if (!hasDrafts() || state.savingTabsForCompile || state.taskStarting || state.currentTask) return;
  state.savingTabsForCompile = true;
  renderEditorTabs();
  try {
    await saveAllDrafts(state.projectSessionId, true);
  } finally {
    state.savingTabsForCompile = false;
    renderEditorTabs();
  }
}

async function compileProject() {
  if (!state.currentProject) {
    return;
  }
  if (state.savingTabsForCompile || state.currentTask || state.taskStarting) return;
  const projectId = state.currentProject.id;
  const session = state.projectSessionId;
  state.savingTabsForCompile = true;
  state.fileOpenRequestId++;
  renderCompileDiagnostics();
  try {
    if (!(await saveAllDrafts(session))) return;
    const review = await api('/api/projects/' + projectId + '/bytecode', {
      method: 'POST', body: JSON.stringify({ action: 'PATCHES' })
    });
    if (session !== state.projectSessionId) return;
    if (review.versions.length && !window.confirm('以下类已由独立补丁写回。若本次源码编译生成同名类，将覆盖补丁。继续？\n' +
        review.versions.slice(0, 20).join('\n') + '\n共 ' + review.versions.length + ' 项')) return;
    const result = await executeTaskOperation(TASK_TYPE_COMPILE, projectId, '开始编译修改过的 Java 文件', (task, signal) => api('/api/projects/' + projectId + '/compile', {
      method: 'POST',
      signal,
      headers: {
        'X-Patch-Approval': review.approval,
        'X-Task-Id': task.id
      }
    }));
    if (result) {
      notify(`${MESSAGE_COMPILE_SUCCESS}：${result.changedFiles.length} 个文件`, NOTICE_TYPE_SUCCESS);
    }
  } catch (error) {
    if (session === state.projectSessionId && Array.isArray(error.data)) {
      renderCompileDiagnostics(error.data);
    }
    notify(`${MESSAGE_COMPILE_FAILED}：${error.message}`, NOTICE_TYPE_ERROR);
  } finally {
    state.savingTabsForCompile = false;
    renderEditorTabs();
  }
}

/** 判断是否为解压目录中可整包替换的 JAR 文件路径。 */
function isExtractedJarPath(path) {
  return path.startsWith('extracted/') && path.toLowerCase().endsWith('.jar');
}

/** 预览并确认选中的本地 JAR，未指定目标时匹配当前主包的同名子包。 */
async function replaceNestedArchive(targetPath = null) {
  if (!state.currentProject || state.nestedArchiveReplacing || state.patchDirectoryOpening
    || state.currentTask || state.taskStarting || state.currentSavePromise) {
    return;
  }
  if (hasDrafts()) {
    notify(MESSAGE_UNSAVED_CHANGES_BLOCK_ACTION, NOTICE_TYPE_INFO);
    return;
  }
  const projectId = state.currentProject.id;
  const sessionId = state.projectSessionId;
  const endpoint = `/api/projects/${projectId}/nested-archive`;
  state.nestedArchiveReplacing = true;
  restoreWorkspaceControls();
  try {
    const sourcePath = await window.jarPatch.openArchive(true);
    if (!sourcePath || sessionId !== state.projectSessionId) return;
    const preview = await api(`${endpoint}/preview`, {
      method: 'POST',
      body: JSON.stringify({ targetPath, sourcePath })
    });
    if (sessionId !== state.projectSessionId) return;
    if (preview.expectedTargetHash === preview.expectedSourceHash) {
      notify(MESSAGE_NESTED_ARCHIVE_IDENTICAL, NOTICE_TYPE_INFO);
      return;
    }
    const confirmed = await window.jarPatchDialogs.confirm({
      title: LABEL_REPLACE_NESTED_ARCHIVE,
      message: '替换会覆盖目标子包在工作区中的内容。已导入的原始主包会保留。',
      tone: window.jarPatchDialogs.TONE_WARN,
      details: [
        { label: '目标子包', value: preview.targetPath },
        { label: '替换文件', value: preview.sourcePath },
        { label: '大小变化', value: `${formatBytes(preview.targetSize)} → ${formatBytes(preview.sourceSize)}` },
        ...(preview.refreshSources ? [{ label: '反编译源码', value: '随新子包重新生成' }] : [])
      ],
      actions: [
        { value: false, label: '取消', variant: window.jarPatchDialogs.VARIANT_SECONDARY },
        { value: true, label: '确认替换', variant: window.jarPatchDialogs.VARIANT_PRIMARY }
      ]
    });
    if (!confirmed || sessionId !== state.projectSessionId || state.currentTask || state.taskStarting
      || state.currentSavePromise || hasDrafts()) return;

    state.taskStarting = true;
    lockWorkspaceControls();
    try {
      const changed = await api(`${endpoint}/replace`, {
        method: 'POST',
        body: JSON.stringify({
          targetPath: preview.targetPath, sourcePath: preview.sourcePath,
          expectedTargetHash: preview.expectedTargetHash, expectedSourceHash: preview.expectedSourceHash
        })
      });
      if (sessionId !== state.projectSessionId) return;
      if (!changed) {
        notify(MESSAGE_NESTED_ARCHIVE_IDENTICAL, NOTICE_TYPE_INFO);
        return;
      }
      forgetReplacedArchiveTabs(preview.targetPath);
      resetAnalysisPanel();
      notify(MESSAGE_NESTED_ARCHIVE_REPLACED, NOTICE_TYPE_SUCCESS);
      try {
        await loadTree(projectId);
        if (sessionId === state.projectSessionId) {
          await expandPathParents(preview.targetPath, true);
          renderCurrentTree(true);
        }
      } catch (error) {
        notify(`子包已替换，刷新文件树失败：${error.message}`, NOTICE_TYPE_ERROR);
      }
    } finally {
      state.taskStarting = false;
      restoreWorkspaceControls();
    }
  } catch (error) {
    notify(`子包替换失败：${error.message}`, NOTICE_TYPE_ERROR);
  } finally {
    state.nestedArchiveReplacing = false;
    restoreWorkspaceControls();
    if (!targetPath && sessionId === state.projectSessionId && !elements.replaceNestedArchiveBtn.disabled) {
      elements.replaceNestedArchiveBtn.focus();
    }
  }
}

/** 关闭替换目标的旧源码和 XML 标签，其他子包和主包的标签继续保留。 */
function forgetReplacedArchiveTabs(treePath) {
  const archive = treePath.slice('extracted/'.length);
  const xmlPrefix = nestedXmlFolder(treePath);
  const sourcePrefix = `sources/nested-jars/${archive}/`;
  const belongsToArchive = tab => tab.path.startsWith(xmlPrefix) || tab.path.startsWith(sourcePrefix);
  dropArchiveBookmarks(belongsToArchive);
  recentLocations = recentLocations.filter(entry => !belongsToArchive(entry));
  for (const stack of [backLocations, forwardLocations]) {
    for (let i = stack.length - 1; i >= 0; i--) if (belongsToArchive(stack[i])) stack.splice(i, 1);
  }
  refreshJumpButtons();
  if (lastEditLocation && belongsToArchive(lastEditLocation)) lastEditLocation = null;
  const staleTabs = state.openTabs.filter(belongsToArchive);
  state.closedTabs = state.closedTabs.filter(tab => !belongsToArchive(tab));
  const current = activeTab();
  state.fileOpenRequestId += 1;
  state.openTabs = state.openTabs.filter(tab => !staleTabs.includes(tab));
  for (const tab of staleTabs) {
    if (tab !== current) tab.model.dispose();
  }
  if (staleTabs.includes(current)) {
    clearActiveFileState();
  } else {
    renderEditorTabs();
  }
}

/**
 * 选择外部目录，确认预览后应用整批补丁。
 */
async function importPatchDirectory() {
  if (!state.currentProject || state.patchDirectoryOpening || state.nestedArchiveReplacing
    || state.currentTask || state.taskStarting) {
    return;
  }
  if (hasDrafts()) {
    notify(MESSAGE_UNSAVED_CHANGES_BLOCK_ACTION, NOTICE_TYPE_INFO);
    return;
  }
  const projectId = state.currentProject.id;
  const projectSessionId = state.projectSessionId;
  state.patchDirectoryOpening = true;
  restoreWorkspaceControls();
  try {
    const directory = await window.jarPatch.pickDirectory(null, '选择包含 Java 或 class 文件的补丁目录');
    if (!directory || state.projectSessionId !== projectSessionId || hasDrafts()) {
      return;
    }

    const preview = await confirmPatchDirectory(projectId, projectSessionId, directory);
    if (!preview || state.projectSessionId !== projectSessionId || hasDrafts()) {
      return;
    }
    const result = await executeTaskOperation(TASK_TYPE_PATCH_DIRECTORY, projectId, '开始应用补丁目录',
      (task, signal) => api(`/api/projects/${projectId}/patch-directory/apply`, {
        method: 'POST',
        signal,
        headers: { 'X-Task-Id': task.id },
        body: JSON.stringify({ directory: preview.directory, confirmation: preview.confirmation })
      }));
    if (result && state.projectSessionId === projectSessionId) {
      notify(`已应用 ${result.changedFiles.length} 个 class，点击「导出」生成新包`, NOTICE_TYPE_SUCCESS);
      await loadTree(projectId);
      if (state.projectSessionId === projectSessionId && elements.followEditorFile.checked) void revealCurrentFile(false);
    }
  } catch (error) {
    notify(`补丁目录处理失败：${error.message}`, NOTICE_TYPE_ERROR);
  } finally {
    state.patchDirectoryOpening = false;
    restoreWorkspaceControls();
    if (state.projectSessionId === projectSessionId && !elements.patchDirectoryBtn.disabled) {
      elements.patchDirectoryBtn.focus();
    }
  }
}

/** 一次弹窗只保留最近一次检查结果。关闭时中断未完成的预览请求并解绑本轮事件。 */
async function confirmPatchDirectory(projectId, session, directory) {
  const dialog = elements.patchDirectoryDialog;
  const controller = new AbortController();
  const { signal } = controller;
  const current = () => !signal.aborted && dialog.open && session === state.projectSessionId;
  let preview = null;
  let scanning = false;

  async function scan() {
    if (!current() || scanning) return;
    scanning = true;
    preview = null;
    if (document.activeElement === elements.rescanPatchDirectoryBtn) elements.patchDirectoryStatus.focus();
    elements.rescanPatchDirectoryBtn.disabled = true;
    elements.applyPatchDirectoryBtn.disabled = true;
    elements.applyPatchDirectoryBtn.textContent = LABEL_APPLY_PATCH;
    elements.patchDirectoryStatus.textContent = '正在匹配包内类…';
    elements.patchDirectoryFilters.hidden = true;
    elements.patchDirectoryQuery.value = '';
    elements.patchProblemsOnly.checked = false;
    elements.patchCopyStatus.textContent = '';
    elements.patchDirectoryEntries.replaceChildren();
    try {
      const result = await api(`/api/projects/${projectId}/patch-directory/preview`, {
        method: 'POST', signal,
        body: JSON.stringify({ directory })
      });
      if (!current()) return;
      renderPatchDirectoryPreview(result);
      preview = result;
    } catch (error) {
      if (!current()) return;
      elements.patchDirectoryStatus.textContent = `无法预览补丁目录：${error.message}`;
    } finally {
      scanning = false;
      if (current()) elements.rescanPatchDirectoryBtn.disabled = false;
    }
  }

  async function copyProblems() {
    const source = preview;
    if (!source) return;
    const issues = source.entries.filter(entry => entry.problem);
    const lines = issues.map(entry =>
      [entry.input, entry.className, ...entry.targets, entry.problem].filter(Boolean).join(' · '));
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      if (current() && source === preview) elements.patchCopyStatus.textContent = `已复制 ${issues.length} 项问题`;
    } catch (error) {
      if (current() && source === preview) elements.patchCopyStatus.textContent = `${MESSAGE_PROBLEM_COPY_FAILED}：${error.message}`;
    }
  }

  elements.patchDirectoryPath.textContent = directory;
  dialog.returnValue = '';
  dialog.showModal();
  try {
    elements.rescanPatchDirectoryBtn.addEventListener('click', scan, { signal });
    elements.copyPatchProblemsBtn.addEventListener('click', copyProblems, { signal });
    void scan();
    await new Promise(resolve => dialog.addEventListener('close', resolve, { once: true }));
    return dialog.returnValue === 'apply' && preview?.applicable ? preview : null;
  } finally {
    controller.abort();
    elements.patchDirectoryEntries.replaceChildren();
    elements.patchDirectoryPath.textContent = '';
  }
}

function filterPatchDirectory() {
  const keyword = normalizeIssueText(elements.patchDirectoryQuery.value.trim());
  const problemsOnly = elements.patchProblemsOnly.checked;
  const list = elements.patchDirectoryEntries;
  let visible = 0;
  for (const row of list.children) {
    row.hidden = (problemsOnly && !row.querySelector('.patch-directory-problem'))
      || (Boolean(keyword) && !Array.from(row.children).some(field => normalizeIssueText(field.textContent).includes(keyword)));
    if (!row.hidden) visible++;
  }
  elements.patchDirectoryCount.textContent = visible
    ? `${visible} / ${list.childElementCount} 项` : '没有符合条件的补丁';
  elements.resetPatchFiltersBtn.hidden = visible > 0;
  list.scrollTop = 0;
}

/** 使用文本节点展示外部文件名、目标和阻塞原因。 */
function renderPatchDirectoryPreview(preview) {
  const blocked = preview.entries.filter((entry) => entry.problem).length;
  const additions = preview.entries.filter((entry) => entry.addition && !entry.problem).length;
  const total = preview.entries.length;
  elements.patchDirectoryPath.textContent = preview.directory;
  elements.patchDirectoryStatus.textContent = !total ? '目录中没有可应用的补丁。添加 .java 或 .class 文件后点击「重新检查目录」。'
    : `替换 ${total - additions - blocked} 项，新增 ${additions} 项。` + (blocked
      ? `${blocked} 项需要处理，修正后点击「重新检查目录」。`
      : '筛选仅影响显示，应用时会处理目录中的全部补丁。');
  const rows = preview.entries.map((entry) => {
    const item = document.createElement('li');
    const title = document.createElement('strong');
    const label = entry.problem ? '待处理' : entry.addition ? '新增' : '替换';
    title.textContent = `${label} · ${entry.input}`;
    item.append(title);
    if (entry.className) {
      const name = document.createElement('span');
      name.textContent = entry.className;
      item.append(name);
    }
    for (const target of entry.targets) {
      const path = document.createElement('code');
      path.textContent = target;
      item.append(path);
    }
    if (entry.problem) {
      const problem = document.createElement('span');
      problem.className = 'patch-directory-problem';
      problem.textContent = entry.problem;
      item.append(problem);
    }
    return item;
  });
  elements.patchDirectoryEntries.replaceChildren(...rows);
  elements.patchDirectoryFilters.hidden = !total;
  elements.patchProblemsOnly.disabled = !blocked;
  elements.copyPatchProblemsBtn.disabled = !blocked;
  elements.applyPatchDirectoryBtn.disabled = !preview.applicable;
  if (preview.applicable) elements.applyPatchDirectoryBtn.textContent = `应用全部 ${total} 项`;
  filterPatchDirectory();
}

function patchFileStatus(diff, hasDraft) {
  if (hasDraft) return { label: '未保存', pending: true };
  if (diff.status === 'DELETED') return { label: '工作区文件已删除', pending: false };
  if (!diff.path.startsWith('sources/') || !isJavaSourceFile(diff.path)) {
    return { label: '已保存，可直接导出', pending: false };
  }
  const entries = diff.compiledEntries || [];
  if (entries.some(entry => !entry.sourceHash)) return { label: '编译版本待确认，请重新编译', pending: true };
  if (!entries.length || entries.some(entry => entry.sourceHash !== diff.currentHash)) {
    return { label: '已保存待编译', pending: true };
  }
  return { label: '当前版本已编译', pending: false };
}

async function editPatchFile(path, session, position = null) {
  if (!elements.diffDialog.open || state.projectSessionId !== session) return;
  elements.diffDialog.close('edit');
  const location = { path, kind: isJavaSourceFile(path) ? 'JAVA' : 'RESOURCE',
    line: position?.lineNumber, column: position?.column };
  if (await jumpToLocation(location) && state.projectSessionId === session && state.currentFilePath === path) {
    if (state.unicodePreviewOpen) closeUnicodePreview();
    elements.editor.focus();
  }
}

async function openDiffDialog(forExport = false) {
  const project = state.currentProject;
  if (!project || state.currentTask || state.taskStarting || workspaceOverlayOpen() || elements.diffContent.hasChildNodes()) {
    return false;
  }
  const session = state.projectSessionId;
  const dialog = elements.diffDialog;
  const filters = document.getElementById('diffFilters');
  const controller = new AbortController();
  const { signal } = controller;
  const current = () => dialog.open && !signal.aborted && session === state.projectSessionId;
  let disposeReview;
  async function loadReview() {
    elements.diffDialogSummary.textContent = '正在核对工作区与导入基线…';
    elements.diffContent.setAttribute('aria-busy', 'true');
    elements.diffContent.replaceChildren();
    try {
      const report = await api(`/api/projects/${project.id}/diff`, { signal });
      if (!current()) return;
      if (forExport && hasDrafts()) {
        dialog.close('draft');
        notify(MESSAGE_UNSAVED_CHANGES_BLOCK_ACTION, NOTICE_TYPE_INFO);
        return;
      }
      disposeReview = renderDiffReport(report, forExport, signal);
      filters.hidden = false;
      elements.continueExportBtn.disabled = false;
    } catch (error) {
      if (!current()) return;
      elements.diffDialogSummary.textContent = MESSAGE_DIFF_LOAD_FAILED;
      const detail = document.createElement('div');
      detail.className = 'diff-empty';
      detail.textContent = error.message;
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'tool-btn';
      retry.textContent = '重新读取';
      retry.addEventListener('click', loadReview, { once: true });
      elements.diffContent.replaceChildren(detail, retry);
      appendLog(MESSAGE_DIFF_LOAD_FAILED + '：' + error.message, true);
    } finally {
      if (current()) elements.diffContent.removeAttribute('aria-busy');
    }
  }
  document.getElementById('diffDialogTitle').textContent = forExport ? '导出前差异确认' : '项目差异';
  document.getElementById('diffExportHint').hidden = !forExport;
  filters.hidden = true;
  for (const button of dialog.querySelectorAll('.modal-header-actions .tool-btn')) button.disabled = true;
  elements.continueExportBtn.hidden = !forExport;
  elements.continueExportBtn.disabled = true;
  dialog.returnValue = '';
  try {
    dialog.showModal();
    void loadReview();
    await new Promise(resolve => dialog.addEventListener('close', resolve, { once: true }));
    return Boolean(forExport && disposeReview && session === state.projectSessionId &&
      dialog.returnValue === elements.continueExportBtn.value);
  } finally {
    controller.abort();
    disposeReview?.();
    elements.diffContent.removeAttribute('aria-busy');
    elements.diffContent.replaceChildren();
  }
}

function setExportResultPath(filePath) {
  state.exportResultPath = filePath;
  elements.revealExportFileBtn.hidden = !filePath;
  elements.copyExportPathBtn.hidden = !filePath;
  elements.revealExportFileBtn.title = filePath || '';
  elements.copyExportPathBtn.title = filePath || '';
}

async function handleExportResult(copyPath) {
  const filePath = state.exportResultPath;
  const session = state.projectSessionId;
  if (!filePath) return;
  const current = () => session === state.projectSessionId && filePath === state.exportResultPath;
  try {
    if (copyPath) {
      await navigator.clipboard.writeText(filePath);
      if (current()) notify('已复制导出文件路径', NOTICE_TYPE_SUCCESS);
    } else {
      await window.jarPatch.revealExportFile(filePath);
    }
  } catch (error) {
    if (current()) notify((copyPath ? '复制路径失败：' : '定位导出文件失败：') + error.message, NOTICE_TYPE_ERROR);
  }
}

async function exportProject() {
  const project = state.currentProject;
  if (!project || state.exportChoosing || state.currentTask || state.taskStarting) return;
  const session = state.projectSessionId;
  const canContinue = () => {
    if (session !== state.projectSessionId || state.currentTask || state.taskStarting) return false;
    if (hasDrafts()) {
      notify(MESSAGE_UNSAVED_CHANGES_BLOCK_ACTION, NOTICE_TYPE_INFO);
      return false;
    }
    return true;
  };
  if (!canContinue()) return;
  state.exportChoosing = true;
  try {
    if (!await openDiffDialog(true) || !canContinue()) return;
    const signaturePolicy = await window.jarPatchDialogs.confirm({
      title: '选择导出签名处理策略',
      message: MESSAGE_SIGNATURE_POLICY_CONFIRM,
      tone: window.jarPatchDialogs.TONE_WARN,
      cancelValue: null,
      actions: [
        { value: null, label: '取消导出', variant: window.jarPatchDialogs.VARIANT_SECONDARY },
        { value: SIGNATURE_POLICY_PRESERVE, label: '保留原签名继续', variant: window.jarPatchDialogs.VARIANT_SECONDARY },
        { value: SIGNATURE_POLICY_REMOVE, label: '移除失效签名并导出', variant: window.jarPatchDialogs.VARIANT_PRIMARY }
      ]
    });
    if (!canContinue()) return;
    if (!signaturePolicy) {
      notify(MESSAGE_EXPORT_CANCELED, NOTICE_TYPE_INFO);
      return;
    }
    const settings = state.projectSettings || await api('/api/projects/' + project.id + '/settings');
    if (!canContinue()) return;
    const defaultName = project.name.replace(/(\.jar|\.war)$/i, '-patched$1');
    const defaultPath = settings.defaultExportDirectory
      ? settings.defaultExportDirectory.replace(/[\\/]$/, '') + '/' + defaultName
      : defaultName;
    const outputPath = await window.jarPatch.saveArchive(defaultPath);
    if (outputPath) setExportResultPath(null);
    if (!canContinue()) return;
    if (!outputPath) {
      notify(MESSAGE_EXPORT_CANCELED, NOTICE_TYPE_INFO);
      return;
    }
    const result = await executeTaskOperation(TASK_TYPE_EXPORT, project.id, '开始导出修改后的包：' + outputPath,
      (task, signal) => api('/api/projects/' + project.id + '/export', {
        method: 'POST', signal,
        body: JSON.stringify({ outputPath, taskId: task.id, signaturePolicy })
      }));
    if (session === state.projectSessionId && result?.outputPath) {
      setExportResultPath(result.outputPath);
      updateTaskDetail(result.outputPath);
      notify(MESSAGE_EXPORT_SUCCESS + '：' + result.outputPath, NOTICE_TYPE_SUCCESS);
    }
  } catch (error) {
    if (session === state.projectSessionId) notify(MESSAGE_EXPORT_FAILED + '：' + error.message, NOTICE_TYPE_ERROR);
  } finally {
    state.exportChoosing = false;
  }
}

function setActionButtonRunning(button, runningText) {
  setButtonLabel(button, runningText);
  button.classList.add('busy');
}

function restoreProjectActionButtons() {
  restoreWorkspaceControls();
}

/**
 * 切换并持久化工作台深色/浅色主题，同时同步所有 Monaco 编辑器实例配色。
 *
 * @param {string} theme 目标主题（dark 或 light）
 * @param {boolean} persist 是否保存到本地存储
 */
function applyTheme(theme, persist = false) {
  const normalized = theme === THEME_LIGHT ? THEME_LIGHT : THEME_DARK;
  state.uiTheme = normalized;
  document.body.dataset.theme = normalized;
  const label = normalized === THEME_DARK ? LABEL_SWITCH_TO_LIGHT : LABEL_SWITCH_TO_DARK;
  elements.themeToggleBtn.setAttribute('aria-label', label);
  elements.themeToggleBtn.title = label;
  window.jarPatchEditor.setTheme(normalized);
  if (persist) {
    localStorage.setItem(STORAGE_KEY_THEME, normalized);
  }
}

/**
 * 启动时读取本地主题偏好，默认启用专业深色 IDE 主题。
 */
function initializeTheme() {
  const saved = localStorage.getItem(STORAGE_KEY_THEME);
  applyTheme(saved === THEME_LIGHT ? THEME_LIGHT : THEME_DARK, false);
}

/**
 * 在深色与浅色工作台主题之间切换。
 */
function toggleTheme() {
  applyTheme(state.uiTheme === THEME_DARK ? THEME_LIGHT : THEME_DARK, true);
}

/**
 * 展开或收起顶部“更多”工具弹出菜单。
 *
 * @param {boolean} open 是否展开
 */
function setMoreToolsOpen(open) {
  elements.moreToolsPopover.hidden = !open;
  elements.moreToolsBtn.setAttribute('aria-expanded', String(open));
}

/**
 * 根据搜索输入或结果状态同步清空按钮可见性。
 */
function updateSearchClearButton() {
  const hasContent = Boolean(elements.searchInput.value.trim()) || elements.searchResults.hasChildNodes();
  elements.clearSearchBtn.hidden = !hasContent;
}

/**
 * 清空项目搜索输入和搜索结果列表。
 */
function resetProjectSearch(clearInput = true) {
  refreshOpenSearchFiles = null;
  ++state.searchRequestId;
  state.searchController?.abort();
  state.searchController = null;
  state.lastSearchKeyword = '';
  state.selectedSearchResult = null;
  if (clearInput) {
    elements.searchInput.value = '';
    resetSearchFilters();
    setSearchOptionsOpen(false);
  }
  updateSearchOptions();
  elements.searchResults.replaceChildren();
  elements.searchResults.removeAttribute('aria-busy');
  updateSearchClearButton();
}

function clearSearchResults() {
  resetProjectSearch();
  elements.searchInput.focus();
}

/**
 * 折叠文件树中的全部子目录，只保留根节点展开。
 */
function collapseFileTree() {
  if (!state.currentTree) {
    return;
  }
  state.treeRevision++;
  state.expandedPaths = new Set(['']);
  renderCurrentTree(false);
}

/**
 * 初始化底部执行日志面板的高度和折叠状态。
 */
function initializeLogPanel() {
  const savedHeight = Number.parseInt(localStorage.getItem(STORAGE_KEY_LOG_HEIGHT), NUMBER_PARSE_RADIX);
  const initialHeight = Number.isNaN(savedHeight) ? LOG_PANEL_DEFAULT_HEIGHT : savedHeight;
  setLogPanelHeight(initialHeight, false);
  const collapsed = localStorage.getItem(STORAGE_KEY_LOG_COLLAPSED) === '1';
  setLogPanelCollapsed(collapsed, false);
}

/**
 * 设置底部执行日志面板高度并限制在安全范围内。
 *
 * @param {number} height 目标高度（像素）
 * @param {boolean} persist 是否持久化到本地存储
 */
function setLogPanelHeight(height, persist) {
  const clamped = Math.min(Math.max(Math.round(height), LOG_PANEL_MIN_HEIGHT), LOG_PANEL_MAX_HEIGHT);
  state.logPanelHeight = clamped;
  document.documentElement.style.setProperty('--log-panel-height', `${clamped}px`);
  liveLog.scrollToLatest();
  if (persist) {
    localStorage.setItem(STORAGE_KEY_LOG_HEIGHT, String(clamped));
  }
}

/**
 * 切换底部执行日志面板的折叠/展开状态。
 *
 * @param {boolean} collapsed 是否折叠
 * @param {boolean} persist 是否持久化到本地存储
 */
function setLogPanelCollapsed(collapsed, persist) {
  state.logPanelCollapsed = Boolean(collapsed);
  elements.workspace.classList.toggle('log-collapsed', state.logPanelCollapsed);
  elements.toggleLogBtn.textContent = state.logPanelCollapsed ? BUTTON_TEXT_LOG_EXPAND : BUTTON_TEXT_LOG_COLLAPSE;
  elements.toggleLogBtn.setAttribute('aria-expanded', String(!state.logPanelCollapsed));
  if (!state.logPanelCollapsed) liveLog.scrollToLatest();
  if (persist) {
    localStorage.setItem(STORAGE_KEY_LOG_COLLAPSED, state.logPanelCollapsed ? '1' : '0');
  }
}

/**
 * 开始拖拽调整底部执行日志高度。
 *
 * @param {PointerEvent} event 指针按下事件
 */
function beginLogResize(event) {
  if (state.logPanelCollapsed) {
    return;
  }
  event.preventDefault();
  elements.logResizeHandle.classList.add('active');
  document.body.classList.add('resizing-log');
  document.addEventListener('pointermove', resizeLogPanel);
  document.addEventListener('pointerup', endLogResize);
}

/**
 * 根据指针纵坐标实时更新底部执行日志高度。
 *
 * @param {PointerEvent} event 指针移动事件
 */
function resizeLogPanel(event) {
  const workspaceRect = elements.workspace.getBoundingClientRect();
  setLogPanelHeight(workspaceRect.bottom - event.clientY - 8, false);
}

/**
 * 结束执行日志高度拖拽并持久化最终高度。
 */
function endLogResize() {
  elements.logResizeHandle.classList.remove('active');
  document.body.classList.remove('resizing-log');
  document.removeEventListener('pointermove', resizeLogPanel);
  document.removeEventListener('pointerup', endLogResize);
  setLogPanelHeight(state.logPanelHeight, true);
}

/**
 * 按 ID 关闭对应的非原生自定义弹窗。
 *
 * @param {string} modalId 弹窗 DOM ID
 */
function closeModalById(modalId) {
  if (modalId === 'settingsDialog' && !elements.closeSettingsBtn.disabled) {
    closeSettingsDialog();
  } else if (modalId === 'projectSettingsDialog') {
    closeProjectSettingsDialog();
  } else if (modalId === 'projectHistoryDialog') {
    closeProjectHistoryDialog();
  } else if (modalId === 'errorGuideDialog') {
    closeErrorGuideDialog();
  } else if (modalId === 'aiAssistantDialog' && !elements.closeAiAssistantBtn.disabled) {
    closeAiAssistantDialog();
  } else if (modalId === 'decompileDialog') {
    elements.cancelDecompileBtn.click();
  } else if (modalId === 'changePasswordDialog' && window.jarPatchAuth) {
    window.jarPatchAuth.closeChangePasswordDialog();
  } else if (modalId === 'userManagementDialog' && window.jarPatchAuth) {
    window.jarPatchAuth.closeUserManagement();
  }
}

/**
 * 退出登录或会话失效时，收起所有已打开的工作台非阻塞弹窗。
 */
function closeAllWorkbenchOverlays() {
  if (memberDialog.open) memberDialog.close();
  if (localRenameDialog.open) localRenameDialog.close();
  if (elements.treeActions.open) elements.treeActions.close();
  if (tabActionsMenu.open) tabActionsMenu.close();
  if (elements.helpDialog.open) elements.helpDialog.close();
  if (state.currentInspection) elements.cancelDecompileBtn.click();
  setMoreToolsOpen(false);
  closeSettingsDialog();
  closeProjectSettingsDialog();
  closeProjectHistoryDialog();
  closeErrorGuideDialog();
  closeAiAssistantDialog();
  if (elements.diffDialog.open) {
    elements.diffDialog.close();
  }
  if (elements.patchDirectoryDialog.open) {
    elements.patchDirectoryDialog.close();
  }
  const runtimeDialog = document.getElementById('runtimeDialog');
  if (runtimeDialog && runtimeDialog.open) {
    runtimeDialog.close();
  }
}

/**
 * 按 Esc 键优先关闭展开的顶部下拉菜单或最上层自定义弹窗。
 *
 * @returns {boolean} 已消费本次 Esc 按键时返回 true
 */
function closeTopmostOverlay() {
  if (window.jarPatchAuth && window.jarPatchAuth.closeTopmostAuthOverlay()) {
    return true;
  }
  if (!elements.moreToolsPopover.hidden) {
    setMoreToolsOpen(false);
    elements.moreToolsBtn.focus();
    return true;
  }
  const modalIds = [
    'aiAssistantDialog',
    'settingsDialog',
    'projectSettingsDialog',
    'projectHistoryDialog',
    'errorGuideDialog',
    'decompileDialog'
  ];
  for (const id of modalIds) {
    const node = elements[id];
    if (node && node.classList.contains('open')) {
      closeModalById(id);
      return true;
    }
  }
  return false;
}

function toggleSidebar() {
  const collapsed = elements.appShell.classList.toggle('sidebar-collapsed');
  const label = collapsed ? '展开项目栏' : '收起项目栏';
  elements.sidebarContent.hidden = collapsed;
  elements.sidebarQuickOpenBtn.hidden = !collapsed;
  elements.sidebarToggleBtn.setAttribute('aria-expanded', String(!collapsed));
  elements.sidebarToggleBtn.setAttribute('aria-label', label);
  elements.sidebarToggleBtn.title = label;
  setTreePanelWidth(state.treePanelWidth, false);
}

function initializeTreePanelWidth() {
  const savedWidth = Number.parseInt(localStorage.getItem(STORAGE_KEY_TREE_PANEL_WIDTH), NUMBER_PARSE_RADIX);
  const initialWidth = Number.isNaN(savedWidth) ? TREE_PANEL_DEFAULT_WIDTH : savedWidth;
  setTreePanelWidth(initialWidth, false);
}

function setTreePanelWidth(width, persist) {
  const nextWidth = clampTreePanelWidth(width);
  state.treePanelWidth = nextWidth;
  document.documentElement.style.setProperty('--tree-panel-width', `${nextWidth}px`);
  if (persist) {
    localStorage.setItem(STORAGE_KEY_TREE_PANEL_WIDTH, String(nextWidth));
  }
}

function clampTreePanelWidth(width) {
  const gridWidth = elements.contentGrid.getBoundingClientRect().width;
  const editorMinWidth = state.analysisOpen ? TREE_PANEL_EDITOR_ANALYSIS_OPEN_MIN_WIDTH : TREE_PANEL_EDITOR_MIN_WIDTH;
  const rightPanelWidth = state.analysisOpen ? ANALYSIS_PANEL_WIDTH : ANALYSIS_TOGGLE_WIDTH;
  const dynamicMaxWidth = gridWidth - editorMinWidth - rightPanelWidth - TREE_RESIZER_WIDTH;
  const maxWidth = Math.max(TREE_PANEL_MIN_WIDTH, Math.min(TREE_PANEL_MAX_WIDTH, dynamicMaxWidth));
  return Math.min(Math.max(width, TREE_PANEL_MIN_WIDTH), maxWidth);
}

function beginTreeResize(event) {
  event.preventDefault();
  elements.treeResizeHandle.classList.add('active');
  document.body.classList.add('resizing-tree');
  document.addEventListener('pointermove', resizeTreePanel);
  document.addEventListener('pointerup', endTreeResize);
}

function resizeTreePanel(event) {
  const gridRect = elements.contentGrid.getBoundingClientRect();
  setTreePanelWidth(event.clientX - gridRect.left, false);
}

function endTreeResize() {
  elements.treeResizeHandle.classList.remove('active');
  document.body.classList.remove('resizing-tree');
  document.removeEventListener('pointermove', resizeTreePanel);
  document.removeEventListener('pointerup', endTreeResize);
  setTreePanelWidth(state.treePanelWidth, true);
}

function notify(message, type = NOTICE_TYPE_INFO) {
  appendLog(message, type === NOTICE_TYPE_ERROR);
  showNotification(message, type);
}

function showNotification(message, type) {
  const item = document.createElement('div');
  item.className = `notification ${type}`;
  item.textContent = message;
  elements.notificationArea.appendChild(item);
  setTimeout(() => {
    item.classList.add('leaving');
    item.addEventListener('transitionend', () => item.remove(), { once: true });
  }, TOAST_AUTO_CLOSE_MS);
}

function appendLog(message, failed = false) {
  const time = new Date().toLocaleTimeString(CHINA_LOCALE, LOG_TIME_FORMAT_OPTIONS);
  const projectId = state.currentTask ? state.currentTask.projectId : state.currentProject?.id;
  liveLog.append(`[${time}] ${message}`, failed, projectId);
}

function formatProjectTime(value) {
  if (!value || CHINA_TIME_PATTERN.test(value)) {
    return value || '';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return new Intl.DateTimeFormat(CHINA_LOCALE, FULL_TIME_FORMAT_OPTIONS)
    .format(date)
    .replace(/\//g, '-');
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

elements.sidebarToggleBtn.addEventListener('click', toggleSidebar);
elements.sidebarQuickOpenBtn.addEventListener('click', importArchive);
elements.openArchiveBtn.addEventListener('click', importArchive);
elements.projectSearchInput.addEventListener('input', renderFilteredProjects);
elements.emptyOpenArchiveBtn.addEventListener('click', importArchive);
elements.emptyOpenRuntimeBtn.addEventListener('click', () => elements.runtimeBtn.click());
elements.themeToggleBtn.addEventListener('click', toggleTheme);
elements.moreToolsBtn.addEventListener('click', (event) => {
  event.stopPropagation();
  setMoreToolsOpen(elements.moreToolsPopover.hidden);
});
elements.moreToolsPopover.addEventListener('click', (event) => {
  if (event.target.closest('.dropdown-item')) {
    setMoreToolsOpen(false);
  }
});
document.addEventListener('click', (event) => {
  if (!elements.moreToolsPopover.hidden && !elements.moreToolsMenu.contains(event.target)) {
    setMoreToolsOpen(false);
  }
});
elements.compactFoldersBtn.addEventListener('click', toggleCompactFolders);
elements.fileTree.addEventListener('keydown', navigateFileTree);
elements.fileTree.addEventListener('focusin', event => {
  if (!event.target.matches('.tree-label')) return;
  const previous = elements.fileTree.querySelector('.tree-label[tabindex="0"]');
  if (previous) previous.tabIndex = -1;
  event.target.tabIndex = 0;
});
elements.treeActions.addEventListener('keydown', event => {
  if (event.key === 'Escape') event.stopPropagation();
  if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
  event.preventDefault();
  const buttons = [...elements.treeActions.querySelectorAll('button:not([hidden])')];
  const step = event.key === 'ArrowDown' ? 1 : -1;
  buttons[(buttons.indexOf(event.target) + step + buttons.length) % buttons.length].focus();
});
elements.collapseTreeBtn.addEventListener('click', collapseFileTree);
elements.copyFilePathBtn.addEventListener('click', event => copyCurrentFilePath(event.shiftKey));
elements.copyFileLocationBtn.addEventListener('click', () => copyCurrentFilePath(true));
elements.clearSearchBtn.addEventListener('click', clearSearchResults);
elements.searchHistoryBtn.addEventListener('click', showProjectSearchHistory);
elements.clearSearchHistoryBtn.addEventListener('click', () => {
  searchHistory.length = 0;
  updateSearchHistoryButtons();
  elements.searchInput.focus();
  notify('已清空本项目搜索历史', NOTICE_TYPE_INFO);
});
elements.searchFilterBtn.addEventListener('click', () => setSearchOptionsOpen(elements.searchOptions.hidden));
elements.searchOptions.addEventListener('input', () => resetProjectSearch(false));
elements.searchPath.addEventListener('keydown', event => {
  if (event.key !== 'Enter' || event.isComposing || event.keyCode === 229) return;
  event.preventDefault();
  void searchProject();
});
elements.resetSearchFiltersBtn.addEventListener('click', () => {
  resetSearchFilters();
  resetProjectSearch(false);
  elements.searchInput.focus();
});
elements.searchInput.addEventListener('input', () => {
  if (state.lastSearchKeyword && elements.searchInput.value.trim() !== state.lastSearchKeyword) {
    resetProjectSearch(false);
  } else {
    updateSearchClearButton();
  }
});
elements.decompileFilterInput.addEventListener('input', renderDecompileDialog);
elements.decompileSelectedOnly.addEventListener('change', renderDecompileDialog);
elements.settingsTabs.addEventListener('click', (event) => {
  const tabButton = event.target.closest('[data-settings-tab]');
  if (tabButton) {
    selectSettingsTab(tabButton.dataset.settingsTab);
  }
});
elements.projectHistoryTabs.addEventListener('click', (event) => {
  const tabButton = event.target.closest('[data-history-tab]');
  if (tabButton) {
    selectHistoryTab(tabButton.dataset.historyTab);
  }
});
elements.languageServerEnabledInput.addEventListener('change', updateSettingsTabDots);
elements.aiEnabledInput.addEventListener('change', updateSettingsTabDots);
elements.logResizeHandle.addEventListener('pointerdown', beginLogResize);
elements.clearLogBtn.addEventListener('click', () => liveLog.clear());
elements.projectHistoryContent.addEventListener('click', event => {
  const button = event.target.closest('[data-log-index]');
  if (button) openTaskLog(state.currentProjectHistory?.operations?.[Number(button.dataset.logIndex)]);
});
elements.taskLogDialog.addEventListener('keydown', event => {
  if (event.key === 'Escape') event.stopPropagation();
});
elements.toggleLogBtn.addEventListener('click', () => setLogPanelCollapsed(!state.logPanelCollapsed, true));
document.querySelectorAll('[data-close-modal]').forEach((button) => {
  button.addEventListener('click', () => closeModalById(button.dataset.closeModal));
});
document.querySelectorAll('[data-close-dialog]').forEach((button) => {
  button.addEventListener('click', () => {
    const dialog = document.getElementById(button.dataset.closeDialog);
    if (dialog && dialog.open) {
      dialog.close();
    }
  });
});
elements.findInEditorBtn.addEventListener('click', () => {
  const activeView = state.unicodePreviewOpen ? state.unicodePreviewView : elements.editor;
  activeView.showFind();
});
elements.unicodePreviewBtn.addEventListener('click', toggleUnicodePreview);
elements.unicodePreviewPrevBtn.addEventListener('click', () => navigateUnicodePreviewMatch(UNICODE_PREVIEW_STEP_PREV));
elements.unicodePreviewNextBtn.addEventListener('click', () => navigateUnicodePreviewMatch(UNICODE_PREVIEW_STEP_NEXT));
elements.unicodePreviewApplyBtn.addEventListener('click', applyUnicodeDecodeToEditor);
elements.saveBtn.addEventListener('click', saveCurrentFile);
elements.openTabsBtn.addEventListener('click', () => pickOpenTab());
elements.draftTabsBtn.addEventListener('click', () => pickOpenTab(true));
elements.closeOtherSavedTabsBtn.addEventListener('click', closeOtherSavedTabs);
elements.draftTabsBtn.closest('details').addEventListener('toggle', updateTabMenuActions);
elements.quickFixBtn.addEventListener('click', showQuickFix);
elements.organizeImportsBtn.addEventListener('click', organizeImports);
elements.aiInlineBtn.addEventListener('click', triggerAiInlineCompletion);
elements.aiAssistantBtn.addEventListener('click', openAiAssistantDialog);
elements.fileEncodingSelect.addEventListener('change', reopenCurrentFileWithEncoding);
elements.analyzeBtn.addEventListener('click', analyzeProject);
elements.diffBtn.addEventListener('click', () => openDiffDialog());
elements.compileBtn.addEventListener('click', compileProject);
elements.patchDirectoryBtn.addEventListener('click', importPatchDirectory);
elements.patchDirectoryQuery.addEventListener('input', filterPatchDirectory);
elements.patchProblemsOnly.addEventListener('change', filterPatchDirectory);
elements.resetPatchFiltersBtn.addEventListener('click', () => {
  elements.patchDirectoryQuery.value = '';
  elements.patchProblemsOnly.checked = false;
  filterPatchDirectory();
  elements.patchDirectoryQuery.focus();
});
elements.compileProblemQuery.addEventListener('input', () => filterCompileProblems());
elements.compileProblemQuery.addEventListener('keydown', event => {
  if (event.key !== 'Enter' || event.isComposing || event.keyCode === 229) return;
  event.preventDefault();
  elements.compileDiagnosticList.querySelector('button:not([hidden])')?.click();
});
elements.hideStaleProblems.addEventListener('change', () => filterCompileProblems());
elements.resetCompileFiltersBtn.addEventListener('click', () => {
  elements.compileProblemQuery.value = '';
  elements.hideStaleProblems.checked = false;
  filterCompileProblems();
  elements.compileProblemQuery.focus();
});
elements.prevCompileProblemBtn.addEventListener('click', () => stepCompileProblem(true));
elements.nextCompileProblemBtn.addEventListener('click', () => stepCompileProblem(false));
elements.copyCompileProblemsBtn.addEventListener('click', copyCompileProblems);
elements.replaceNestedArchiveBtn.addEventListener('click', () => void replaceNestedArchive());
elements.exportBtn.addEventListener('click', exportProject);
elements.revealExportFileBtn.addEventListener('click', () => handleExportResult(false));
elements.copyExportPathBtn.addEventListener('click', () => handleExportResult(true));
elements.settingsBtn.addEventListener('click', openSettingsDialog);
elements.projectSettingsBtn.addEventListener('click', openProjectSettingsDialog);
elements.projectHistoryBtn.addEventListener('click', openProjectHistoryDialog);
elements.cleanupWorkspaceBtn.addEventListener('click', cleanupCurrentWorkspace);
elements.orphanWorkspacesBtn.addEventListener('click', cleanupOrphanWorkspaces);
elements.errorGuideBtn.addEventListener('click', openErrorGuideDialog);
elements.diagnosticBtn.addEventListener('click', exportDiagnostics);
/**
 * 获取帮助手册中全部章节节点。
 *
 * @author 黄杰
 * @returns {HTMLElement[]} 章节元素列表
 */
function getHelpSections() {
  return Array.from(elements.helpContent.querySelectorAll('section[data-help-section]'));
}

/**
 * 同步左侧帮助目录的当前激活章节样式与无障碍标记。
 *
 * @author 黄杰
 * @param {string} sectionId 目标章节标识
 * @returns {void}
 */
function setActiveHelpSection(sectionId) {
  const navLinks = Array.from(elements.helpNavigation.querySelectorAll('a[href^="#"]'));
  for (const link of navLinks) {
    const targetId = link.hash.slice(HELP_HASH_PREFIX_LENGTH);
    const active = Boolean(sectionId) && targetId === sectionId && !link.hidden;
    link.classList.toggle(HELP_ACTIVE_CLASS, active);
    if (active) {
      link.setAttribute('aria-current', HELP_ARIA_CURRENT_VALUE);
      // 仅在目录项滚出左侧导航可视区域时柔和滚入，避免干扰正文阅读
      link.scrollIntoView({ block: 'nearest' });
    } else {
      link.removeAttribute('aria-current');
    }
  }
}

/**
 * 根据帮助正文当前滚动位置计算并高亮对应目录项。
 *
 * @author 黄杰
 * @returns {void}
 */
function syncActiveHelpSectionFromScroll() {
  const visibleSections = getHelpSections().filter((section) => !section.hidden);
  if (visibleSections.length === 0) {
    setActiveHelpSection('');
    return;
  }
  const container = elements.helpContent;
  const reachedBottom = container.scrollTop + container.clientHeight >= container.scrollHeight - HELP_SCROLL_BOTTOM_THRESHOLD_PX;
  // 滚到底部时直接高亮最后一个可见章节，避免末尾短章节无法被顶部阅读线触发
  if (reachedBottom) {
    setActiveHelpSection(visibleSections[visibleSections.length - 1].dataset.helpSection || '');
    return;
  }
  const containerRect = container.getBoundingClientRect();
  let activeId = visibleSections[0].dataset.helpSection || '';
  for (const section of visibleSections) {
    const topOffset = section.getBoundingClientRect().top - containerRect.top;
    if (topOffset <= HELP_SCROLL_ACTIVE_OFFSET_PX) {
      activeId = section.dataset.helpSection || activeId;
    } else {
      break;
    }
  }
  setActiveHelpSection(activeId);
}

/**
 * 通过动画帧节流同步帮助手册滚动高亮状态。
 *
 * @author 黄杰
 * @returns {void}
 */
function scheduleHelpScrollSync() {
  if (state.helpSuppressNextScrollSync) {
    state.helpSuppressNextScrollSync = false;
    return;
  }
  if (state.helpScrollSyncFrame) {
    return;
  }
  state.helpScrollSyncFrame = window.requestAnimationFrame(() => {
    state.helpScrollSyncFrame = 0;
    syncActiveHelpSectionFromScroll();
  });
}

/**
 * 按用户输入关键词筛选帮助手册章节与左侧目录分组。
 * <p>
 * 入口为搜索框输入事件或打开/重置帮助手册；按空格拆分多关键词并同时匹配
 * 章节正文与 data-help-keywords 别名，自动隐藏空分组并刷新匹配计数。
 * </p>
 *
 * @author 黄杰
 * @param {string} rawKeyword 原始搜索词
 * @returns {void}
 */
function filterHelpManual(rawKeyword) {
  const normalized = String(rawKeyword || '').trim().toLowerCase();
  const tokens = normalized ? normalized.split(/\s+/).filter(Boolean) : [];
  const sections = getHelpSections();
  const matchedIds = new Set();

  // 1. 逐章节判定是否命中全部关键词并控制显隐
  for (const section of sections) {
    const sectionId = section.dataset.helpSection || '';
    const searchableText = `${section.dataset.helpKeywords || ''} ${section.textContent || ''}`.toLowerCase();
    const matched = tokens.length === 0 || tokens.every((token) => searchableText.includes(token));
    section.hidden = !matched;
    if (matched) {
      matchedIds.add(sectionId);
    }
  }

  // 2. 同步过滤左侧目录链接，并自动隐藏无可见条目的目录分组
  const navGroups = Array.from(elements.helpNavigation.querySelectorAll('.help-nav-group'));
  for (const group of navGroups) {
    const groupLinks = Array.from(group.querySelectorAll('a[href^="#"]'));
    let visibleCount = 0;
    for (const link of groupLinks) {
      const targetId = link.hash.slice(HELP_HASH_PREFIX_LENGTH);
      const visible = matchedIds.has(targetId);
      link.hidden = !visible;
      if (visible) {
        visibleCount += 1;
      }
    }
    group.hidden = visibleCount === 0;
  }

  // 3. 更新清空按钮、匹配计数文案与空状态提示
  const hasFilter = tokens.length > 0;
  elements.helpSearchClearBtn.hidden = !hasFilter;
  elements.helpSearchEmpty.hidden = matchedIds.size > 0;
  if (hasFilter) {
    elements.helpSearchStatus.textContent = matchedIds.size > 0
      ? `${HELP_SEARCH_RESULT_PREFIX}${matchedIds.size}${HELP_SEARCH_RESULT_SUFFIX}`
      : HELP_SEARCH_EMPTY_TEXT;
    elements.helpSearchStatus.hidden = false;
  } else {
    elements.helpSearchStatus.textContent = '';
    elements.helpSearchStatus.hidden = true;
  }

  // 4. 筛选变更后回到正文顶部并高亮首个可见章节
  elements.helpContent.scrollTop = 0;
  syncActiveHelpSectionFromScroll();
}

/**
 * 打开离线帮助手册，清空筛选并定位到指定章节。
 *
 * @author 黄杰
 * @param {string} [sectionId] 帮助章节标题 ID
 * @returns {void}
 */
function openHelpDialog(sectionId) {
  elements.helpSearchInput.value = '';
  elements.helpDialog.showModal();
  filterHelpManual('');
  if (sectionId) focusHelpSection(sectionId);
}

function focusHelpSection(targetId) {
  const heading = document.getElementById(targetId);
  if (!heading) {
    return;
  }
  state.helpSuppressNextScrollSync = true;
  setActiveHelpSection(targetId);
  heading.focus({ preventScroll: true });
  heading.scrollIntoView({ block: 'start' });
  window.requestAnimationFrame(() => {
    state.helpSuppressNextScrollSync = false;
  });
}

elements.helpBtn.addEventListener('click', () => openHelpDialog());
document.querySelectorAll('[data-help-target]').forEach(button => {
  button.addEventListener('click', () => openHelpDialog(button.dataset.helpTarget));
});
elements.helpDialog.addEventListener('keydown', event => {
  // 交给原生 dialog 处理 Esc，避免工作台同时关闭下层表单。
  if (event.key === 'Escape') event.stopPropagation();
});
elements.helpNavigation.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!link || link.hidden) return;
  event.preventDefault();
  focusHelpSection(link.hash.slice(HELP_HASH_PREFIX_LENGTH));
});
elements.helpContent.addEventListener('scroll', scheduleHelpScrollSync);
elements.helpSearchInput.addEventListener('input', () => {
  filterHelpManual(elements.helpSearchInput.value);
});
elements.helpSearchClearBtn.addEventListener('click', () => {
  elements.helpSearchInput.value = '';
  filterHelpManual('');
  elements.helpSearchInput.focus();
});
elements.helpSearchResetBtn.addEventListener('click', () => {
  elements.helpSearchInput.value = '';
  filterHelpManual('');
  elements.helpSearchInput.focus();
});
elements.helpDialog.addEventListener('click', (event) => {
  if (event.target === elements.helpDialog) {
    elements.helpDialog.close();
  }
});
elements.searchBtn.addEventListener('click', searchProject);
elements.cancelTaskBtn.addEventListener('click', cancelCurrentTask);
elements.retryCompileBtn.addEventListener('click', compileProject);
elements.dismissTaskBtn.addEventListener('click', dismissTaskFailure);
elements.lastTaskLogBtn.addEventListener('click', () => openTaskLog(state.lastTaskLog));
elements.browseJdkBtn.addEventListener('click', pickJdkHomeDirectory);
elements.browseJdtLsBtn.addEventListener('click', pickJdtLsHomeDirectory);
elements.browseJdtLsJavaBtn.addEventListener('click', pickJdtLsJavaHomeDirectory);
elements.closeSettingsBtn.addEventListener('click', closeSettingsDialog);
elements.saveJdkSettingsBtn.addEventListener('click', saveJdkSettings);
elements.aiProtocolSelect.addEventListener('change', updateAiProtocolFields);
elements.browseExportDirectoryBtn.addEventListener('click', pickExportDirectory);
elements.closeProjectSettingsBtn.addEventListener('click', closeProjectSettingsDialog);
elements.saveProjectSettingsBtn.addEventListener('click', saveProjectSettings);
elements.closeErrorGuideBtn.addEventListener('click', closeErrorGuideDialog);
elements.closeAiAssistantBtn.addEventListener('click', closeAiAssistantDialog);
elements.runAiAssistantBtn.addEventListener('click', runAiAssistant);
elements.applyAiResultBtn.addEventListener('click', applyAiResult);
elements.treeResizeHandle.addEventListener('pointerdown', beginTreeResize);
elements.analysisToggleBtn.addEventListener('click', () => setAnalysisPanelOpen(!state.analysisOpen));
elements.analysisCloseBtn.addEventListener('click', () => setAnalysisPanelOpen(false));
elements.selectRecommendedBtn.addEventListener('click', () => changeVisibleJarSelection('recommended'));
elements.selectAllJarsBtn.addEventListener('click', () => changeVisibleJarSelection(true));
elements.clearJarSelectionBtn.addEventListener('click', () => changeVisibleJarSelection(false));
elements.settingsDialog.addEventListener('click', (event) => {
  if (event.target === elements.settingsDialog) {
    closeSettingsDialog();
  }
});
elements.searchInput.addEventListener('keydown', (event) => {
  if (event.isComposing || event.keyCode === 229) return;
  if (event.altKey && event.key === 'ArrowUp') {
    event.preventDefault();
    if (elements.searchHistoryBtn.disabled) notify('当前项目还没有搜索历史', NOTICE_TYPE_INFO);
    else showProjectSearchHistory();
  } else if (event.key === 'Escape' && state.searchController) {
    event.preventDefault();
    cancelProjectSearch();
  } else if (event.key === 'Enter') {
    event.preventDefault();
    void searchProject();
  } else if (event.key === 'ArrowDown') {
    const group = elements.searchResults.querySelector('details');
    const first = group?.querySelector(group.open ? 'button' : 'summary');
    if (first) {
      event.preventDefault();
      first.focus();
    }
  }
});
elements.searchResults.addEventListener('toggle', () => {
  const button = elements.searchResults.querySelector('.search-group-toggle');
  if (!button) return;
  const label = elements.searchResults.querySelector('details[open]') ? SEARCH_COLLAPSE_ALL : SEARCH_EXPAND_ALL;
  if (button.textContent !== label) button.textContent = label;
}, true);
elements.searchResults.addEventListener('keydown', (event) => {
  if (event.isComposing || event.keyCode === 229 || !['ArrowDown', 'ArrowUp'].includes(event.key)) return;
  if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey) {
    const groups = [...elements.searchResults.querySelectorAll('.search-file')];
    if (!groups.length) return;
    event.preventDefault();
    const current = groups.indexOf(event.target.closest('.search-file'));
    const backward = event.key === 'ArrowUp';
    const start = current < 0 && backward ? 0 : current;
    groups[(start + (backward ? -1 : 1) + groups.length) % groups.length].querySelector('summary').focus();
    return;
  }
  if (event.key === 'ArrowDown' && event.target.matches('.search-refine input[type="search"]')) {
    event.preventDefault();
    elements.searchResults.querySelector('summary')?.focus();
    return;
  }
  const rows = [...elements.searchResults.querySelectorAll('summary, details[open] > button')];
  const index = rows.indexOf(event.target);
  if (index < 0) return;
  event.preventDefault();
  const next = event.key === 'ArrowDown' ? Math.min(index + 1, rows.length - 1) : index - 1;
  (rows[next] || elements.searchInput).focus();
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'F4' && !event.altKey && !event.ctrlKey && !event.metaKey && !event.isComposing
      && !elements.searchInput.disabled && !workspaceOverlayOpen() && elements.searchResults.querySelector('.search-result')) {
    event.preventDefault();
    event.stopImmediatePropagation();
    stepSearchResult(event.shiftKey);
    return;
  }
  if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.code === 'KeyF'
      && !event.isComposing && event.keyCode !== 229 && !event.getModifierState('AltGraph')
      && state.currentProject && !elements.searchInput.disabled && !workspaceOverlayOpen()) {
    const view = state.unicodePreviewOpen ? state.unicodePreviewView : elements.editor;
    const keyword = view?.getProjectSearchSelection();
    if (event.altKey && (!ideaKeys.checked || !keyword)) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.repeat) return;
    setEditorFocusMode(false);
    if (keyword && keyword !== elements.searchInput.value) {
      elements.searchInput.value = keyword;
      resetProjectSearch(false);
    }
    elements.searchInput.focus();
    elements.searchInput.select();
    if (event.altKey) void searchProject();
  }
}, true);

/**
 * 初始化桌面工作台、Monaco 编辑器桥接与本地认证会话生命周期。
 * <p>
 * 登录或会话恢复成功后自动按角色同步界面权限并加载项目历史；
 * 退出或会话失效时立即清空当前工作区状态并回到登录遮罩。
 * </p>
 */
async function initializeApplication() {
  initializeTheme();
  initializeReadingOptions();
  initializeLogPanel();
  initializeCompactFolders();
  updateEditorEmptyState();
  const connection = await window.jarPatch.getBackendConnection();
  window.jarPatchApiClient.configure(connection);
  elements.editor.onOpenDefinition(jumpToLocation);
  elements.editor.onDeclarationLookup(lookupJavaDeclaration);
  elements.editor.onProblemsChanged(updateFileProblems);
  elements.editor.onMethodNavigation(jumpToAdjacentMethod);
  elements.editor.onLanguageStatus(handleLanguageStatus);
  elements.editor.onCursorChange(position => {
    updateCursorStatus(position);
    updateBookmarkButtons();
    scheduleSessionWrite();
  });
  elements.editor.setAiCompletionProvider(provideAiInlineCompletion);
  handleLanguageStatus({ state: 'idle', message: MESSAGE_LANGUAGE_SERVER_NOT_CONFIGURED });
  initializeTreePanelWidth();
  restoreWorkspaceControls();

  await window.jarPatchAuth.initialize({
    onAuthenticated: async (user) => {
      state.pinnedProjectIds = readPinnedProjects(user.id);
      applyUserRoleUi(user);
      try {
        state.developmentSettings = await window.jarPatch.getDevelopmentSettings();
        renderDevelopmentSettings(state.developmentSettings);
        updateSettingsTabDots();
      } catch (error) {
        appendLog(`读取开发能力配置失败：${error.message}`);
      }
      restoreWorkspaceControls();
      await loadProjects();
    },
    onLoggedOut: () => {
      closeAllWorkbenchOverlays();
      liveLog.clear();
      applyUserRoleUi(null);
      state.projectListRequestId++;
      state.pinnedProjectIds.clear();
      state.projectSourceLabels.clear();
      state.allProjects = [];
      elements.projectSearchInput.value = '';
      renderProjects([], false);
      resetCurrentProject();
    },
    onNotify: notify
  });
}

initializeApplication().catch((error) => {
  notify(`连接本地后端失败：${error.message}`, NOTICE_TYPE_ERROR);
});
elements.projectSettingsDialog.addEventListener('click', (event) => {
  if (event.target === elements.projectSettingsDialog) {
    closeProjectSettingsDialog();
  }
});
elements.closeProjectHistoryBtn.addEventListener('click', closeProjectHistoryDialog);
elements.projectHistoryDialog.addEventListener('click', (event) => {
  if (event.target === elements.projectHistoryDialog) {
    closeProjectHistoryDialog();
  }
});
elements.errorGuideDialog.addEventListener('click', (event) => {
  if (event.target === elements.errorGuideDialog) {
    closeErrorGuideDialog();
  }
});
elements.aiAssistantDialog.addEventListener('click', (event) => {
  if (event.target === elements.aiAssistantDialog) {
    closeAiAssistantDialog();
  }
});
elements.editor.addEventListener('input', event => {
  // 整篇替换会把全部跟踪点推到文末，沿用原行号重新挂载，普通增删则跟随模型。
  if (event.replacedDocument) renderBookmarks();
  else syncBookmarkLines();
  if (event.replacedDocument) trackRecentLocations();
  else syncRecentLocations();
  const tab = activeTab();
  rememberEditLocation(tab);
  if (tab && !state.staleCompilePaths.has(tab.path) && state.compileProblems.some(problem => problem.path === tab.path)) {
    state.staleCompilePaths.add(tab.path);
    elements.editor.setCompileMarkers(tab.model, []);
    for (const button of elements.compileDiagnosticList.children) {
      if (button.dataset.problemPath === tab.path) button.textContent += LABEL_STALE_PROBLEM;
    }
    filterCompileProblems(false);
  }
  updateDirtyIndicator();
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    if (closeTopmostOverlay()) {
      event.preventDefault();
    }
    return;
  }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
    event.preventDefault();
    if (!workspaceOverlayOpen()) {
      saveCurrentFile();
    }
  }
});
window.addEventListener('beforeunload', (event) => {
  writeEditorSession();
  if (hasDrafts()) {
    event.preventDefault();
    event.returnValue = '';
  }
});
elements.diffDialog.addEventListener('click', (event) => {
  if (event.target === elements.diffDialog) {
    elements.diffDialog.close();
  }
});
