import { CancellationError } from 'monaco-editor/esm/vs/base/common/errors.js';
import { StandaloneServices } from 'monaco-editor/esm/vs/editor/standalone/browser/standaloneServices.js';
import { IEditorWorkerService } from 'monaco-editor/esm/vs/editor/common/services/editorWorker.js';
import { MessageController } from 'monaco-editor/esm/vs/editor/contrib/message/browser/messageController.js';
import * as monaco from 'monaco-editor/esm/vs/editor/editor.api.js';
import { generateJavaMembers, memberOptions } from './java-members.js';
import { installIdeaEditing, introduceJavaVariable, prepareJavaPostfix, prepareJavaSurround, prepareJavaTemplate, registerDeclarationNavigation,
  registerMethodNavigation, validLocalName } from './idea-editing.js';
import 'monaco-editor/esm/vs/editor/contrib/rename/browser/rename.js';
import 'monaco-editor/esm/vs/editor/contrib/wordHighlighter/browser/wordHighlighter.js';
import 'monaco-editor/esm/vs/editor/contrib/find/browser/findController.js';
import 'monaco-editor/esm/vs/editor/contrib/hover/browser/hoverContribution.js';
import 'monaco-editor/esm/vs/editor/contrib/gotoSymbol/browser/goToCommands.js';
import 'monaco-editor/esm/vs/editor/contrib/gotoSymbol/browser/link/goToDefinitionAtPosition.js';
import 'monaco-editor/esm/vs/editor/contrib/suggest/browser/suggestController.js';
import 'monaco-editor/esm/vs/basic-languages/java/java.contribution.js';
import 'monaco-editor/esm/vs/basic-languages/xml/xml.contribution.js';
import 'monaco-editor/esm/vs/basic-languages/ini/ini.contribution.js';
import 'monaco-editor/esm/vs/basic-languages/yaml/yaml.contribution.js';
import 'monaco-editor/esm/vs/basic-languages/javascript/javascript.contribution.js';
import 'monaco-editor/esm/vs/basic-languages/css/css.contribution.js';

const FORMAT_TIMEOUT_MS = 45000;
const SIGNATURE_TIMEOUT_MS = 8000;
const SYMBOL_TIMEOUT_MS = 15000;
const EXPRESSION_WORKER_IDLE_MS = 30000;
const JAVA_DOCUMENT = { language: 'java', scheme: 'file' };
const RENAME_UNAVAILABLE = '请将光标放在当前文件中可重命名的 Java 符号上';
const RENAME_STALE = '文档已变化，本次重命名未应用';
const HIGHLIGHT_KINDS = new Map([
  [1, monaco.languages.DocumentHighlightKind.Text],
  [2, monaco.languages.DocumentHighlightKind.Read],
  [3, monaco.languages.DocumentHighlightKind.Write]
]);
const LANGUAGE_SERVER_OWNER = 'eclipse-jdt-ls';
const LANGUAGE_SERVER_CHANGE_DELAY_MS = 250;
const DEFAULT_LANGUAGE = 'plaintext';
const AI_CONTEXT_SIDE_CHARACTERS = 12000;
const JSON_RPC_METHOD_NOT_FOUND = -32601;
const JSON_RPC_INTERNAL_ERROR = -32603;
const LSP_TEXT_DOCUMENT_SYNC_FULL = 1;
const LSP_METHOD_KINDS = new Set([6, 9]); // LSP SymbolKind.Method、Constructor。
const MESSAGE_JAVA_INTELLIGENCE_STARTING = 'Java 智能正在启动';
const MESSAGE_JAVA_INTELLIGENCE_CONNECTED_PREFIX = 'Java 智能已连接（进程 ';
const MESSAGE_JAVA_INTELLIGENCE_CONNECTED_SUFFIX = '）';
const MESSAGE_LANGUAGE_SERVER_STOPPED = 'Java 语言服务器已停止';
const MESSAGE_LANGUAGE_SERVER_NOT_STARTED = 'Java 语言服务器尚未启动';
const MESSAGE_LANGUAGE_SERVER_REQUEST_FAILED = 'Java 语言服务器请求失败';
const MESSAGE_JAVA_COMMUNICATION_FAILED_PREFIX = 'Java 智能通信失败：';
const MESSAGE_JAVA_PROCESS_EXITED_PREFIX = 'Java 智能进程已退出：';
const MESSAGE_UNSUPPORTED_SERVER_REQUEST_PREFIX = 'JarPatch Studio 未实现服务端请求：';
const MARKER_SOURCE_JAVA = 'Java';
const UI_THEME_DARK = 'dark';
const UI_THEME_LIGHT = 'light';
const MONACO_THEME_DARK = 'jarpatch-dark';
const MONACO_THEME_LIGHT = 'jarpatch-light';
const EDITOR_TOP_BOTTOM_PADDING = 10;
const MONACO_FIND_ACTION = 'actions.find';
const UNICODE_PREVIEW_ARIA_LABEL = '中文 Unicode 转义只读预览';
const UNICODE_PREVIEW_FONT_FAMILY = '"JetBrains Mono", "Cascadia Code", "Cascadia Mono", Consolas, monospace';
const UNICODE_PREVIEW_FONT_SIZE = 13.5;
const UNICODE_PREVIEW_LINE_HEIGHT = 22;
const UNICODE_PREVIEW_TAB_SIZE = 4;
const UNICODE_PREVIEW_DECORATION_CLASS = 'unicode-preview-decoded-inline';
const UNICODE_PREVIEW_ACTIVE_DECORATION_CLASS = 'unicode-preview-decoded-active';
const UNICODE_PREVIEW_RULER_COLOR_LIGHT = '#16a34a';
const UNICODE_PREVIEW_RULER_COLOR_DARK = '#4ade80';
const UNICODE_PREVIEW_HOVER_LABEL = '已从 Unicode 转义解码为中文（只读预览，未修改原文件）';
const UNICODE_PREVIEW_NO_ACTIVE_INDEX = -1;
const UNICODE_PREVIEW_FIRST_INDEX = 0;
const UNICODE_DECODE_EDIT_SOURCE = 'jarpatch-unicode-decode';
const EDITOR_FIRST_LINE_NUMBER = 1;
const EDITOR_FIRST_COLUMN_NUMBER = 1;

let currentMonacoTheme = MONACO_THEME_DARK;

/**
 * 注册与 JarPatch Studio 工作台深浅色主题严格匹配的 Monaco 编辑器配色。
 */
function registerStudioMonacoThemes() {
  monaco.editor.defineTheme(MONACO_THEME_DARK, {
    base: 'vs-dark',
    inherit: true,
    rules: [],
    colors: {
      'editor.background': '#0d1117',
      'editor.foreground': '#e6edf3',
      'editor.lineHighlightBackground': '#151c28',
      'editor.lineHighlightBorder': '#1d2738',
      'editor.selectionBackground': '#264f78',
      'editor.inactiveSelectionBackground': '#1c3148',
      'editor.wordHighlightBackground': '#528bce42',
      'editor.wordHighlightStrongBackground': '#dc9c3659',
      'editorLineNumber.foreground': '#4f6078',
      'editorLineNumber.activeForeground': '#93c5fd',
      'editorGutter.background': '#0d1117',
      'editorWidget.background': '#161d28',
      'editorWidget.border': '#293548',
      'editorHoverWidget.background': '#161d28',
      'editorHoverWidget.border': '#33435b',
      'editorSuggestWidget.background': '#161d28',
      'editorSuggestWidget.border': '#33435b',
      'editorSuggestWidget.selectedBackground': '#1f324d',
      'editorIndentGuide.background1': '#1d2736',
      'editorIndentGuide.activeBackground1': '#364a66',
      'scrollbarSlider.background': '#47556955',
      'scrollbarSlider.hoverBackground': '#64748b88',
      'scrollbarSlider.activeBackground': '#94a3b8aa'
    }
  });
  monaco.editor.defineTheme(MONACO_THEME_LIGHT, {
    base: 'vs',
    inherit: true,
    rules: [],
    colors: {
      'editor.background': '#ffffff',
      'editor.foreground': '#0f172a',
      'editor.lineHighlightBackground': '#f4f7fc',
      'editor.lineHighlightBorder': '#e6edf7',
      'editor.selectionBackground': '#bfdbfe',
      'editor.wordHighlightBackground': '#60a5fa47',
      'editor.wordHighlightStrongBackground': '#f59e0b50',
      'editor.inactiveSelectionBackground': '#e2e8f0',
      'editorLineNumber.foreground': '#94a3b8',
      'editorLineNumber.activeForeground': '#2563eb',
      'editorGutter.background': '#ffffff',
      'editorWidget.background': '#ffffff',
      'editorWidget.border': '#d4deec',
      'editorHoverWidget.background': '#ffffff',
      'editorHoverWidget.border': '#cbd5e1',
      'editorSuggestWidget.background': '#ffffff',
      'editorSuggestWidget.border': '#cbd5e1',
      'editorSuggestWidget.selectedBackground': '#e8f0fe',
      'editorIndentGuide.background1': '#e8eef6',
      'editorIndentGuide.activeBackground1': '#bfd0e8',
      'scrollbarSlider.background': '#94a3b84d',
      'scrollbarSlider.hoverBackground': '#64748b7a',
      'scrollbarSlider.activeBackground': '#47556999'
    }
  });
}

/**
 * 同步切换所有 Monaco 编辑器实例（主编辑器、差异对比、运行时反编译）的主题。
 *
 * @param {string} mode 界面主题模式（dark 或 light）
 */
function setEditorTheme(mode) {
  currentMonacoTheme = mode === UI_THEME_LIGHT ? MONACO_THEME_LIGHT : MONACO_THEME_DARK;
  monaco.editor.setTheme(currentMonacoTheme);
}

registerStudioMonacoThemes();

self.MonacoEnvironment = {
  getWorkerUrl: () => './generated/editor-worker.js'
};

// 仅复用成功处理过单行表达式的空闲线程，不保留格式化和大纲用过的整份源码。
let idleExpressionWorker;
let expressionIdleTimer;
function releaseExpressionWorker() {
  clearTimeout(expressionIdleTimer);
  idleExpressionWorker?.terminate();
  idleExpressionWorker = null;
}

async function runSourceWorker(request, signal) {
  signal?.throwIfAborted();
  const expression = request.operation === 'javaExpression';
  let worker;
  if (expression && idleExpressionWorker) {
    clearTimeout(expressionIdleTimer);
    worker = idleExpressionWorker;
    idleExpressionWorker = null;
  } else {
    worker = new Worker('./generated/format-worker.js');
  }
  const action = request.operation ? 'Java 语法分析' : '格式化';
  let timer;
  let abort;
  try {
    const result = await new Promise((resolve, reject) => {
      if (signal) {
        abort = () => reject(signal.reason);
        signal.addEventListener('abort', abort, { once: true });
      }
      timer = setTimeout(() => reject(new Error(action + '超时，请检查文件大小或语法')),
        request.operation ? SYMBOL_TIMEOUT_MS : FORMAT_TIMEOUT_MS);
      worker.onmessage = ({ data }) => data.error ? reject(new Error(data.error)) : resolve(data.result);
      worker.onerror = event => reject(new Error(event.message || action + '后台线程加载失败'));
      worker.postMessage(request);
    });
    if (expression && !idleExpressionWorker) {
      worker.onmessage = null;
      worker.onerror = null;
      idleExpressionWorker = worker;
      expressionIdleTimer = setTimeout(releaseExpressionWorker, EXPRESSION_WORKER_IDLE_MS);
    }
    return result;
  } finally {
    if (abort) signal.removeEventListener('abort', abort);
    clearTimeout(timer);
    if (worker !== idleExpressionWorker) worker.terminate();
  }
}

// 同一版本的大纲、局部定义与引用共用解析结果。只缓存签名和坐标，不保留正文。
const navigationIndexes = new WeakMap();
function localNavigationIndex(model) {
  const version = model.getVersionId();
  const cached = navigationIndexes.get(model);
  if (cached?.version === version) return cached.pending;
  const pending = runSourceWorker({ operation: 'javaNavigation', source: model.getValue() }).then(({ methods, locals }) => {
    const byPosition = new Map();
    for (const binding of locals) {
      byPosition.set(binding.line + ':' + binding.column, binding);
      for (const ref of binding.references) byPosition.set(ref.line + ':' + ref.column, binding);
    }
    return { methods, byPosition };
  });
  navigationIndexes.set(model, { version, pending });
  pending.catch(() => {
    if (navigationIndexes.get(model)?.pending === pending) navigationIndexes.delete(model);
  });
  return pending;
}

const COMPLETION_KIND_MAP = new Map([
  [1, monaco.languages.CompletionItemKind.Text],
  [2, monaco.languages.CompletionItemKind.Method],
  [3, monaco.languages.CompletionItemKind.Function],
  [4, monaco.languages.CompletionItemKind.Constructor],
  [5, monaco.languages.CompletionItemKind.Field],
  [6, monaco.languages.CompletionItemKind.Variable],
  [7, monaco.languages.CompletionItemKind.Class],
  [8, monaco.languages.CompletionItemKind.Interface],
  [9, monaco.languages.CompletionItemKind.Module],
  [10, monaco.languages.CompletionItemKind.Property],
  [11, monaco.languages.CompletionItemKind.Unit],
  [12, monaco.languages.CompletionItemKind.Value],
  [13, monaco.languages.CompletionItemKind.Enum],
  [14, monaco.languages.CompletionItemKind.Keyword],
  [15, monaco.languages.CompletionItemKind.Snippet],
  [16, monaco.languages.CompletionItemKind.Color],
  [17, monaco.languages.CompletionItemKind.File],
  [18, monaco.languages.CompletionItemKind.Reference],
  [19, monaco.languages.CompletionItemKind.Folder],
  [20, monaco.languages.CompletionItemKind.EnumMember],
  [21, monaco.languages.CompletionItemKind.Constant],
  [22, monaco.languages.CompletionItemKind.Struct],
  [23, monaco.languages.CompletionItemKind.Event],
  [24, monaco.languages.CompletionItemKind.Operator],
  [25, monaco.languages.CompletionItemKind.TypeParameter]
]);

const MARKER_SEVERITY_MAP = new Map([
  [1, monaco.MarkerSeverity.Error],
  [2, monaco.MarkerSeverity.Warning],
  [3, monaco.MarkerSeverity.Info],
  [4, monaco.MarkerSeverity.Hint]
]);

/**
 * 维护渲染进程与 Eclipse JDT LS 之间的 JSON-RPC 会话。
 *
 * Electron 主进程只负责启动进程和转发标准 LSP 帧；本类负责协议初始化、文档同步、
 * 诊断落到 Monaco marker，以及补全、悬浮、跳转、代码操作和格式化能力注册。
 */
class JavaLanguageClient {
  /**
   * 创建 Java LSP 客户端。
   *
   * @param {MonacoEditorFacade} facade Monaco 编辑器门面
   * @param {(status: object) => void} statusListener 状态回调
   */
  constructor(facade, statusListener) {
    this.facade = facade;
    this.statusListener = statusListener;
    this.nextRequestId = 1;
    this.pendingRequests = new Map();
    this.disposables = [];
    this.project = null;
    this.rootUri = null;
    this.started = false;
    this.initialized = false;
    this.stopping = false;
    this.changeTimer = null;
    this.documentVersion = 0;
    this.documentUri = null;
    this.unsubscribe = window.jarPatch.onLanguageServerMessage((message) => this.handleMessage(message));
  }

  /**
   * 启动项目专属语言服务器并完成 LSP initialize 握手。
   *
   * @param {object} project 当前项目
   * @returns {Promise<void>} 初始化完成后结束
   */
  async start(project) {
    await this.stop();
    this.project = project;
    this.statusListener({ state: 'starting', message: MESSAGE_JAVA_INTELLIGENCE_STARTING });
    const launch = await window.jarPatch.startLanguageServer({
      projectId: project.id,
      workspacePath: project.workspacePath
    });
    this.started = true;
    try {
      this.rootUri = monaco.Uri.file(project.workspacePath).toString();
      const result = await this.request('initialize', this.createInitializeParams());
      this.serverCapabilities = result && result.capabilities ? result.capabilities : {};
      this.notify('initialized', {});
      this.notify('workspace/didChangeConfiguration', { settings: this.createJavaSettings() });
      this.initialized = true;
      this.registerProviders();
      if (this.facade.model) {
        this.openDocument(this.facade.model);
      }
      this.statusListener({
        state: 'ready',
        message: `${MESSAGE_JAVA_INTELLIGENCE_CONNECTED_PREFIX}${launch.processId}${MESSAGE_JAVA_INTELLIGENCE_CONNECTED_SUFFIX}`
      });
    } catch (error) {
      // 初始化失败时立即回收本次精确启动的进程，避免残留 JDT LS 占用工作区。
      await this.stop();
      throw error;
    }
  }

  /**
   * 关闭当前文档并停止语言服务器进程。
   *
   * @returns {Promise<void>} 清理完成后结束
   */
  async stop() {
    this.stopping = true;
    try {
      this.closeDocument();
      for (const disposable of this.disposables.splice(0)) {
        disposable.dispose();
      }
      monaco.editor.removeAllMarkers(LANGUAGE_SERVER_OWNER);
      if (this.started) {
        try {
          // 先按 LSP 协议有序退出；即使服务端拒绝响应，也必须停止精确子进程。
          if (this.initialized) {
            await this.request('shutdown', null);
            this.notify('exit');
          }
        } finally {
          await window.jarPatch.stopLanguageServer();
        }
      }
    } finally {
      this.started = false;
      this.initialized = false;
      this.project = null;
      this.rootUri = null;
      for (const pending of this.pendingRequests.values()) {
        pending.reject(new Error(MESSAGE_LANGUAGE_SERVER_STOPPED));
      }
      this.pendingRequests.clear();
      this.stopping = false;
    }
  }

  /**
   * 释放长期注册的 Electron 消息监听。
   */
  dispose() {
    this.stop().catch((error) => this.statusListener({ state: 'error', message: error.message }));
    if (this.unsubscribe) {
      this.unsubscribe();
      this.unsubscribe = null;
    }
  }

  /** 结束当前语言服务文档会话，取消待发送的旧模型变更。 */
  closeDocument() {
    clearTimeout(this.changeTimer);
    this.changeTimer = null;
    if (this.documentUri && this.initialized) {
      this.notify('textDocument/didClose', { textDocument: { uri: this.documentUri } });
    }
    this.documentUri = null;
  }

  /**
   * 为当前 Monaco 模型发送 didOpen，并关闭上一个文档。
   *
   * @param {monaco.editor.ITextModel} model 当前模型
   */
  openDocument(model) {
    if (!this.initialized) {
      return;
    }
    const nextUri = model.uri.toString();
    if (this.documentUri === nextUri) {
      this.syncDocumentChange(model);
      return;
    }
    this.closeDocument();
    this.documentUri = nextUri;
    this.documentVersion = model.getVersionId();
    this.notify('textDocument/didOpen', {
      textDocument: {
        uri: nextUri,
        languageId: model.getLanguageId(),
        version: this.documentVersion,
        text: model.getValue()
      }
    });
  }

  /**
   * 以固定防抖窗口发送完整文档变更，避免每个按键都占用语言服务器队列。
   *
   * @param {monaco.editor.ITextModel} model 已变化模型
   */
  scheduleDocumentChange(model) {
    if (!this.initialized || model.uri.toString() !== this.documentUri) {
      return;
    }
    clearTimeout(this.changeTimer);
    this.changeTimer = setTimeout(() => {
      this.changeTimer = null;
      this.syncDocumentChange(model);
    }, LANGUAGE_SERVER_CHANGE_DELAY_MS);
  }

  /**
   * 发送当前模型的新版本，确保语义补全读取到尚在防抖窗口内的输入。
   * @param {monaco.editor.ITextModel} model 当前模型
   * @returns {Promise<void>|undefined} 变更写入语言服务器的结果
   */
  syncDocumentChange(model) {
    const uri = model.uri.toString();
    if (!this.initialized || model !== this.facade.model || uri !== this.documentUri) {
      return;
    }
    const version = model.getVersionId();
    if (version === this.documentVersion) {
      return;
    }
    clearTimeout(this.changeTimer);
    this.changeTimer = null;
    this.documentVersion = version;
    return this.notify('textDocument/didChange', {
      textDocument: { uri, version },
      contentChanges: [{ text: model.getValue() }]
    });
  }

  /**
   * 通知语言服务器当前文档已经由 JarPatch Studio 原子保存。
   */
  didSave() {
    if (!this.initialized || !this.documentUri || !this.facade.model) {
      return;
    }
    this.notify('textDocument/didSave', {
      textDocument: { uri: this.documentUri },
      text: this.facade.model.getValue()
    });
  }

  /**
   * 请求 JDT LS 生成并应用 source.organizeImports 编辑。
   *
   * @returns {Promise<boolean>} 是否应用了 import 编辑
   */
  async organizeImports() {
    if (!this.initialized || !this.facade.model || this.facade.model.getLanguageId() !== 'java') {
      return false;
    }
    const actions = await this.request('textDocument/codeAction', {
      textDocument: { uri: this.facade.model.uri.toString() },
      range: toLspRange(this.facade.editor.getSelection()),
      context: { diagnostics: [], only: ['source.organizeImports'] }
    });
    for (const action of actions || []) {
      if (action.edit && this.applyWorkspaceEdit(action.edit)) {
        return true;
      }
    }
    return false;
  }

  /**
   * 判断指定模型是否为当前主编辑器向 JDT LS 打开的真实文档模型。
   * 避免只读中文预览、差异视图和运行时在线反编译等内存模型向语言服务器发送无效请求。
   *
   * @param {monaco.editor.ITextModel} model 待校验模型
   * @returns {boolean} 属于当前受管主文档模型时返回 true
   */
  isManagedDocumentModel(model) {
    return Boolean(this.initialized && model && model === this.facade.model && model.uri.toString() === this.documentUri);
  }

  // 请求前刷新草稿，返回时再次检查文档和版本，防止旧位置被应用到新代码。
  async requestSymbol(model, position, token, method, params = {}) {
    const version = model.getVersionId();
    const session = this.serverCapabilities;
    const current = () => !token.isCancellationRequested && !model.isDisposed() && !this.stopping
      && session === this.serverCapabilities && !this.facade.hidden
      && this.isManagedDocumentModel(model) && version === model.getVersionId();
    if (!current()) return;
    await this.syncDocumentChange(model);
    if (!current()) return;
    const result = await this.request(method, {
      textDocument: { uri: model.uri.toString() }, position: toLspPosition(position), ...params
    }, SYMBOL_TIMEOUT_MS);
    if (current()) return result;
  }

  registerSymbolProviders() {
    if (this.serverCapabilities.documentHighlightProvider) {
      this.disposables.push(monaco.languages.registerDocumentHighlightProvider(JAVA_DOCUMENT, {
        provideDocumentHighlights: async (model, position, token) => {
          const highlights = await this.requestSymbol(model, position, token, 'textDocument/documentHighlight');
          return highlights?.map(item => ({
            range: toMonacoRange(item.range),
            kind: HIGHLIGHT_KINDS.get(item.kind) ?? monaco.languages.DocumentHighlightKind.Text
          }));
        }
      }));
    }
    const rename = this.serverCapabilities.renameProvider;
    if (!rename) return;
    this.disposables.push(monaco.languages.registerRenameProvider(JAVA_DOCUMENT, {
      resolveRenameLocation: async (model, position, token) => {
        if (!this.facade.canRename() || !this.isManagedDocumentModel(model)) return { rejectReason: RENAME_UNAVAILABLE };
        try {
          if (rename.prepareProvider) {
            const target = await this.requestSymbol(model, position, token, 'textDocument/prepareRename');
            if (token.isCancellationRequested) throw new CancellationError();
            if (!target || !this.facade.canRename()) return { rejectReason: RENAME_UNAVAILABLE };
            if (!target.defaultBehavior) {
              const range = monaco.Range.lift(toMonacoRange(target.range || target));
              return { range, text: target.placeholder ?? model.getValueInRange(range) };
            }
          }
          const word = model.getWordAtPosition(position);
          if (!word) return { rejectReason: RENAME_UNAVAILABLE };
          return { text: word.word, range: new monaco.Range(position.lineNumber, word.startColumn,
            position.lineNumber, word.endColumn) };
        } catch (error) {
          if (token.isCancellationRequested) throw new CancellationError();
          return { rejectReason: '无法开始重命名：' + error.message };
        }
      },
      provideRenameEdits: async (model, position, newName, token) => {
        const version = model.getVersionId();
        try {
          if (!this.facade.canRename()) throw new Error(RENAME_STALE);
          const result = await this.requestSymbol(model, position, token, 'textDocument/rename', { newName });
          if (token.isCancellationRequested || !this.isManagedDocumentModel(model)) return;
          if (!this.facade.canRename() || version !== model.getVersionId()) throw new Error(RENAME_STALE);
          return currentFileRename(result, model, version);
        } catch (error) {
          if (token.isCancellationRequested || !this.isManagedDocumentModel(model) || this.facade.hidden) return;
          // 独立版 Monaco 默认只把提交阶段的拒绝原因写到控制台，原位提示用户。
          MessageController.get(this.facade.editor).showMessage(error.message, position);
          return { edits: [], rejectReason: error.message };
        }
      }
    }));
  }

  async formattingEdits(model, options) {
    if (!this.isManagedDocumentModel(model)) return [];
    const version = model.getVersionId();
    await this.syncDocumentChange(model);
    const edits = await this.request('textDocument/formatting', {
      textDocument: { uri: model.uri.toString() },
      options: { tabSize: options.tabSize, insertSpaces: options.insertSpaces }
    }, FORMAT_TIMEOUT_MS);
    if (!this.isManagedDocumentModel(model) || version !== model.getVersionId()) return [];
    return (edits || []).map(toMonacoTextEdit);
  }

  /**
   * 注册当前语言服务器会话对应的 Monaco 语义能力。
   */
  registerProviders() {
    this.registerSymbolProviders();
    const signatureHelp = this.serverCapabilities.signatureHelpProvider;
    if (signatureHelp) {
      this.disposables.push(monaco.languages.registerSignatureHelpProvider('java', {
        signatureHelpTriggerCharacters: signatureHelp.triggerCharacters || ['(', ','],
        signatureHelpRetriggerCharacters: signatureHelp.retriggerCharacters || [')'],
        provideSignatureHelp: async (model, position, token, context) => {
          const version = model.getVersionId();
          const current = () => !token.isCancellationRequested && this.isManagedDocumentModel(model)
            && !model.isDisposed() && model.getVersionId() === version;
          if (!current()) return null;
          await this.syncDocumentChange(model);
          if (!current()) return null;
          const response = await this.request('textDocument/signatureHelp', {
            textDocument: { uri: model.uri.toString() },
            position: toLspPosition(position),
            context: {
              triggerKind: context.triggerKind,
              triggerCharacter: context.triggerCharacter,
              isRetrigger: context.isRetrigger
            }
          }, SIGNATURE_TIMEOUT_MS);
          if (!current() || !response?.signatures?.length) return null;
          const signatures = response.signatures.map(signature => ({
            ...signature,
            documentation: toMonacoDocumentation(signature.documentation),
            parameters: (signature.parameters || []).map(parameter => ({
              ...parameter, documentation: toMonacoDocumentation(parameter.documentation)
            }))
          }));
          const activeSignature = signatures[response.activeSignature] ? response.activeSignature : 0;
          const activeParameter = signatures[activeSignature].activeParameter ?? response.activeParameter ?? 0;
          return { value: { signatures, activeSignature, activeParameter }, dispose() {} };
        }
      }));
    }

    this.disposables.push(monaco.languages.registerCompletionItemProvider('java', {
      triggerCharacters: ['.', '@', '#'],
      provideCompletionItems: async (model, position, context, token) => {
        if (!this.isManagedDocumentModel(model)) {
          return { suggestions: [] };
        }
        await this.syncDocumentChange(model);
        if (token.isCancellationRequested || !this.isManagedDocumentModel(model)) {
          return { suggestions: [] };
        }
        const response = await this.request('textDocument/completion', {
          textDocument: { uri: model.uri.toString() },
          position: toLspPosition(position),
          // Monaco 的触发类型从 0 开始，LSP 从 1 开始。
          context: { triggerKind: context.triggerKind + 1, triggerCharacter: context.triggerCharacter }
        });
        if (token.isCancellationRequested || !this.isManagedDocumentModel(model)) return { suggestions: [] };
        const items = Array.isArray(response) ? response : (response && response.items) || [];
        return {
          suggestions: items.map((item) => toMonacoCompletion(item, model, position)),
          incomplete: response?.isIncomplete === true
        };
      },
      resolveCompletionItem: async (item, token) => {
        const { model, position } = item._origin;
        if (!item._lspItem || token.isCancellationRequested || !this.isManagedDocumentModel(model)) {
          return item;
        }
        const resolved = await this.request('completionItem/resolve', item._lspItem);
        if (token.isCancellationRequested || !this.isManagedDocumentModel(model)) return item;
        return Object.assign(item, toMonacoCompletion(resolved, model, position));
      }
    }));

    this.disposables.push(monaco.languages.registerHoverProvider('java', {
      provideHover: async (model, position) => {
        if (!this.isManagedDocumentModel(model)) {
          return null;
        }
        const hover = await this.request('textDocument/hover', {
          textDocument: { uri: model.uri.toString() },
          position: toLspPosition(position)
        });
        return hover ? {
          range: hover.range ? toMonacoRange(hover.range) : undefined,
          contents: toMarkdownContents(hover.contents)
        } : null;
      }
    }));

    if (this.serverCapabilities.definitionProvider) {
      this.disposables.push(monaco.languages.registerDefinitionProvider(JAVA_DOCUMENT, {
        provideDefinition: async (model, position, token) => {
          const definitions = await this.requestSymbol(model, position, token, 'textDocument/definition');
          const values = definitions ? (Array.isArray(definitions) ? definitions : [definitions]) : [];
          return values.map((definition) => ({
            uri: monaco.Uri.parse(definition.targetUri || definition.uri),
            range: toMonacoRange(definition.targetSelectionRange || definition.targetRange || definition.range)
          }));
        }
      }));
    }

    this.disposables.push(monaco.languages.registerCodeActionProvider('java', {
      provideCodeActions: async (model, range, context) => {
        if (!this.isManagedDocumentModel(model)) {
          return { actions: [], dispose() {} };
        }
        const actions = await this.request('textDocument/codeAction', {
          textDocument: { uri: model.uri.toString() },
          range: toLspRange(range),
          context: { diagnostics: context.markers.map(toLspDiagnostic) }
        });
        return {
          actions: (actions || []).filter((action) => action.edit).map((action) => ({
            title: action.title,
            kind: action.kind,
            isPreferred: action.isPreferred,
            diagnostics: context.markers,
            edit: toMonacoWorkspaceEdit(action.edit)
          })),
          dispose() {}
        };
      }
    }, { providedCodeActionKinds: ['quickfix', 'source.organizeImports'] }));

    this.disposables.push(monaco.languages.registerDocumentFormattingEditProvider('java', {
      provideDocumentFormattingEdits: (model, options) => this.formattingEdits(model, options)
    }));
  }

  /**
   * 构造 JDT LS 初始化参数与客户端能力声明。
   *
   * @returns {object} initialize 请求参数
   */
  createInitializeParams() {
    return {
      processId: null,
      clientInfo: { name: 'JarPatch Studio', version: '0.1.0' },
      rootUri: this.rootUri,
      workspaceFolders: [{ uri: this.rootUri, name: this.project.name }],
      capabilities: {
        workspace: {
          applyEdit: true,
          configuration: true,
          workspaceFolders: true,
          workspaceEdit: { documentChanges: true, resourceOperations: [] }
        },
        textDocument: {
          synchronization: { dynamicRegistration: true, didSave: true },
          completion: {
            dynamicRegistration: true,
            completionItem: {
              snippetSupport: true,
              documentationFormat: ['markdown', 'plaintext'],
              resolveSupport: { properties: ['documentation', 'detail', 'additionalTextEdits'] }
            }
          },
          hover: { contentFormat: ['markdown', 'plaintext'] },
          signatureHelp: {
            contextSupport: true,
            signatureInformation: {
              documentationFormat: ['markdown', 'plaintext'],
              parameterInformation: { labelOffsetSupport: true },
              activeParameterSupport: true
            }
          },
          definition: { linkSupport: true },
          rename: { prepareSupport: true },
          documentHighlight: {},
          references: {},
          implementation: { linkSupport: true },
          documentSymbol: { hierarchicalDocumentSymbolSupport: true },
          codeAction: {
            codeActionLiteralSupport: {
              codeActionKind: { valueSet: ['quickfix', 'refactor', 'source', 'source.organizeImports'] }
            }
          },
          publishDiagnostics: {
            relatedInformation: true,
            tagSupport: { valueSet: [1, 2] },
            versionSupport: true
          }
        }
      },
      initializationOptions: {
        bundles: [],
        settings: this.createJavaSettings()
      },
      trace: 'off'
    };
  }

  /**
   * 返回适配 JarPatch 工作区目录结构的 JDT LS 设置。
   *
   * @returns {object} Java 语言服务器设置
   */
  createJavaSettings() {
    return {
      java: {
        project: {
          sourcePaths: ['sources'],
          outputPath: 'compiled',
          referencedLibraries: ['extracted/**/*.jar']
        },
        completion: { importOrder: ['java', 'javax', 'org', 'com'] },
        errors: { incompleteClasspath: { severity: 'warning' } },
        format: { enabled: true },
        signatureHelp: { enabled: true }
      }
    };
  }

  /**
   * 发送 JSON-RPC 请求并等待对应响应。
   *
   * @param {string} method LSP 方法
   * @param {object|null} params 请求参数
   * @param {number} timeoutMs 可选响应时限，超时后释放待处理请求
   * @returns {Promise<any>} 服务端结果
   */
  request(method, params, timeoutMs = 0) {
    if (!this.started && method !== 'initialize') {
      return Promise.reject(new Error(MESSAGE_LANGUAGE_SERVER_NOT_STARTED));
    }
    const id = this.nextRequestId++;
    let timer;
    return new Promise((resolve, reject) => {
      if (timeoutMs > 0) {
        timer = setTimeout(() => {
          this.pendingRequests.delete(id);
          reject(new Error('Java 语言服务器请求超时：' + method));
        }, timeoutMs);
      }
      this.pendingRequests.set(id, { resolve, reject });
      window.jarPatch.sendLanguageServerMessage({ jsonrpc: '2.0', id, method, params }).catch((error) => {
        this.pendingRequests.delete(id);
        reject(error);
      });
    }).finally(() => clearTimeout(timer));
  }

  /**
   * 发送无需响应的 JSON-RPC 通知。
   *
   * @param {string} method LSP 方法
   * @param {object|null} params 通知参数
   */
  notify(method, params) {
    if (!this.started) {
      return;
    }
    const message = { jsonrpc: '2.0', method };
    if (params !== undefined) {
      message.params = params;
    }
    return window.jarPatch.sendLanguageServerMessage(message).catch((error) => {
      this.statusListener({ state: 'error', message: `${MESSAGE_JAVA_COMMUNICATION_FAILED_PREFIX}${error.message}` });
    });
  }

  /**
   * 分派语言服务器响应、请求和通知。
   *
   * @param {object} message JSON-RPC 消息
   */
  async handleMessage(message) {
    if (Object.prototype.hasOwnProperty.call(message, 'id') && !message.method) {
      const pending = this.pendingRequests.get(message.id);
      if (!pending) {
        return;
      }
      this.pendingRequests.delete(message.id);
      if (message.error) {
        pending.reject(new Error(message.error.message || MESSAGE_LANGUAGE_SERVER_REQUEST_FAILED));
      } else {
        pending.resolve(message.result);
      }
      return;
    }
    if (message.method === 'textDocument/publishDiagnostics') {
      this.publishDiagnostics(message.params);
      return;
    }
    if (message.method === 'jarpatch/languageServerExit') {
      this.started = false;
      this.initialized = false;
      if (!this.stopping) {
        this.statusListener({ state: 'error', message: `${MESSAGE_JAVA_PROCESS_EXITED_PREFIX}${message.params.code}` });
      }
      return;
    }
    if (Object.prototype.hasOwnProperty.call(message, 'id') && message.method) {
      await this.handleServerRequest(message);
    }
  }

  /**
   * 处理 JDT LS 主动发给客户端的标准请求。
   *
   * @param {object} message JSON-RPC 请求
   */
  async handleServerRequest(message) {
    try {
      let result;
      switch (message.method) {
        case 'workspace/configuration':
          result = (message.params.items || []).map((item) => this.configurationForSection(item.section));
          break;
        case 'workspace/workspaceFolders':
          result = [{ uri: this.rootUri, name: this.project.name }];
          break;
        case 'workspace/applyEdit':
          result = { applied: this.applyWorkspaceEdit(message.params.edit) };
          break;
        case 'client/registerCapability':
        case 'client/unregisterCapability':
        case 'window/workDoneProgress/create':
        case 'window/showMessageRequest':
          result = null;
          break;
        default:
          this.respond(message.id, null, {
            code: JSON_RPC_METHOD_NOT_FOUND,
            message: `${MESSAGE_UNSUPPORTED_SERVER_REQUEST_PREFIX}${message.method}`
          });
          return;
      }
      this.respond(message.id, result);
    } catch (error) {
      this.respond(message.id, null, { code: JSON_RPC_INTERNAL_ERROR, message: error.message });
    }
  }

  /**
   * 按 workspace/configuration 的 section 返回对应配置对象。
   *
   * @param {string|undefined} section 配置节
   * @returns {object|null} 配置值
   */
  configurationForSection(section) {
    const settings = this.createJavaSettings();
    if (!section) {
      return settings;
    }
    return section.split('.').reduce((value, key) => value && value[key], settings) || null;
  }

  /**
   * 向语言服务器返回 JSON-RPC 结果或错误。
   *
   * @param {number|string} id 请求 ID
   * @param {any} result 响应结果
   * @param {object|null} error 错误对象
   */
  respond(id, result, error = null) {
    const response = { jsonrpc: '2.0', id };
    if (error) {
      response.error = error;
    } else {
      response.result = result;
    }
    window.jarPatch.sendLanguageServerMessage(response).catch((sendError) => {
      this.statusListener({ state: 'error', message: `${MESSAGE_JAVA_COMMUNICATION_FAILED_PREFIX}${sendError.message}` });
    });
  }

  /**
   * 仅更新对应版本的模型标记。当前文件的问题数量由编辑器按 URI 统计。
   *
   * @param {object} params publishDiagnostics 参数
   */
  publishDiagnostics(params) {
    const model = monaco.editor.getModel(monaco.Uri.parse(params.uri));
    if (!model || !this.initialized || this.stopping ||
        (params.version != null && params.version !== model.getVersionId())) {
      return;
    }
    const markers = (params.diagnostics || []).map((diagnostic) => ({
      ...toMonacoRange(diagnostic.range),
      severity: MARKER_SEVERITY_MAP.get(diagnostic.severity) || monaco.MarkerSeverity.Info,
      message: diagnostic.message,
      source: diagnostic.source || MARKER_SOURCE_JAVA,
      code: diagnostic.code == null ? undefined : String(diagnostic.code),
      tags: diagnostic.tags
    }));
    monaco.editor.setModelMarkers(model, LANGUAGE_SERVER_OWNER, markers);
  }

  /**
   * 应用仅涉及当前已打开模型的 WorkspaceEdit。
   *
   * 未打开文件不会被静默写盘；这类编辑返回未应用，由用户显式打开文件后再操作。
   *
   * @param {object} workspaceEdit LSP WorkspaceEdit
   * @returns {boolean} 是否完整应用
   */
  applyWorkspaceEdit(workspaceEdit) {
    const groups = collectWorkspaceTextEdits(workspaceEdit);
    if (!groups.length) {
      return false;
    }
    for (const group of groups) {
      const model = monaco.editor.getModel(monaco.Uri.parse(group.uri));
      if (model !== this.facade.model || !model) {
        return false;
      }
    }
    for (const group of groups) {
      const model = monaco.editor.getModel(monaco.Uri.parse(group.uri));
      model.pushEditOperations([], group.edits.map((edit) => ({
        range: toMonacoRange(edit.range),
        text: edit.newText,
        forceMoveMarkers: true
      })), () => null);
    }
    return true;
  }
}

// 快捷键只带入短选区，避免误选整行压缩资源时把大段内容放进搜索框。
const PROJECT_SEARCH_SELECTION_MAX_LENGTH = 256;

function focusedSearchSelection(editor) {
  if (!editor.hasTextFocus()) return '';
  const selections = editor.getSelections();
  if (selections?.length !== 1) return '';
  const [selection] = selections;
  if (selection.startLineNumber !== selection.endLineNumber ||
      selection.endColumn - selection.startColumn > PROJECT_SEARCH_SELECTION_MAX_LENGTH) return '';
  return editor.getModel().getValueInRange(selection).trim();
}

function showEditorFind(editor) {
  if (!editor.getModel()) {
    return;
  }
  editor.focus();
  return editor.getAction(MONACO_FIND_ACTION).run();
}

/**
 * 用 Monaco 替代原 textarea，同时保留 renderer.js 已依赖的 value、disabled、focus 等接口。
 */
class MonacoEditorFacade {
  /**
   * 创建编辑器门面。
   *
   * @param {HTMLElement} container 编辑器容器
   */
  constructor(container) {
    this.container = container;
    this.model = null;
    this.readOnly = true;
    this.inputListeners = new Set();
    this.statusListener = () => {};
    this.cursorListener = () => {};
    this.aiCompletionProvider = null;
    this.programmaticChange = false;
    this.editor = monaco.editor.create(container, {
      theme: currentMonacoTheme,
      language: DEFAULT_LANGUAGE,
      automaticLayout: true,
      readOnly: true,
      fontFamily: '"JetBrains Mono", "Cascadia Code", "Cascadia Mono", Consolas, monospace',
      fontSize: 13.5,
      lineHeight: 22,
      padding: { top: EDITOR_TOP_BOTTOM_PADDING, bottom: EDITOR_TOP_BOTTOM_PADDING },
      minimap: { enabled: true },
      bracketPairColorization: { enabled: true },
      guides: { bracketPairs: true, indentation: true },
      glyphMargin: true,
      folding: true,
      formatOnPaste: true,
      formatOnType: true,
      quickSuggestions: { other: true, comments: false, strings: false },
      suggestOnTriggerCharacters: true,
      inlineSuggest: { enabled: true },
      renderValidationDecorations: 'on',
      renderLineHighlight: 'all',
      roundedSelection: true,
      cursorBlinking: 'smooth',
      scrollBeyondLastLine: false,
      smoothScrolling: true,
      tabSize: 4,
      insertSpaces: true,
      wordWrap: 'off'
    });
    this.languageClient = new JavaLanguageClient(this, (status) => this.statusListener(status));
    this.ideaKeymap = installIdeaEditing(this);
    this.bookmarkMarks = this.editor.createDecorationsCollection();
    this.recentMarks = this.editor.createDecorationsCollection();
    this.editor.onDidChangeModelContent(event => this.handleModelContentChanged(event));
    this.editor.onDidChangeCursorPosition((event) => {
      if (event && event.position) {
        this.cursorListener({ lineNumber: event.position.lineNumber, column: event.position.column });
      }
    });
    this.editor.addCommand(monaco.KeyMod.Alt | monaco.KeyCode.Backslash, () => this.triggerAiCompletion());
    this.registerAiInlineProvider();
  }

  /**
   * 打开带真实文件 URI 的模型，使语言服务器能够解析项目和自动 import。
   *
   * @param {object} document 文件内容、绝对路径和语言
   */
  openDocument(document) {
    const uri = monaco.Uri.file(document.absolutePath);
    let nextModel = document.model || monaco.editor.getModel(uri);
    this.programmaticChange = true;
    try {
      if (nextModel && !document.model) {
        nextModel.setValue(document.content);
        monaco.editor.setModelLanguage(nextModel, document.language || detectLanguage(document.path));
      } else if (!nextModel) {
        nextModel = monaco.editor.createModel(
          document.content,
          document.language || detectLanguage(document.path),
          uri
        );
      }
      this.model = nextModel;
      this.editor.setModel(nextModel);
      if (document.viewState) {
        this.editor.restoreViewState(document.viewState);
      }
    } finally {
      this.programmaticChange = false;
    }
    this.languageClient.openDocument(nextModel);
    const position = this.editor.getPosition();
    if (position) {
      this.cursorListener({ lineNumber: position.lineNumber, column: position.column });
    }
  }

  /**
   * 关闭当前文件模型并清空编辑区。
   */
  closeDocument() {
    releaseExpressionWorker();
    this.languageClient.closeDocument();
    if (this.model) {
      this.model.dispose();
      this.model = null;
    }
    this.editor.setModel(null);
    monaco.editor.removeAllMarkers(LANGUAGE_SERVER_OWNER);
    this.cursorListener(null);
  }

  /**
   * 启动当前项目的 Java 语言服务器。
   *
   * @param {object} project 当前项目
   * @returns {Promise<void>} 初始化完成后结束
   */
  startLanguageServer(project) {
    return this.languageClient.start(project);
  }

  /**
   * 停止当前 Java 语言服务器。
   *
   * @returns {Promise<void>} 停止完成后结束
   */
  stopLanguageServer() {
    return this.languageClient.stop();
  }

  /**
   * 注册 Java 智能状态监听。
   *
   * @param {(status: object) => void} listener 状态监听器
   */
  onLanguageStatus(listener) {
    this.statusListener = listener;
  }

  /**
   * 注册编辑器光标行列变化监听，供底部 IDE 状态栏实时展示。
   *
   * @param {(position: {lineNumber: number, column: number}|null) => void} listener 光标监听器
   */
  onCursorChange(listener) {
    this.cursorListener = typeof listener === 'function' ? listener : () => {};
  }

  /**
   * 获取当前文档的 Monaco 语言标识。
   *
   * @returns {string} 语言标识
   */
  getLanguageId() {
    return this.model ? this.model.getLanguageId() : DEFAULT_LANGUAGE;
  }

  async localBinding(position = this.editor.getPosition()) {
    const model = this.model;
    if (!model || !position || model.getLanguageId() !== 'java') return null;
    const word = model.getWordAtPosition(position);
    if (!word) return null;
    const version = model.getVersionId();
    const { byPosition } = await localNavigationIndex(model);
    if (this.model !== model || model.isDisposed() || model.getVersionId() !== version) {
      throw new Error('源码已变化，请重新查找');
    }
    return byPosition.get(position.lineNumber + ':' + word.startColumn) || null;
  }

  hasWorkspaceReferences() {
    const client = this.languageClient;
    return client.isManagedDocumentModel(this.model) && Boolean(client.serverCapabilities?.referencesProvider);
  }

  /** 本地只显示能确定绑定的参数和局部变量，不把同名字符串或其他作用域的变量列为引用。 */
  async localReferences(path, binding) {
    const symbol = binding || await this.localBinding();
    if (!symbol) {
      return { files: [], hint: '请选中局部变量或参数。跨文件引用需要连接支持引用查找的 JDT LS' };
    }
    const files = symbol.references.map(({ line, column }) => {
      const text = this.model.getLineContent(line);
      const start = Math.max(0, column - 50);
      const label = line + ':' + column + ' · ' + (start ? '…' : '') + text.slice(start, start + 150).trim();
      return { path, kind: 'JAVA', line, column, label, searchText: label };
    }).sort((a, b) => a.line - b.line || a.column - b.column);
    const hint = '当前草稿 · ' + symbol.kind + ' ' + symbol.name + ' · 声明在第 ' + symbol.line + ' 行';
    return { files, hint };
  }

  /** 有工作区引用服务时查询 JDT LS，否则只查当前 Java 草稿中能绑定到同一声明的引用。 */
  async symbolLocations(method, path) {
    const model = this.model;
    const client = this.languageClient;
    if (method === 'references' && !this.hasWorkspaceReferences()) return this.localReferences(path);
    if (!client.isManagedDocumentModel(model)) throw new Error('请先连接 Java 语言服务器');
    const version = model.getVersionId();
    const session = client.serverCapabilities;
    const current = () => session === client.serverCapabilities && !client.stopping &&
      client.isManagedDocumentModel(model) && !model.isDisposed() && version === model.getVersionId();
    const params = { textDocument: { uri: model.uri.toString() }, position: toLspPosition(this.editor.getPosition()) };
    if (method === 'references') params.context = { includeDeclaration: false };
    const workspaceUri = monaco.Uri.parse(client.rootUri);

    await client.syncDocumentChange(model);
    if (!current()) throw new Error('源码或连接已变化，请重新查找');
    const locations = await client.request('textDocument/' + method, params, SYMBOL_TIMEOUT_MS);
    if (!current()) throw new Error('源码或连接已变化，请重新查找');
    const files = [];
    let external = 0;
    for (const item of Array.isArray(locations) ? locations : locations ? [locations] : []) {
      const uri = monaco.Uri.parse(item.targetUri || item.uri);
      const path = this.workspaceSourcePath(workspaceUri, uri);
      if (!path) {
        external++;
        continue;
      }
      const position = (item.targetSelectionRange || item.range || item.targetRange).start;
      const line = position.line + 1;
      const archiveEnd = path.toLowerCase().indexOf('.jar/');
      const archive = archiveEnd < 0 ? '主包' : path.slice('sources/nested-jars/'.length, archiveEnd + 4);
      files.push({ path, line, column: position.character + 1, kind: 'JAVA', archive, label: archive + ' · ' + path + ' (' + line + ')' });
    }
    files.sort((a, b) => a.archive.localeCompare(b.archive) || a.path.localeCompare(b.path) || a.line - b.line);
    return { files, hint: '范围：JDT LS 已索引的工作区源码' + (external ? ' · 另有 ' + external + ' 处位于工作区源码以外' : '') };
  }

  /** 格式化一次编辑快照，只在原模型和原版本仍活动时应用为单次可撤销编辑。 */
  async formatDocument(stillEditable) {
    const model = this.model;
    const version = model.getVersionId();
    const current = () => this.model === model && !model.isDisposed() && model.getVersionId() === version
      && !this.readOnly && stillEditable();
    const { tabSize, insertSpaces } = model.getOptions();
    const language = model.getLanguageId();
    let edits;
    if (language === 'java' && this.languageClient.isManagedDocumentModel(model)
        && this.languageClient.serverCapabilities?.documentFormattingProvider) {
      edits = await this.languageClient.formattingEdits(model, { tabSize, insertSpaces });
    } else {
      const source = model.getValue();
      if (language === 'xml') {
        const parser = new DOMParser();
        const parsed = parser.parseFromString(source, 'application/xml');
        const errorNamespace = parser.parseFromString('<', 'application/xml')
          .getElementsByTagName('parsererror')[0].namespaceURI;
        const error = parsed.getElementsByTagNameNS(errorNamespace, 'parsererror')[0];
        if (error) throw new Error(error.textContent.trim());
      }
      const formatted = await runSourceWorker({ language, source, eol: model.getEOL(), tabSize, insertSpaces });
      if (!current()) return 'stale';
      if (source === formatted) return 'unchanged';
      edits = [{ range: model.getFullModelRange(), text: formatted }];
    }
    if (!current()) return 'stale';
    if (!edits.length) return 'unchanged';
    const worker = StandaloneServices.get(IEditorWorkerService);
    const minimal = await worker.computeMoreMinimalEdits(model.uri, edits);
    if (!current()) return 'stale';
    if (!minimal?.length) return 'unchanged';
    this.editor.pushUndoStop();
    const applied = this.editor.executeEdits('jarpatch-format-document', minimal);
    this.editor.pushUndoStop();
    if (!applied) throw new Error('编辑器未能应用格式化结果');
    this.editor.focus();
    return 'applied';
  }

  workspaceSourcePath(workspaceUri, uri) {
    const root = workspaceUri.path.replace(/\/$/, '') + '/';
    const windowsPath = Boolean(workspaceUri.authority) || /^\/[a-z]:\//i.test(root);
    const normalizePath = path => windowsPath ? path.toLowerCase() : path;
    const sourceRoot = normalizePath(root + 'sources/');
    if (uri.scheme !== 'file' || uri.authority.toLowerCase() !== workspaceUri.authority.toLowerCase()
        || !normalizePath(uri.path).startsWith(sourceRoot)) return null;
    return uri.path.slice(root.length);
  }

  /** 将 Monaco 的跨文件定义跳转交给工作台打开标签并登记导航位置。 */
  onOpenDefinition(openLocation) {
    monaco.editor.registerEditorOpener({
      openCodeEditor: (source, uri, selection) => {
        const root = this.languageClient.rootUri;
        if (source !== this.editor || !root) return false;
        const path = this.workspaceSourcePath(monaco.Uri.parse(root), uri);
        if (!path) return false;
        return openLocation({ path, kind: 'JAVA',
          line: selection?.startLineNumber ?? selection?.lineNumber,
          column: selection?.startColumn ?? selection?.column });
      }
    });
  }

  /** 优先使用语言服务器符号树，未提供符号服务时从当前 Java 草稿的语法树提取声明。 */
  async methodOutline(path) {
    const client = this.languageClient;
    const model = this.model;
    if (!model || model.getLanguageId() !== 'java') throw new Error('请打开 Java 源文件');
    const version = model.getVersionId();
    const uri = model.uri.toString();
    const files = [];
    function addMethod({ owner, signature, line, column }) {
      const label = (owner ? owner + ' · ' : '') + signature;
      files.push({ path, kind: 'JAVA', line, column, searchText: label, label: label + '（行 ' + line + '）' });
    }
    function visit(symbol, parent) {
      const owner = symbol.containerName || parent;
      const range = symbol.selectionRange || symbol.location?.range || symbol.range;
      if (LSP_METHOD_KINDS.has(symbol.kind) && range && (!symbol.location || symbol.location.uri === uri)) {
        const signature = [symbol.name, symbol.detail].filter(Boolean).join(' ');
        addMethod({ owner, signature, line: range.start.line + 1, column: range.start.character + 1 });
      }
      for (const child of symbol.children || []) visit(child, symbol.name);
    }
    const remote = client.isManagedDocumentModel(model) && client.serverCapabilities.documentSymbolProvider;
    if (remote) {
      await client.syncDocumentChange(model);
      const symbols = await client.request('textDocument/documentSymbol', { textDocument: { uri } }, SYMBOL_TIMEOUT_MS);
      for (const symbol of symbols || []) visit(symbol, '');
    } else {
      const { methods } = await localNavigationIndex(model);
      methods.forEach(addMethod);
    }
    if (model !== this.model || model.isDisposed() || version !== model.getVersionId()) {
      throw new Error('源码已变化，请重新打开方法大纲');
    }
    files.sort((a, b) => a.line - b.line || a.column - b.column);
    return { files, hint: remote ? 'JDT LS' : '本地解析 · 当前草稿' };
  }

  trackBaseline(content, showChanges, onError, onChanges) {
    const model = this.model;
    const original = monaco.editor.createModel(content, model.getLanguageId());
    const marks = this.editor.createDecorationsCollection();
    let disposed = false;
    let timer;
    const refresh = async () => {
      const version = model.getVersionId();
      try {
        const diff = await StandaloneServices.get(IEditorWorkerService).computeDiff(original.uri, model.uri,
          { ignoreTrimWhitespace: false, maxComputationTimeMs: 1500, computeMoves: false }, 'advanced');
        if (disposed || model !== this.model || model.getVersionId() !== version) return;
        if (!diff || diff.quitEarly) {
          marks.clear();
          onChanges(null);
          return;
        }
        const blocks = diff.changes.map(change => {
          const start = Math.min(change.modified.startLineNumber, model.getLineCount());
          const end = Math.max(start, change.modified.endLineNumberExclusive - 1);
          const type = change.original.isEmpty ? 'added' : change.modified.isEmpty ? 'deleted' : 'changed';
          return { start, end, type, removed: change.original.endLineNumberExclusive - change.original.startLineNumber };
        });
        marks.set(blocks.map(({ start, end, type }) => ({
          range: new monaco.Range(start, 1, end, 1), options: {
            linesDecorationsClassName: 'baseline-' + type, linesDecorationsTooltip: '查看与导入基线的差异'
          }
        })));
        onChanges(blocks);
      } catch (error) {
        if (!disposed && model === this.model && version === model.getVersionId()) {
          marks.clear();
          onChanges(null);
          onError(error);
        }
      }
    };
    const change = model.onDidChangeContent(() => {
      onChanges(null);
      clearTimeout(timer);
      timer = setTimeout(refresh, 350);
    });
    const click = this.editor.onMouseDown(event => {
      if (event.target.type === monaco.editor.MouseTargetType.GUTTER_LINE_DECORATIONS && event.target.position) {
        const line = event.target.position.lineNumber;
        if (marks.getRanges().some(range => range.startLineNumber <= line && line <= range.endLineNumber)) showChanges(line);
      }
    });
    void refresh();
    return () => {
      disposed = true;
      clearTimeout(timer);
      change.dispose();
      click.dispose();
      marks.clear();
      original.dispose();
    };
  }

  setCompileMarkers(model, problems) {
    const markers = problems.filter(problem => problem.line > 0 && problem.line <= model.getLineCount())
      .map(problem => ({
        source: 'javac',
        severity: monaco.MarkerSeverity.Error,
        startLineNumber: problem.line, endLineNumber: problem.line,
        startColumn: 1, endColumn: model.getLineMaxColumn(problem.line),
        message: [problem.archive, problem.origin, problem.message].join(' · ')
      }));
    monaco.editor.setModelMarkers(model, 'jarpatch-javac', markers);
  }

  // 行号左侧的书签和右侧的差异标记使用独立装饰，位置随 Monaco 编辑一起移动。
  setBookmarks(entries) {
    this.bookmarkMarks.set(entries.map(entry => {
      const line = Math.min(entry.line, this.model.getLineCount());
      const column = this.model.getLineFirstNonWhitespaceColumn(line) || 1;
      return {
        range: new monaco.Range(line, column, line, column),
        options: {
          glyphMarginClassName: 'source-bookmark' + (entry.digit == null ? '' : ' bookmark-' + entry.digit),
          glyphMarginHoverMessage: { value: '书签 ' + (entry.digit ?? '') },
          stickiness: monaco.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges
        }
      };
    }));
  }

  // 使用不可见的跟踪范围，让最近位置随当前草稿的增删移动。
  trackRecentLocations(entries) {
    this.recentMarks.set(entries.map(entry => {
      const line = Math.min(entry.line, this.model.getLineCount());
      const column = Math.min(entry.column, this.model.getLineMaxColumn(line));
      return {
        range: new monaco.Range(line, column, line, column),
        options: { stickiness: monaco.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges }
      };
    }));
  }

  recentRanges() {
    return this.recentMarks.getRanges();
  }

  bookmarkLines() {
    return this.bookmarkMarks.getRanges().map(range => range.startLineNumber);
  }

  onProblemsChanged(listener) {
    const subscription = monaco.editor.onDidChangeMarkers(resources => {
      if (this.model && resources.some(uri => uri.toString() === this.model.uri.toString())) listener();
    });
    this.editor.onDidDispose(() => subscription.dispose());
  }

  currentProblems() {
    if (!this.model) return [];
    return monaco.editor.getModelMarkers({ resource: this.model.uri })
      .filter(marker => marker.severity >= monaco.MarkerSeverity.Info)
      .sort((a, b) => monaco.Range.compareRangesUsingStarts(a, b) || b.severity - a.severity)
      .map(marker => ({
        line: marker.startLineNumber, column: marker.startColumn,
        level: marker.severity === monaco.MarkerSeverity.Error ? '错误'
          : marker.severity === monaco.MarkerSeverity.Warning ? '警告' : '信息',
        source: marker.source, message: marker.message
      }));
  }

  /** 仅更新排版参数，保留模型和撤销历史。 */
  setReadingOptions(options) {
    this.editor.updateOptions(options);
  }

  prepareNamingStyles() {
    const { editor, model } = this;
    const version = model.getVersionId();
    const initial = editor.getSelections();
    const files = [
      ['Camelcase', '小驼峰 · orderItemId'],
      ['Pascalcase', '大驼峰 · OrderItemId'],
      ['Snakecase', '下划线 · order_item_id'],
      ['Kebabcase', '短横线 · order-item-id']
    ].map(([style, label]) => ({ path: 'editor.action.transformTo' + style, label, searchText: label + ' ' + style }))
      .filter(row => editor.getAction(row.path));
    if (!files.length) throw new Error('当前编辑器不支持命名风格转换');
    const apply = async id => {
      const current = editor.getSelections();
      if (model !== this.model || model.isDisposed() || model.getVersionId() !== version ||
          this.hidden || this.readOnly || current?.length !== initial.length ||
          initial.some((range, i) => !range.equalsRange(current[i]))) {
        throw new Error('草稿或选区已变化，请重新选择命名风格');
      }
      editor.focus();
      await editor.getAction(id).run();
      if (this.model === model && !model.isDisposed() && model.getVersionId() === version) return '未找到需要转换的文本';
    };
    return { files, apply };
  }

  // Monaco 的行尾清理作用于全文。按选区逐段删除，只影响目标行并保留其余位置标记。
  cleanSelectedLines(first, last, blankLines) {
    const { model, editor } = this;
    const edits = [];
    let count = 0;
    for (let line = first; line <= last; line++) {
      const text = model.getLineContent(line);
      if (blankLines) {
        if (/[^ \t]/.test(text)) continue;
        const start = line;
        while (line < last && !/[^ \t]/.test(model.getLineContent(line + 1))) line++;
        count += line - start + 1;
        const range = line < model.getLineCount() ? new monaco.Range(start, 1, line + 1, 1)
          : new monaco.Range(start > 1 ? start - 1 : 1, start > 1 ? model.getLineMaxColumn(start - 1) : 1,
            line, model.getLineMaxColumn(line));
        edits.push({ range, text: '' });
      } else {
        let end = text.length;
        while (end && (text[end - 1] === ' ' || text[end - 1] === '\t')) end--;
        if (end === text.length) continue;
        count++;
        edits.push({ range: new monaco.Range(line, end + 1, line, text.length + 1), text: '' });
      }
    }
    if (!edits.length) return blankLines ? '选中行中没有空白行' : '选中行末尾没有空格或制表符';
    editor.pushUndoStop();
    const applied = editor.executeEdits('jarpatch-clean-selection', edits);
    editor.pushUndoStop();
    if (!applied) throw new Error('编辑器未能应用清理操作');
    return blankLines ? '已删除 ' + count + ' 个空白行' : '已清理 ' + count + ' 行末尾的空白';
  }

  async runEditingAction({ id, lines, writable }) {
    const { editor, model } = this;
    if (!model || this.hidden || (writable && this.readOnly)) throw new Error('当前文档不可执行此操作');
    editor.focus();
    const selections = editor.getSelections();
    if (id === 'editor.action.removeBrackets' && selections.length !== 1) throw new Error('移除配对括号时请只保留一个光标');
    if (id === 'editor.action.insertCursorAtEndOfEachLineSelected' && selections.some(range => range.isEmpty())) {
      throw new Error('请先选择需要添加光标的文本行');
    }
    if (id.startsWith('editor.action.focus') && selections.length < 2) throw new Error('当前只有一个光标');
    const clean = id === 'trimSelected' || id === 'deleteBlank';
    const action = editor.getAction(id);
    if (!action && !clean) throw new Error('当前编辑器未加载该操作');
    if (!lines) return action.run();
    // Monaco 空选区默认处理全文。去重还会把结束列为 1 的下一行算入选区。
    const selection = editor.getSelection();
    const first = selection.startLineNumber;
    const last = selection.endLineNumber - (selection.endColumn === 1 ? 1 : 0);
    if (selections.length !== 1 || selection.isEmpty() || (!clean && last <= first)) {
      throw new Error(clean ? '请先选中一个连续区域，将处理覆盖的整行' : '请连续选中至少两行，操作将处理选区覆盖的整行');
    }
    if (clean) return this.cleanSelectedLines(first, last, id === 'deleteBlank');
    const deduplicate = id === 'editor.action.removeDuplicateLines';
    if (deduplicate) editor.setSelection(new monaco.Range(first, 1, last, model.getLineMaxColumn(last)));
    const before = model.getLineCount();
    const version = model.getVersionId();
    await action.run();
    if (model !== this.model || model.isDisposed()) return;
    const removed = before - model.getLineCount();
    const reverse = id === 'editor.action.reverseLines';
    if (reverse && version === model.getVersionId()) return '行序未变化';
    if (version === model.getVersionId()) return deduplicate ? '所选行没有重复' : '所选行已按目标顺序排列';
    const end = last - removed;
    editor.setSelection(end < model.getLineCount()
      ? new monaco.Range(first, 1, end + 1, 1)
      : new monaco.Range(first, 1, end, model.getLineMaxColumn(end)));
    if (reverse) return '已反转 ' + (last - first + 1) + ' 行';
    return deduplicate ? '已移除 ' + removed + ' 行重复内容' : '已排序 ' + (last - first + 1) + ' 行';
  }

  setIdeaKeymap(enabled) {
    this.ideaKeymap.set(enabled);
  }

  hasTextFocus() {
    return this.editor.hasTextFocus();
  }

  hasParameterHints() {
    return this.getLanguageId() === 'java' && this.languageClient.isManagedDocumentModel(this.model)
      && Boolean(this.languageClient.serverCapabilities.signatureHelpProvider);
  }

  canRename() {
    return !this.hidden && !this.readOnly && this.getLanguageId() === 'java' && this.languageClient.isManagedDocumentModel(this.model)
      && Boolean(this.languageClient.serverCapabilities.renameProvider);
  }

  renameSymbol() {
    if (!this.canRename()) return;
    this.editor.focus();
    return this.editor.getAction('editor.action.rename').run();
  }

  /** 按光标选择当前类，只在预览对应的草稿版本上插入一次经语法检查的成员。 */
  async prepareJavaMembers(signal) {
    const model = this.model;
    if (!model || this.getLanguageId() !== 'java' || this.hidden || this.readOnly) throw new Error('请打开可编辑的 Java 文件');
    const version = model.getVersionId();
    const { insertSpaces, tabSize } = model.getOptions();
    const current = () => !signal.aborted && model === this.model && !model.isDisposed() &&
      version === model.getVersionId() && !this.hidden && !this.readOnly;
    const stale = '草稿或编辑状态已变化，请重新生成';
    const selection = this.editor.getSelection();
    const selected = selection.isEmpty() ? null : {
      start: model.getOffsetAt(selection.getStartPosition()), end: model.getOffsetAt(selection.getEndPosition())
    };
    const info = await runSourceWorker({
      operation: 'javaClassMembers', source: model.getValue(), selection: selected,
      offset: selected ? selected.start : model.getOffsetAt(this.editor.getPosition()),
      indent: insertSpaces ? ' '.repeat(tabSize) : '\t'
    }, signal);
    if (!current()) throw new Error(stale);
    return {
      info, memberOptions,
      preview: (mode, fields) => generateJavaMembers(info, mode, fields),
      apply: async (preview, isActive) => {
        if (!current() || !isActive()) throw new Error(stale);
        const valid = await runSourceWorker({ operation: 'javaCheckInsertion', source: model.getValue(),
          offset: info.insertAt, insertion: preview.insertion }, signal);
        if (!valid || !current() || !isActive()) throw new Error(stale);
        const position = model.getPositionAt(info.insertAt);
        this.editor.pushUndoStop();
        const applied = this.editor.executeEdits('jarpatch-generate-members', [{
          range: monaco.Range.fromPositions(position), text: preview.insertion
        }]);
        this.editor.pushUndoStop();
        if (!applied) throw new Error('编辑器未能插入生成的成员');
        const start = model.getPositionAt(info.insertAt + info.prefix.length);
        this.focusLine(start.lineNumber, model.getLineFirstNonWhitespaceColumn(start.lineNumber) || 1);
      }
    };
  }

  /** 用同一版草稿的声明和引用生成预览。确认后由 Worker 复核再一次性写入当前模型。 */
  async prepareLocalRename() {
    const model = this.model;
    if (!model || this.hidden || this.readOnly || this.getLanguageId() !== 'java') throw new Error('请先打开可编辑的 Java 文件');
    if (this.editor.getSelections().length !== 1) throw new Error('请只保留一个光标再重命名');
    const version = model.getVersionId();
    const binding = await this.localBinding();
    if (!binding) throw new Error('离线重命名仅支持局部变量和参数，类、方法及字段请使用 JDT LS');
    const sites = [binding, ...binding.references].sort((a, b) => a.offset - b.offset);
    const ranges = sites.map(site => new monaco.Range(site.line, site.column, site.line, site.column + binding.name.length));
    const current = () => this.model === model && !model.isDisposed() && model.getVersionId() === version &&
      !this.hidden && !this.readOnly && !this.canRename();
    const validate = name => {
      if (name === binding.name) return '请输入不同的新名称';
      if (!validLocalName(name)) return '请输入有效的 Java 标识符，不能使用关键字、空格或以数字开头';
      return '';
    };
    return {
      name: binding.name, kind: binding.kind, validate,
      sites: sites.map(site => ({
        line: site.line, column: site.column, declaration: site === binding,
        text: model.getLineContent(site.line)
      })),
      apply: async (newName, signal, isActive) => {
        const error = validate(newName);
        if (error) throw new Error(error);
        if (!current() || !isActive()) throw new Error(RENAME_STALE);
        const result = await runSourceWorker({
          operation: 'javaLocalRename', source: model.getValue(), binding, newName
        }, signal);
        if (signal.aborted || !current() || !isActive() || result.count !== ranges.length ||
            ranges.some((range, i) => model.getOffsetAt(range.getStartPosition()) !== sites[i].offset ||
              model.getValueInRange(range) !== binding.name)) throw new Error(RENAME_STALE);
        this.editor.pushUndoStop();
        const applied = this.editor.executeEdits('jarpatch-local-rename', ranges.map(range => ({ range, text: newName })));
        this.editor.pushUndoStop();
        if (!applied) throw new Error('编辑器未能应用重命名');
      }
    };
  }

  prepareSurround() {
    return prepareJavaSurround(this);
  }

  checkExpression(source) {
    return runSourceWorker({ operation: 'javaExpression', source });
  }

  introduceVariable(active) {
    return introduceJavaVariable(this, runSourceWorker, active);
  }

  prepareTemplate() {
    return prepareJavaTemplate(this);
  }

  preparePostfix() {
    return prepareJavaPostfix(this);
  }

  onMethodNavigation(navigate) {
    registerMethodNavigation(this.editor, navigate);
  }

  onDeclarationLookup(lookup) {
    registerDeclarationNavigation(this, lookup);
  }

  getCursorPosition() {
    const position = this.editor.getPosition();
    return position ? { lineNumber: position.lineNumber, column: position.column } : null;
  }

  /**
   * 注册仅在用户显式触发时调用的 AI 补全函数。
   *
   * @param {(context: object) => Promise<object>} provider AI 补全函数
   */
  setAiCompletionProvider(provider) {
    this.aiCompletionProvider = provider;
  }

  /**
   * 显式触发 Monaco 行内 AI 建议。
   *
   * @returns {Promise<void>} 建议请求结束后完成
   */
  async triggerAiCompletion() {
    if (!this.aiCompletionProvider || !this.model || this.readOnly) {
      return;
    }
    await this.editor.getAction('editor.action.inlineSuggest.trigger').run();
  }

  /**
   * 打开 Monaco 的标准快速修复菜单。
   *
   * @returns {Promise<void>} 菜单命令结束后完成
   */
  async showQuickFix() {
    await this.editor.getAction('editor.action.quickFix').run();
  }

  showFind() {
    return showEditorFind(this.editor);
  }

  /**
   * 执行语言服务器提供的整理 import 操作。
   *
   * @returns {Promise<boolean>} 是否应用编辑
   */
  organizeImports() {
    return this.languageClient.organizeImports();
  }

  /**
   * 通知语言服务器当前文件已成功保存。
   */
  didSave() {
    this.languageClient.didSave();
  }

  getProjectSearchSelection() {
    return focusedSearchSelection(this.editor);
  }

  /**
   * 获取当前选区及其原文，用于 AI 审阅和精确应用。
   *
   * @returns {object} 选区信息
   */
  getSelectionContext() {
    if (!this.model) {
      return { text: '', range: null, source: '' };
    }
    const selection = this.editor.getSelection();
    return {
      text: this.model.getValueInRange(selection),
      range: selection,
      source: this.model.getValue()
    };
  }

  /**
   * 把 AI 返回内容应用到调用时记录的选区或整个模型。
   *
   * @param {monaco.Selection|null} range 原始选区；空表示替换全文
   * @param {string} content 新内容
   */
  applyAiReplacement(range, content) {
    if (!this.model) {
      return;
    }
    const targetRange = range && !range.isEmpty()
      ? range
      : this.model.getFullModelRange();
    this.editor.executeEdits('jarpatch-ai', [{ range: targetRange, text: content, forceMoveMarkers: true }]);
    this.editor.focus();
  }

  /**
   * 以可单步撤销（Ctrl+Z）的方式替换整个文档内容，并同步恢复阅读光标与纵向滚动位置。
   * 入口由 renderer.js 的“转为中文并编辑”按钮触发；实际编辑落在主 Monaco 模型并触发
   * 脏状态与 JDT LS 同步，不直接写盘，仍由用户主动保存落库。
   *
   * @param {string} content 替换后的完整文本
   * @param {{cursorPosition?: {lineNumber: number, column: number}|null, scrollTop?: number|null}} [options] 位置恢复选项
   * @returns {boolean} 成功应用编辑时返回 true
   */
  replaceContentUndoable(content, options = {}) {
    if (!this.model || this.readOnly) {
      return false;
    }
    const { cursorPosition = null, scrollTop = null } = options;
    // 前后显式插入撤销边界，确保用户按一次 Ctrl+Z 即可完整撤回整次中文转换。
    this.editor.pushUndoStop();
    const applied = this.editor.executeEdits(
      UNICODE_DECODE_EDIT_SOURCE,
      [{ range: this.model.getFullModelRange(), text: content, forceMoveMarkers: true }]
    );
    this.editor.pushUndoStop();
    if (!applied) {
      return false;
    }
    if (cursorPosition) {
      const maxLine = this.model.getLineCount();
      const lineNumber = Math.min(Math.max(cursorPosition.lineNumber, EDITOR_FIRST_LINE_NUMBER), maxLine);
      const maxColumn = this.model.getLineMaxColumn(lineNumber);
      const column = Math.min(Math.max(cursorPosition.column, EDITOR_FIRST_COLUMN_NUMBER), maxColumn);
      this.editor.setPosition({ lineNumber, column });
    }
    if (typeof scrollTop === 'number' && !Number.isNaN(scrollTop)) {
      this.editor.setScrollTop(scrollTop);
    }
    this.editor.focus();
    return true;
  }

  /**
   * 获取当前 JDT LS marker，作为 AI 修复的结构化上下文。
   *
   * @returns {Array<object>} 诊断列表
   */
  getDiagnostics() {
    if (!this.model) {
      return [];
    }
    return monaco.editor.getModelMarkers({ resource: this.model.uri, owner: LANGUAGE_SERVER_OWNER })
      .map((marker) => ({
        message: marker.message,
        severity: marker.severity,
        line: marker.startLineNumber,
        column: marker.startColumn,
        source: marker.source,
        code: marker.code
      }));
  }

  /**
   * 注册兼容原 textarea 的输入监听。
   *
   * @param {string} type 事件名
   * @param {Function} listener 监听器
   */
  addEventListener(type, listener) {
    if (type === 'input') {
      this.inputListeners.add(listener);
    }
  }

  /**
   * 聚焦编辑器。
   */
  focus() {
    this.editor.focus();
  }

  /** 保存当前标签的光标、选区、折叠和滚动位置。 */
  saveViewState() {
    return this.editor.saveViewState();
  }

  /** 直接用 Monaco 行号定位搜索结果或 javac 报错。 */
  focusLine(lineNumber, column = 1) {
    if (!this.model) return;
    const position = this.model.validatePosition({ lineNumber, column });
    this.editor.setPosition(position);
    this.editor.revealPositionInCenter(position);
    this.editor.focus();
  }

  /**
   * 根据 textarea 字符偏移兼容设置 Monaco 光标位置。
   *
   * @param {number} start 起始偏移
   */
  setSelectionRange(start) {
    if (!this.model) {
      return;
    }
    const position = this.model.getPositionAt(start);
    this.editor.setPosition(position);
    this.editor.revealPositionInCenter(position);
  }

  /**
   * 注册 AI 行内补全 Provider；自动触发不访问网络，只有显式操作才调用 AI。
   */
  registerAiInlineProvider() {
    monaco.languages.registerInlineCompletionsProvider({ pattern: '**' }, {
      provideInlineCompletions: async (model, position, context) => {
        if (context.triggerKind !== monaco.languages.InlineCompletionTriggerKind.Explicit
            || !this.aiCompletionProvider || this.readOnly || model !== this.model) {
          return { items: [] };
        }
        const offset = model.getOffsetAt(position);
        const source = model.getValue();
        const result = await this.aiCompletionProvider({
          language: model.getLanguageId(),
          prefix: source.slice(Math.max(0, offset - AI_CONTEXT_SIDE_CHARACTERS), offset),
          suffix: source.slice(offset, offset + AI_CONTEXT_SIDE_CHARACTERS)
        });
        if (!result || !result.content) {
          return { items: [] };
        }
        return {
          items: [{
            insertText: result.content,
            range: new monaco.Range(position.lineNumber, position.column, position.lineNumber, position.column)
          }]
        };
      },
      disposeInlineCompletions() {}
    });
  }

  /**
   * 分派模型内容变化到页面和语言服务器。
   */
  handleModelContentChanged(event) {
    if (this.programmaticChange || !this.model) {
      return;
    }
    if (this.languageClient.isManagedDocumentModel(this.model) &&
        monaco.editor.getModelMarkers({ resource: this.model.uri, owner: LANGUAGE_SERVER_OWNER, take: 1 }).length) {
      monaco.editor.setModelMarkers(this.model, LANGUAGE_SERVER_OWNER, []);
    }
    const change = event.changes.length === 1 ? event.changes[0] : null;
    const replacedDocument = change?.rangeOffset === 0 && change.rangeLength > 0 &&
      change.text.length === this.model.getValueLength();
    for (const listener of this.inputListeners) {
      listener({ type: 'input', target: this, replacedDocument });
    }
    this.languageClient.scheduleDocumentChange(this.model);
  }

  get value() {
    return this.model ? this.model.getValue() : '';
  }

  set value(content) {
    if (!this.model) {
      if (content) {
        this.openDocument({ content, absolutePath: `untitled-${Date.now()}.txt`, path: '', language: DEFAULT_LANGUAGE });
      }
      return;
    }
    this.programmaticChange = true;
    try {
      this.model.setValue(content || '');
    } finally {
      this.programmaticChange = false;
    }
  }

  /**
   * 当前模型的撤销栈版本号；内容经撤销/重做回到基线版本时数值相等，
   * 供渲染层做 O(1) 的未保存判断，避免每次按键全文拷贝比较。
   */
  get alternativeVersionId() {
    return this.model ? this.model.getAlternativeVersionId() : 0;
  }

  get disabled() {
    return this.readOnly;
  }

  set disabled(value) {
    this.setReadOnly(value, Boolean(value));
  }

  setReadOnly(value, dimmed = false) {
    this.readOnly = Boolean(value);
    this.editor.updateOptions({ readOnly: this.readOnly });
    this.container.classList.toggle('disabled', dimmed);
  }

  get hidden() {
    return this.container.hidden;
  }

  set hidden(value) {
    this.container.hidden = Boolean(value);
    if (!value) {
      this.editor.layout();
    }
  }

  get scrollTop() {
    return this.editor.getScrollTop();
  }

  set scrollTop(value) {
    this.editor.setScrollTop(value || 0);
  }
}

/**
 * 根据文件后缀选择 Monaco 基础语言。
 *
 * @param {string} filePath 文件路径
 * @returns {string} Monaco languageId
 */
function detectLanguage(filePath) {
  const extension = String(filePath || '').split('.').pop().toLowerCase();
  const languageMap = {
    java: 'java', xml: 'xml', properties: 'ini', yml: 'yaml', yaml: 'yaml',
    js: 'javascript', css: 'css', json: 'json', html: 'html'
  };
  return languageMap[extension] || DEFAULT_LANGUAGE;
}

/**
 * 创建差异视图和变更导航。关闭时保留外部传入的草稿模型，释放临时模型。
 *
 * @param {HTMLElement} container 差异视图容器
 * @param {object} diff 文件差异
 * @param {Function|null} [editPosition] 从已保存版本的光标位置返回编辑器
 * @returns {{dispose: function()}} 视图释放入口
 */
function createDiffView(container, diff, editPosition = null) {
  const language = detectLanguage(diff.path);
  const original = monaco.editor.createModel(diff.originalContent ?? '', diff.originalPath ? detectLanguage(diff.originalPath) : language);
  const modified = diff.liveModel || monaco.editor.createModel(diff.currentContent ?? '', language);
  const editor = monaco.editor.createDiffEditor(container, {
    theme: currentMonacoTheme,
    automaticLayout: true,
    readOnly: !diff.liveModel,
    originalEditable: false,
    originalAriaLabel: diff.originalLabel || '导入基线',
    modifiedAriaLabel: diff.currentLabel || '当前内容',
    renderSideBySide: true,
    enableSplitViewResizing: false,
    useInlineViewWhenSpaceIsLimited: false,
    renderIndicators: true,
    renderMarginRevertIcon: Boolean(diff.liveModel),
    renderGutterMenu: false,
    ignoreTrimWhitespace: false,
    diffWordWrap: 'on',
    minimap: { enabled: false },
    scrollBeyondLastLine: false,
    fontFamily: '"JetBrains Mono", "Cascadia Code", Consolas, monospace',
    fontSize: 13
  });
  const tools = document.createElement('div');
  tools.className = 'diff-navigation';
  const count = document.createElement('span');
  count.setAttribute('role', 'status');
  count.textContent = '正在比较…';
  tools.appendChild(count);
  const addButton = (text, action) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'mini-text-btn';
    button.textContent = text;
    button.addEventListener('click', action);
    tools.appendChild(button);
    return button;
  };
  const previous = addButton('上一处', () => editor.goToDiff('previous'));
  const next = addButton('下一处', () => editor.goToDiff('next'));
  previous.disabled = next.disabled = true;
  const tabTools = diff.tabComparison && addTabDiffTools(editor, tools, addButton, diff, original, modified,
    () => updateChanges(null));
  if (editPosition) {
    const edit = addButton('从此处编辑', () => editPosition(editor.getModifiedEditor().getPosition()));
    edit.title = '退出对比并定位到右侧光标所在行列';
  }
  container.before(tools);
  function updateChanges(changes) {
    previous.disabled = next.disabled = !changes?.length;
    count.textContent = changes == null ? '正在比较…' : changes.length + ' 处文本差异';
    tabTools?.refresh(changes);
  }
  const changeListener = editor.onDidUpdateDiff(() => updateChanges(editor.getLineChanges()));
  editor.setModel({ original, modified });
  if (diff.line) {
    editor.getModifiedEditor().setPosition({ lineNumber: diff.line, column: 1 });
    editor.getModifiedEditor().revealLineInCenter(diff.line);
  } else {
    editor.revealFirstDiff();
  }
  return {
    dispose() {
      changeListener.dispose();
      tools.remove();
      editor.dispose();
      original.dispose();
      if (!diff.liveModel) modified.dispose();
    }
  };
}

// 标签对比仅持有两份临时模型。左右换位时同时交换语言、标签和回到源码的目标。
function addTabDiffTools(editor, tools, addButton, diff, original, modified, pending) {
  const actions = diff.tabComparison;
  const labels = [diff.originalLabel, diff.currentLabel];
  const views = [editor.getOriginalEditor(), editor.getModifiedEditor()];
  let left = 0;
  let descriptions = [];
  const picker = document.createElement('select');
  picker.setAttribute('aria-label', '按差异行号跳转');
  picker.disabled = true;
  tools.appendChild(picker);
  function lineLabel(start, end) {
    if (!end) return '—';
    return start === end ? String(start) : start + '–' + end;
  }
  picker.addEventListener('change', () => {
    const change = editor.getLineChanges()?.[picker.selectedIndex - 1];
    if (!change) return;
    for (const [index, prefix] of ['original', 'modified'].entries()) {
      const start = change[prefix + 'StartLineNumber'];
      const end = change[prefix + 'EndLineNumber'];
      const lineNumber = end ? start : Math.min(start + 1, views[index].getModel().getLineCount());
      views[index].setPosition({ lineNumber, column: 1 });
      views[index].revealLineInCenter(lineNumber);
    }
  });
  const toggle = (label, apply) => {
    const button = addButton(label, () => {
      const enabled = button.getAttribute('aria-pressed') !== 'true';
      button.setAttribute('aria-pressed', String(enabled));
      apply(enabled);
    });
    button.setAttribute('aria-pressed', 'false');
  };
  addButton('交换两侧', () => {
    pending();
    left = 1 - left;
    actions.swapLabels();
    editor.updateOptions({ originalAriaLabel: labels[left], modifiedAriaLabel: labels[1 - left] });
    editor.setModel(left ? { original: modified, modified: original } : { original, modified });
    editor.revealFirstDiff();
  });
  toggle('行内显示', enabled => {
    editor.updateOptions({ renderSideBySide: !enabled });
    openLeft.disabled = enabled;
  });
  toggle('忽略行首尾空白', enabled => {
    pending();
    editor.updateOptions({ ignoreTrimWhitespace: enabled });
  });
  toggle('折叠相同内容', enabled => editor.updateOptions({ hideUnchangedRegions: { enabled } }));
  const openLeft = addButton('定位左侧', () => actions.locate(left, views[0].getPosition()));
  openLeft.title = '并排显示时，回到左侧文件的光标位置';
  addButton('定位右侧', () => actions.locate(1 - left, views[1].getPosition()));
  const copy = addButton('复制差异清单', () => actions.copy([labels[left], labels[1 - left], ...descriptions].join('\n')));
  copy.disabled = true;
  return {
    refresh(changes) {
      descriptions = (changes || []).map((change, index) => {
        const kind = !change.originalEndLineNumber ? '新增' : !change.modifiedEndLineNumber ? '删除' : '修改';
        return (index + 1) + ' · ' + kind + ' · 左 ' + lineLabel(change.originalStartLineNumber, change.originalEndLineNumber) +
          ' → 右 ' + lineLabel(change.modifiedStartLineNumber, change.modifiedEndLineNumber);
      });
      copy.disabled = picker.disabled = !descriptions.length;
      const options = document.createDocumentFragment();
      options.appendChild(new Option('选择差异块…'));
      for (const text of descriptions) options.appendChild(new Option(text));
      picker.replaceChildren(options);
    }
  };
}

/**
 * 把 Monaco 位置转为 LSP 零基位置。
 *
 * @param {monaco.Position} position Monaco 位置
 * @returns {object} LSP 位置
 */
function toLspPosition(position) {
  return { line: position.lineNumber - 1, character: position.column - 1 };
}

/**
 * 把 Monaco 范围转为 LSP 范围。
 *
 * @param {monaco.Range} range Monaco 范围
 * @returns {object} LSP 范围
 */
function toLspRange(range) {
  return {
    start: { line: range.startLineNumber - 1, character: range.startColumn - 1 },
    end: { line: range.endLineNumber - 1, character: range.endColumn - 1 }
  };
}

/**
 * 把 LSP 范围转为 Monaco 范围字段。
 *
 * @param {object} range LSP 范围
 * @returns {object} Monaco 范围字段
 */
function toMonacoRange(range) {
  return {
    startLineNumber: range.start.line + 1,
    startColumn: range.start.character + 1,
    endLineNumber: range.end.line + 1,
    endColumn: range.end.character + 1
  };
}

/**
 * 把 LSP TextEdit 转为 Monaco TextEdit。
 *
 * @param {object} edit LSP 编辑
 * @returns {object} Monaco 编辑
 */
function toMonacoTextEdit(edit) {
  return { range: toMonacoRange(edit.range), text: edit.newText };
}

/**
 * 转换补全项，包括 JDT LS 用于自动 import 的 additionalTextEdits。
 *
 * @param {object} item LSP CompletionItem
 * @param {monaco.editor.ITextModel} model 当前模型
 * @param {monaco.Position} position 光标位置
 * @returns {object} Monaco CompletionItem
 */
function toMonacoCompletion(item, model, position) {
  const edit = item.textEdit;
  const editRange = edit && (edit.replace || edit.range);
  const word = model.getWordUntilPosition(position);
  return {
    label: item.label,
    kind: COMPLETION_KIND_MAP.get(item.kind) || monaco.languages.CompletionItemKind.Text,
    detail: item.detail,
    documentation: toMonacoDocumentation(item.documentation),
    insertText: edit ? edit.newText : (item.insertText || item.label),
    insertTextRules: item.insertTextFormat === 2
      ? monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet
      : monaco.languages.CompletionItemInsertTextRule.None,
    range: editRange ? toMonacoRange(editRange) : new monaco.Range(
      position.lineNumber,
      word.startColumn,
      position.lineNumber,
      word.endColumn
    ),
    additionalTextEdits: (item.additionalTextEdits || []).map(toMonacoTextEdit),
    sortText: item.sortText,
    filterText: item.filterText,
    preselect: item.preselect,
    _lspItem: item,
    _origin: { model, position }
  };
}

/**
 * 转换 LSP 文档字段。
 *
 * @param {string|object} documentation 文档内容
 * @returns {object|undefined} Monaco MarkdownString
 */
function toMonacoDocumentation(documentation) {
  if (!documentation) {
    return undefined;
  }
  return { value: typeof documentation === 'string' ? documentation : documentation.value };
}

/**
 * 转换 LSP hover 的多种内容表示。
 *
 * @param {any} contents hover 内容
 * @returns {Array<object>} Monaco MarkdownString 数组
 */
function toMarkdownContents(contents) {
  const values = Array.isArray(contents) ? contents : [contents];
  return values.filter(Boolean).map((value) => {
    if (typeof value === 'string') {
      return { value };
    }
    if (value.language && value.value) {
      return { value: `\`\`\`${value.language}\n${value.value}\n\`\`\`` };
    }
    return { value: value.value || '' };
  });
}

/**
 * 把 Monaco marker 转为代码操作请求中的 LSP Diagnostic。
 *
 * @param {object} marker Monaco marker
 * @returns {object} LSP Diagnostic
 */
function toLspDiagnostic(marker) {
  return {
    range: {
      start: { line: marker.startLineNumber - 1, character: marker.startColumn - 1 },
      end: { line: marker.endLineNumber - 1, character: marker.endColumn - 1 }
    },
    message: marker.message,
    severity: marker.severity === monaco.MarkerSeverity.Error ? 1
      : marker.severity === monaco.MarkerSeverity.Warning ? 2 : 3,
    source: marker.source,
    code: marker.code
  };
}

/**
 * 汇总 WorkspaceEdit 中的文本编辑，拒绝静默文件创建、删除或重命名。
 *
 * @param {object} workspaceEdit LSP WorkspaceEdit
 * @returns {Array<object>} 按 URI 分组的文本编辑
 */
function collectWorkspaceTextEdits(workspaceEdit) {
  const groups = [];
  for (const [uri, edits] of Object.entries(workspaceEdit.changes || {})) {
    groups.push({ uri, edits });
  }
  for (const change of workspaceEdit.documentChanges || []) {
    if (!change.textDocument || !Array.isArray(change.edits)) {
      return [];
    }
    groups.push({ uri: change.textDocument.uri, version: change.textDocument.version, edits: change.edits });
  }
  return groups;
}

// 只接受当前草稿的完整重命名。文件操作、跨文件或过期结果一律整批拒绝。
function currentFileRename(result, model, version) {
  if (!result) throw new Error('语言服务器未返回可应用的重命名修改');
  if (result.documentChanges?.some(change => change.kind || !change.textDocument)) {
    throw new Error('此次重命名涉及文件操作，未应用任何修改');
  }
  const groups = collectWorkspaceTextEdits(result);
  if (!groups.length || !groups.some(group => group.edits.length)) throw new Error('没有可重命名的位置');
  const edits = [];
  for (const group of groups) {
    if (monaco.editor.getModel(monaco.Uri.parse(group.uri)) !== model) {
      throw new Error('此次重命名涉及其他文件，未应用任何修改。请先用「查找引用」核对范围');
    }
    if (group.version != null && group.version !== version) throw new Error(RENAME_STALE);
    for (const edit of group.edits) {
      const textEdit = toMonacoTextEdit(edit);
      if (!model.validateRange(textEdit.range).equalsRange(textEdit.range) || typeof textEdit.text !== 'string') {
        throw new Error('重命名位置无效，未应用任何修改');
      }
      edits.push({ resource: model.uri, versionId: version, textEdit });
    }
  }
  edits.sort((a, b) => monaco.Range.compareRangesUsingStarts(a.textEdit.range, b.textEdit.range));
  if (edits.some((edit, i) => i > 0 && monaco.Range.areIntersecting(edits[i - 1].textEdit.range, edit.textEdit.range))) {
    throw new Error('重命名位置重叠，未应用任何修改');
  }
  return { edits };
}

/**
 * 把 LSP WorkspaceEdit 转为 Monaco WorkspaceEdit。
 *
 * @param {object} workspaceEdit LSP WorkspaceEdit
 * @returns {object} Monaco WorkspaceEdit
 */
function toMonacoWorkspaceEdit(workspaceEdit) {
  return {
    edits: collectWorkspaceTextEdits(workspaceEdit).flatMap((group) => group.edits.map((edit) => ({
      resource: monaco.Uri.parse(group.uri),
      textEdit: { range: toMonacoRange(edit.range), text: edit.newText },
      versionId: undefined
    })))
  };
}

function createRuntimeJavaView(container, content, onChange) {
  const model = monaco.editor.createModel(content, 'java');
  const initialVersion = model.getAlternativeVersionId();
  const editable = Boolean(onChange);
  const editor = monaco.editor.create(container, {
    model,
    theme: currentMonacoTheme,
    readOnly: !editable,
    domReadOnly: !editable,
    ariaLabel: '在线反编译源码',
    automaticLayout: true,
    minimap: { enabled: false },
    padding: { top: EDITOR_TOP_BOTTOM_PADDING, bottom: EDITOR_TOP_BOTTOM_PADDING },
    scrollBeyondLastLine: false,
    fontFamily: '"JetBrains Mono", "Cascadia Code", Consolas, monospace',
    fontSize: 13
  });
  const change = onChange && model.onDidChangeContent(onChange);
  return {
    getValue: () => model.getValue(),
    isChanged: () => model.getAlternativeVersionId() !== initialVersion,
    setBusy: (busy) => editor.updateOptions({ readOnly: !editable || busy, domReadOnly: !editable || busy }),
    dispose() { change?.dispose(); editor.dispose(); model.dispose(); }
  };
}

/**
 * 创建独立的只读 Monaco 中文预览视图。
 * 入口由 renderer.js 在用户首次点击“中文预览”时创建，渲染数据落在独立内存文本模型中，
 * 不关联真实文件 URI，不触碰主编辑器原文、撤销栈或 JDT LS 会话。
 *
 * @author 黄杰
 * @param {HTMLElement} container 只读预览编辑器容器
 * @returns {object} 只读预览视图控制器
 */
function createUnicodePreviewView(container) {
  let model = null;
  let currentRanges = [];
  let activeIndex = UNICODE_PREVIEW_NO_ACTIVE_INDEX;
  let cursorListener = () => {};

  const editor = monaco.editor.create(container, {
    theme: currentMonacoTheme,
    language: DEFAULT_LANGUAGE,
    readOnly: true,
    domReadOnly: true,
    ariaLabel: UNICODE_PREVIEW_ARIA_LABEL,
    automaticLayout: true,
    fontFamily: UNICODE_PREVIEW_FONT_FAMILY,
    fontSize: UNICODE_PREVIEW_FONT_SIZE,
    lineHeight: UNICODE_PREVIEW_LINE_HEIGHT,
    padding: { top: EDITOR_TOP_BOTTOM_PADDING, bottom: EDITOR_TOP_BOTTOM_PADDING },
    minimap: { enabled: true },
    bracketPairColorization: { enabled: true },
    guides: { bracketPairs: true, indentation: true },
    glyphMargin: false,
    folding: true,
    renderLineHighlight: 'all',
    roundedSelection: true,
    scrollBeyondLastLine: false,
    smoothScrolling: true,
    tabSize: UNICODE_PREVIEW_TAB_SIZE,
    wordWrap: 'off'
  });

  const decorations = editor.createDecorationsCollection();
  const cursorDisposable = editor.onDidChangeCursorPosition((event) => {
    if (event && event.position) {
      cursorListener({ lineNumber: event.position.lineNumber, column: event.position.column });
    }
  });

  /**
   * 按当前解码区间与聚焦索引刷新内联高亮、小地图与滚动条标尺标记。
   */
  function applyDecorations() {
    if (!model || !currentRanges.length) {
      decorations.clear();
      return;
    }
    const nextDecorations = currentRanges.map((item, index) => ({
      range: new monaco.Range(
        item.startLineNumber,
        item.startColumn,
        item.endLineNumber,
        item.endColumn
      ),
      options: {
        inlineClassName: index === activeIndex
          ? UNICODE_PREVIEW_ACTIVE_DECORATION_CLASS
          : UNICODE_PREVIEW_DECORATION_CLASS,
        hoverMessage: { value: UNICODE_PREVIEW_HOVER_LABEL },
        overviewRuler: {
          color: UNICODE_PREVIEW_RULER_COLOR_LIGHT,
          darkColor: UNICODE_PREVIEW_RULER_COLOR_DARK,
          position: monaco.editor.OverviewRulerLane.Center
        },
        minimap: {
          color: UNICODE_PREVIEW_RULER_COLOR_LIGHT,
          darkColor: UNICODE_PREVIEW_RULER_COLOR_DARK,
          position: monaco.editor.MinimapPosition.Inline
        }
      }
    }));
    decorations.set(nextDecorations);
  }

  /**
   * 查找当前可视行区间内首个解码中文区间的索引。
   *
   * @returns {number} 命中索引；当前视口内没有解码内容时返回 -1
   */
  function findFirstVisibleRangeIndex() {
    const visibleRanges = editor.getVisibleRanges();
    if (!visibleRanges.length || !currentRanges.length) {
      return UNICODE_PREVIEW_NO_ACTIVE_INDEX;
    }
    for (let index = UNICODE_PREVIEW_FIRST_INDEX; index < currentRanges.length; index++) {
      const target = currentRanges[index];
      const visible = visibleRanges.some((range) => target.endLineNumber >= range.startLineNumber
        && target.startLineNumber <= range.endLineNumber);
      if (visible) {
        return index;
      }
    }
    return UNICODE_PREVIEW_NO_ACTIVE_INDEX;
  }

  /**
   * 替换预览编辑器使用的独立内存模型并及时释放旧模型。
   *
   * @param {string} content 解码后的只读文本
   * @param {string} language Monaco 语言标识
   */
  function replaceModel(content, language) {
    const nextModel = monaco.editor.createModel(content || '', language || DEFAULT_LANGUAGE);
    const previousModel = model;
    model = nextModel;
    editor.setModel(nextModel);
    if (previousModel) {
      previousModel.dispose();
    }
  }

  /**
   * 聚焦并居中定位到指定索引的解码中文片段。
   *
   * @param {number} index 目标区间索引（支持循环越界索引）
   * @returns {number} 规范化后的当前活动索引
   */
  function revealRange(index) {
    if (!currentRanges.length) {
      activeIndex = UNICODE_PREVIEW_NO_ACTIVE_INDEX;
      applyDecorations();
      return UNICODE_PREVIEW_NO_ACTIVE_INDEX;
    }
    const normalizedIndex = ((index % currentRanges.length) + currentRanges.length) % currentRanges.length;
    activeIndex = normalizedIndex;
    applyDecorations();
    const target = currentRanges[activeIndex];
    const monacoRange = new monaco.Range(
      target.startLineNumber,
      target.startColumn,
      target.endLineNumber,
      target.endColumn
    );
    editor.revealRangeInCenter(monacoRange);
    editor.setPosition({ lineNumber: target.startLineNumber, column: target.startColumn });
    return activeIndex;
  }

  return {
    /**
     * 打开只读中文预览：先完成可见态布局并恢复原滚动位置，若当前视口无解码内容则自动居中定位到首处。
     *
     * @param {object} options 预览文本、语言标识、解码区间和原编辑器滚动位置
     * @returns {{activeIndex: number, autoScrolled: boolean}} 当前高亮索引与是否自动滚动
     */
    open({ content, language, ranges, initialScrollTop }) {
      currentRanges = Array.isArray(ranges) ? ranges : [];
      activeIndex = currentRanges.length ? UNICODE_PREVIEW_FIRST_INDEX : UNICODE_PREVIEW_NO_ACTIVE_INDEX;
      replaceModel(content, language);
      // 容器显示后立即执行布局，再恢复滚动位置，彻底避免隐藏态下 scrollTop 被浏览器丢弃的问题。
      editor.layout();
      editor.setScrollTop(initialScrollTop || 0);
      const visibleIndex = findFirstVisibleRangeIndex();
      if (visibleIndex >= UNICODE_PREVIEW_FIRST_INDEX) {
        activeIndex = visibleIndex;
        applyDecorations();
        const visibleTarget = currentRanges[activeIndex];
        editor.setPosition({ lineNumber: visibleTarget.startLineNumber, column: visibleTarget.startColumn });
        return { activeIndex, autoScrolled: false };
      }
      if (currentRanges.length) {
        revealRange(UNICODE_PREVIEW_FIRST_INDEX);
        return { activeIndex: UNICODE_PREVIEW_FIRST_INDEX, autoScrolled: true };
      }
      applyDecorations();
      return { activeIndex: UNICODE_PREVIEW_NO_ACTIVE_INDEX, autoScrolled: false };
    },

    /**
     * 在保持当前阅读滚动位置的前提下刷新预览文本与高亮装饰（例如预览态触发保存后）。
     *
     * @param {object} options 预览文本、语言标识和解码区间
     * @returns {number} 更新后的活动索引
     */
    updateContent({ content, language, ranges }) {
      const previousScrollTop = editor.getScrollTop();
      const previousIndex = activeIndex;
      currentRanges = Array.isArray(ranges) ? ranges : [];
      activeIndex = currentRanges.length
        ? Math.min(Math.max(previousIndex, UNICODE_PREVIEW_FIRST_INDEX), currentRanges.length - 1)
        : UNICODE_PREVIEW_NO_ACTIVE_INDEX;
      replaceModel(content, language);
      editor.layout();
      editor.setScrollTop(previousScrollTop);
      applyDecorations();
      return activeIndex;
    },

    revealRange,

    /**
     * 读取预览视图当前纵向滚动像素位置，供“返回原文”与“转为中文并编辑”同步回主编辑器。
     *
     * @returns {number} 纵向滚动像素
     */
    getScrollTop() {
      return editor.getScrollTop();
    },

    setReadingOptions: options => editor.updateOptions(options),

    /**
     * 读取预览视图当前光标行列位置，供“转为中文并编辑”无跳动落位到主编辑器。
     *
     * @returns {{lineNumber: number, column: number}|null} 当前光标位置
     */
    getCursorPosition() {
      const position = editor.getPosition();
      return position ? { lineNumber: position.lineNumber, column: position.column } : null;
    },

    /**
     * 手动触发预览编辑器重新布局。
     */
    layout() {
      editor.layout();
    },

    /**
     * 聚焦预览编辑器以便键盘滚动和 Ctrl+F 查找。
     */
    focus() {
      editor.focus();
    },

    getProjectSearchSelection() {
      return focusedSearchSelection(editor);
    },

    showFind() {
      return showEditorFind(editor);
    },

    /**
     * 注册预览编辑器光标变化监听，实时同步底部 IDE 状态栏行列显示。
     *
     * @param {(position: {lineNumber: number, column: number}|null) => void} listener 光标监听器
     */
    onCursorChange(listener) {
      cursorListener = typeof listener === 'function' ? listener : () => {};
    },

    /**
     * 退出只读预览时清空高亮装饰并释放临时内存模型。
     */
    clear() {
      currentRanges = [];
      activeIndex = UNICODE_PREVIEW_NO_ACTIVE_INDEX;
      decorations.clear();
      editor.setModel(null);
      if (model) {
        model.dispose();
        model = null;
      }
    },

    /**
     * 彻底销毁只读预览编辑器实例及监听订阅。
     */
    dispose() {
      this.clear();
      cursorDisposable.dispose();
      editor.dispose();
    }
  };
}

window.jarPatchEditor = Object.freeze({
  create: (container) => new MonacoEditorFacade(container),
  createDiffView,
  createRuntimeJavaView,
  createUnicodePreviewView,
  detectLanguage,
  setTheme: setEditorTheme
});
