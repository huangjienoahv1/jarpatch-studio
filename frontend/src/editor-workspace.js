// 项目内的文件和 Java 符号位置共用键盘选择器。
const picker = document.getElementById('editorPicker');
const pickerQuery = document.getElementById('editorPickerQuery');
const pickerList = document.getElementById('editorPickerList');
const pickerStatus = document.getElementById('editorPickerStatus');
const PICKER_LIMIT = 100;
let pickerRows = [];
let visibleRows = [];
let pickerHint = '';
let pickerRequest = 0;
let openPickerRow = jumpToLocation;
let indexedTree = null;
let fileIndex = null;

function workspaceOverlayOpen() {
  return elements.appShell.inert || Boolean(document.querySelector('dialog[open], .modal-backdrop.open'));
}

// 支持日志中的文件坐标，以及带模块名或内部类名的 Java 堆栈帧。
function parseQuickOpenQuery(input) {
  const frame = input.match(/^(?:at\s+)?(?:[^\s()]+\/)?([^/\s()]+)\.[^./\s()]+\(([^:/\\()]+\.java):(\d+)\)$/u);
  if (frame) {
    const className = frame[1];
    const packagePath = className.slice(0, className.lastIndexOf('.') + 1).replaceAll('.', '/');
    return { query: packagePath + frame[2], line: Number(frame[3]), column: 1, stackFrame: true };
  }
  const position = input.match(/^(.*?):(\d+)(?::(\d+))?$/);
  if (!position) return { query: input };
  return { query: position[1].trim(), line: Number(position[2]), column: Number(position[3] || 1) };
}

function filterPicker() {
  const input = pickerQuery.value.trim();
  const files = pickerQuery.dataset.mode === 'files';
  const target = files ? parseQuickOpenQuery(input) : { query: input };
  const query = target.query.toLowerCase().replaceAll('\\', '/');
  const qualified = query.replaceAll('.', '/');
  const hasPosition = target.line !== undefined;
  let hint = pickerHint;
  let matches;
  if (hasPosition && ![target.line, target.column].every(value => Number.isSafeInteger(value) && value > 0)) {
    matches = [];
    hint = '行号和列号须为从 1 开始的整数';
  } else if (hasPosition && !query) {
    const tab = activeTab();
    matches = tab ? [{ path: tab.path, kind: tab.kind }] : [];
    hint = tab ? '' : '请先打开文件，或在行号前输入文件名';
  } else {
    matches = pickerRows.filter(row => {
      if (target.stackFrame) return row.path === target.query || row.path.endsWith('/' + target.query);
      const path = row.path.toLowerCase();
      return path.includes(query) || path.includes(qualified) || Boolean(row.searchText?.toLowerCase().includes(query));
    });
    if (query && files && !target.stackFrame) {
      const rank = row => {
        const name = row.path.slice(row.path.lastIndexOf('/') + 1).toLowerCase();
        if (name === query || name === query + '.java') return 0;
        return name.startsWith(query) ? 1 : 2;
      };
      matches.sort((a, b) => rank(a) - rank(b));
    }
  }
  visibleRows = matches.slice(0, PICKER_LIMIT);
  if (hasPosition && visibleRows.length) {
    visibleRows = visibleRows.map(row => ({ ...row, line: target.line, column: target.column }));
    hint = ['第 ' + target.line + ' 行，第 ' + target.column + ' 列', hint].filter(Boolean).join(' · ');
  }
  pickerList.replaceChildren(...visibleRows.map(row => new Option(row.label || row.path)));
  pickerList.selectedIndex = visibleRows.length ? 0 : -1;
  pickerStatus.textContent = [matches.length + ' 项' + (matches.length > PICKER_LIMIT ? '，显示前 ' + PICKER_LIMIT + ' 项' : ''), hint].filter(Boolean).join(' · ');
}

async function showLocationPicker(title, loadRows, onSelect = jumpToLocation) {
  if (!state.currentProject || state.taskStarting || state.currentTask || !window.jarPatchAuth.getCurrentUser() || workspaceOverlayOpen()) return;
  const request = ++pickerRequest;
  openPickerRow = onSelect;
  const session = state.projectSessionId;
  pickerRows = [];
  pickerHint = '正在读取…';
  pickerQuery.dataset.mode = title === '快速打开' ? 'files' : 'locations';
  document.getElementById('editorPickerTitle').textContent = title;
  if (pickerQuery.dataset.mode === 'files') pickerQuery.placeholder = '文件名、文件:行:列 或 Java 堆栈行';
  else pickerQuery.placeholder = title === '方法大纲' ? '输入方法名、参数类型或所属类' : '输入类名、文件名或路径';
  pickerQuery.value = '';
  filterPicker();
  picker.showModal();
  pickerQuery.focus();
  try {
    const result = await loadRows();
    if (!picker.open || request !== pickerRequest || session !== state.projectSessionId) return;
    pickerRows = result.files;
    pickerHint = result.hint || (result.warnings || []).join('；');
    filterPicker();
  } catch (error) {
    if (request === pickerRequest && picker.open && session === state.projectSessionId) {
      pickerHint = error.message;
      filterPicker();
    }
  }
}

document.addEventListener('keydown', event => {
  if (event.key !== 'F8' || !state.compileProblems.length || workspaceOverlayOpen()) return;
  event.preventDefault();
  event.stopPropagation();
  const count = state.compileProblems.length;
  const from = state.compileProblemIndex < 0 && event.shiftKey ? 0 : state.compileProblemIndex;
  const index = (from + (event.shiftKey ? -1 : 1) + count) % count;
  elements.compileDiagnosticList.children[index]?.click();
}, true);

const compareDialog = document.getElementById('editorCompare');
let baselineTracker = null;
let baselineRequest = 0;

function stopFileBaseline() {
  ++baselineRequest;
  baselineTracker?.();
  baselineTracker = null;
  if (compareDialog.open) compareDialog.close();
}

async function loadFileBaseline(tab) {
  stopFileBaseline();
  const request = baselineRequest;
  tab.baselineText = null;
  const btn = document.getElementById('fileBaselineBtn');
  btn.disabled = true;
  try {
    const view = await api('/api/projects/' + state.currentProject.id + '/files/baseline?path=' +
      encodeURIComponent(tab.path) + '&encoding=' + encodeURIComponent(tab.encoding));
    if (request !== baselineRequest || activeTab() !== tab) return;
    tab.baselineText = view?.content ?? '';
    if (!state.currentTask && !state.taskStarting) updateEditorActionButtons();
    baselineTracker = elements.editor.trackBaseline(tab.baselineText, line => showFileChanges(line),
      error => notify('差异标记计算失败：' + error.message, NOTICE_TYPE_ERROR));
  } catch (error) {
    if (request === baselineRequest) notify('导入基线读取失败：' + error.message, NOTICE_TYPE_ERROR);
  }
}

compareDialog.addEventListener('cancel', event => {
  if (compareDialog.dataset.mode === 'recovery') event.preventDefault();
});

function compareText(title, diff, mode = 'baseline') {
  compareDialog.dataset.mode = mode;
  const recovery = mode === 'recovery';
  const conflict = mode === 'conflict';
  const close = document.getElementById('closeEditorCompare');
  close.hidden = recovery;
  close.textContent = conflict ? '返回编辑' : '关闭';
  const copy = document.getElementById('copyConflictDraft');
  copy.hidden = !conflict;
  const copyDraft = async () => {
    try {
      await navigator.clipboard.writeText(diff.currentContent);
      notify('草稿已复制', NOTICE_TYPE_SUCCESS);
    } catch (error) {
      notify('复制草稿失败：' + error.message, NOTICE_TYPE_ERROR);
    }
  };
  document.getElementById('editorCompareLabels').replaceChildren(...[
    diff.originalLabel || '导入基线', diff.currentLabel || '当前编辑内容'
  ].map(text => {
    const label = document.createElement('span');
    label.textContent = text;
    return label;
  }));
  document.getElementById('editorCompareTitle').textContent = title;
  const disk = document.getElementById('keepCurrent');
  const draft = document.getElementById('useDraft');
  disk.hidden = draft.hidden = !recovery && !conflict;
  disk.textContent = conflict ? '放弃草稿，载入磁盘版本' : '保留磁盘版本';
  draft.textContent = conflict ? '保留草稿，下次保存覆盖左侧版本' : '恢复草稿';
  compareDialog.returnValue = '';
  compareDialog.showModal();
  const view = window.jarPatchEditor.createDiffView(document.getElementById('editorCompareHost'), diff);
  if (conflict) copy.addEventListener('click', copyDraft);
  return new Promise(resolve => compareDialog.addEventListener('close', () => {
    copy.removeEventListener('click', copyDraft);
    view.dispose();
    resolve(compareDialog.returnValue);
  }, { once: true }));
}

function showFileChanges(line) {
  const tab = activeTab();
  if (!tab || tab.baselineText == null || compareDialog.open || state.currentTask || state.taskStarting) return;
  void compareText('导入基线 ↔ 当前编辑内容 · ' + tab.path, {
    path: tab.path, originalContent: tab.baselineText, currentContent: tab.model.getValue(),
    liveModel: tab.readOnly ? null : tab.model, line
  });
}
document.getElementById('fileBaselineBtn').addEventListener('click', () => showFileChanges());

for (const [id, title, method] of [
  ['referencesBtn', '查找引用', 'references'],
  ['implementationsBtn', '查找实现', 'implementation']
]) {
  document.getElementById(id).addEventListener('click', () =>
    showLocationPicker(title, () => elements.editor.symbolLocations(method)));
}

const MAX_JUMP_HISTORY = 100;
const backLocations = [];
const forwardLocations = [];
let lastEditLocation = null;

function refreshJumpButtons() {
  document.getElementById('navBackBtn').disabled = !backLocations.length;
  document.getElementById('navForwardBtn').disabled = !forwardLocations.length;
}

function resetJumpHistory() {
  backLocations.length = 0;
  forwardLocations.length = 0;
  lastEditLocation = null;
  refreshJumpButtons();
}

function currentLocation() {
  const tab = activeTab();
  const pos = elements.editor.getCursorPosition();
  return tab && pos ? { path: tab.path, kind: tab.kind, line: pos.lineNumber, column: pos.column } : null;
}

function rememberEditLocation(tab) {
  if (!tab || tab.readOnly || tab.applyingDiskVersion || editorSession?.loading ||
      tab.model !== elements.editor.model) return;
  const location = currentLocation();
  if (!location) return;
  lastEditLocation = location;
  // Monaco 先通知内容变更，再更新粘贴、换行或撤销后的主光标。
  const documentId = state.documentSessionId;
  queueMicrotask(() => {
    if (lastEditLocation !== location || documentId !== state.documentSessionId || activeTab() !== tab) return;
    const cursor = elements.editor.getCursorPosition();
    if (cursor) {
      location.line = cursor.lineNumber;
      location.column = cursor.column;
    }
  });
}

async function returnToLastEdit() {
  if (!lastEditLocation || workspaceOverlayOpen() || state.taskStarting || state.currentTask ||
      state.savingTabsForCompile || state.currentSavePromise) return;
  await jumpToLocation(lastEditLocation);
}

function sameLocation(a, b) {
  return a && b && a.path === b.path && a.line === b.line && a.column === b.column;
}

function rememberLocation(stack, location) {
  if (!location || sameLocation(stack.at(-1), location)) return;
  stack.push(location);
  if (stack.length > MAX_JUMP_HISTORY) stack.shift();
}

async function displayLocation(location) {
  const session = state.projectSessionId;
  if (!await openFile(location) || session !== state.projectSessionId || state.currentFilePath !== location.path) return false;
  if (location.line) {
    if (state.unicodePreviewOpen) closeUnicodePreview();
    elements.editor.focusLine(location.line, location.column || 1);
  }
  return true;
}

async function jumpToLocation(location) {
  const from = currentLocation();
  if (!await displayLocation(location)) return false;
  if (!sameLocation(from, currentLocation())) {
    rememberLocation(backLocations, from);
    forwardLocations.length = 0;
    refreshJumpButtons();
  }
  return true;
}

async function traverseHistory(from, to) {
  const target = from.at(-1);
  const current = currentLocation();
  if (!target || workspaceOverlayOpen() || state.currentTask || state.taskStarting) return;
  if (await displayLocation(target) && from.at(-1) === target) {
    from.pop();
    rememberLocation(to, current);
    refreshJumpButtons();
  }
}

const FORMAT_LANGUAGES = new Set(['java', 'xml', 'json']);

function canFormatDocument() {
  const tab = activeTab();
  return Boolean(tab && !tab.readOnly && !state.unicodePreviewOpen && !state.savingTabsForCompile &&
    !state.taskStarting && !state.currentTask && FORMAT_LANGUAGES.has(tab.model.getLanguageId()));
}

async function formatCurrentDocument() {
  const tab = activeTab();
  if (!canFormatDocument() || state.formattingTab === tab || workspaceOverlayOpen()) return;
  const session = state.documentSessionId;
  const stillEditable = () => state.documentSessionId === session && activeTab() === tab &&
    canFormatDocument() && !workspaceOverlayOpen();
  state.formattingTab = tab;
  updateEditorActionButtons();
  try {
    const result = await elements.editor.formatDocument(stillEditable);
    if (state.documentSessionId !== session) return;
    if (result === 'applied') notify('已格式化，可用 Ctrl+Z 撤销', NOTICE_TYPE_SUCCESS);
    else if (result === 'unchanged') notify('当前文件已符合格式', NOTICE_TYPE_INFO);
    else notify('编辑状态已变化，本次格式化未应用', NOTICE_TYPE_INFO);
  } catch (error) {
    if (state.documentSessionId === session) notify('格式化失败：' + error.message, NOTICE_TYPE_ERROR);
  } finally {
    if (state.formattingTab === tab) state.formattingTab = null;
    updateTabMenuActions();
    if (!state.currentTask && !state.taskStarting) updateEditorActionButtons();
  }
}

document.getElementById('formatDocumentBtn').addEventListener('click', formatCurrentDocument);

function openMethodOutline() {
  if (document.getElementById('methodOutlineBtn').disabled) return;
  return showLocationPicker('方法大纲', () => elements.editor.methodOutline(state.currentFilePath));
}

document.getElementById('methodOutlineBtn').addEventListener('click', openMethodOutline);
document.getElementById('saveAllBtn').addEventListener('click', () => saveAllFiles());
document.getElementById('lastEditBtn').addEventListener('click', returnToLastEdit);
document.getElementById('navBackBtn').addEventListener('click', () => traverseHistory(backLocations, forwardLocations));
document.getElementById('navForwardBtn').addEventListener('click', () => traverseHistory(forwardLocations, backLocations));
document.addEventListener('keydown', event => {
  if (state.currentProject && (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.code === 'KeyW') {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.repeat && state.currentFilePath) void closeEditorTab(state.currentFilePath);
    return;
  }
  if (!state.currentProject || workspaceOverlayOpen() || state.currentTask || state.taskStarting) return;
  let action;
  if (!event.ctrlKey && !event.metaKey && event.shiftKey && event.altKey && event.code === 'KeyF') action = formatCurrentDocument;
  const mod = event.ctrlKey || event.metaKey;
  if (mod && event.shiftKey && !event.altKey && event.key === 'Backspace' &&
      (!event.target.closest?.('input, textarea, [contenteditable="true"]') || event.target.closest?.('.monaco-editor')) &&
      !event.isComposing && event.keyCode !== 229) {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.repeat) void returnToLastEdit();
    return;
  }
  if (mod && event.altKey && !event.shiftKey && event.code === 'KeyS') action = saveAllFiles;
  if (mod && event.shiftKey && !event.altKey && event.code === 'KeyT' && state.closedTabs.length && !event.repeat) action = reopenClosedTab;
  if (mod && event.shiftKey && !event.altKey && event.code === 'KeyO') action = openMethodOutline;
  if (!mod && event.altKey && !event.shiftKey && event.key === 'ArrowLeft') action = () => traverseHistory(backLocations, forwardLocations);
  if (!mod && event.altKey && !event.shiftKey && event.key === 'ArrowRight') action = () => traverseHistory(forwardLocations, backLocations);
  if (action) {
    event.preventDefault();
    event.stopImmediatePropagation();
    void action();
  }
}, true);

function tabArchivePath(path) {
  if (path.startsWith(NESTED_XML_PATH_PREFIX)) {
    return path.slice(NESTED_XML_PATH_PREFIX.length).split(NESTED_XML_SEPARATOR)[0].replace(/%21/g, '!').replace(/%25/g, '%');
  }
  const prefix = 'sources/nested-jars/';
  const end = path.toLowerCase().indexOf('.jar/', prefix.length);
  return path.startsWith(prefix) && end >= 0 ? path.slice(prefix.length, end + 4) : '';
}

function shortestPathSuffix(path, others) {
  const parts = path.split('/');
  for (let count = 1; count < parts.length; count++) {
    const suffix = parts.slice(-count).join('/');
    if (!others.some(other => other === suffix || other.endsWith('/' + suffix))) return suffix;
  }
  return path;
}

function editorTabLabels(tabs) {
  const groups = new Map();
  const labels = new Map();
  for (const { path } of tabs) {
    const name = path.split('/').pop();
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(path);
  }
  for (const [name, paths] of groups) {
    for (const path of paths) {
      let label = name;
      if (paths.length > 1) {
        const archive = tabArchivePath(path);
        const others = paths.filter(other => other !== path);
        const archives = others.map(tabArchivePath).filter(other => other !== archive);
        const owner = archive ? shortestPathSuffix(archive, archives) : '主包';
        const peers = others.filter(other => tabArchivePath(other) === archive);
        const directory = value => value.slice(0, value.lastIndexOf('/'));
        label += ' · ' + owner;
        if (peers.length) label += ' · ' + shortestPathSuffix(directory(path), peers.map(directory));
      }
      labels.set(path, label);
    }
  }
  return labels;
}

async function revealCurrentFile() {
  const path = state.currentFilePath;
  const session = state.projectSessionId;
  if (!path || state.taskStarting || state.currentTask) return;
  try {
    await expandPathParents(path);
    if (session !== state.projectSessionId || path !== state.currentFilePath) return;
    if (elements.searchInput.value || elements.searchResults.childElementCount) clearSearchResults();
    renderCurrentTree(true);
    const item = elements.fileTree.querySelector('.tree-label.active');
    if (!item) {
      notify('当前文件已不在项目文件树中', NOTICE_TYPE_INFO);
      return;
    }
    item.focus({ preventScroll: true });
    item.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  } catch (error) {
    if (session === state.projectSessionId) notify('文件定位失败：' + error.message, NOTICE_TYPE_ERROR);
  }
}
document.getElementById('revealFileBtn').addEventListener('click', revealCurrentFile);

const READING_PREFS_KEY = 'jarpatch.editor.reading';
const CODE_FONT_SIZES = [12, 13.5, 14, 16, 18, 20, 24];
const DEFAULT_CODE_SIZE = 13.5;
const wrapControl = document.getElementById('wrapCode');
const sizeControl = document.getElementById('codeFontSize');

function readingOptions() {
  const fontSize = Number(sizeControl.value) || DEFAULT_CODE_SIZE;
  return { wordWrap: wrapControl.checked ? 'on' : 'off', fontSize, lineHeight: Math.round(fontSize * 1.6) };
}

function applyReadingOptions() {
  const options = readingOptions();
  elements.editor.setReadingOptions(options);
  state.unicodePreviewView?.setReadingOptions(options);
}

function initializeReadingOptions() {
  let prefs;
  try {
    prefs = JSON.parse(localStorage.getItem(READING_PREFS_KEY));
  } catch (error) {
    appendLog('代码阅读设置读取失败：' + error.message);
  }
  const size = CODE_FONT_SIZES.includes(prefs?.fontSize) ? prefs.fontSize : DEFAULT_CODE_SIZE;
  sizeControl.replaceChildren(...CODE_FONT_SIZES.map(value => new Option(value + ' px', value)));
  sizeControl.value = String(size);
  wrapControl.checked = prefs?.wrap === true;
  applyReadingOptions();
}

function saveReadingOptions() {
  applyReadingOptions();
  try {
    localStorage.setItem(READING_PREFS_KEY, JSON.stringify({ fontSize: Number(sizeControl.value), wrap: wrapControl.checked }));
  } catch (error) {
    notify('当前设置已应用，保存偏好失败：' + error.message, NOTICE_TYPE_ERROR);
  }
}
wrapControl.addEventListener('change', saveReadingOptions);
sizeControl.addEventListener('change', saveReadingOptions);

const editorMenus = [...document.querySelectorAll('.editor-menu')];
function closeEditorMenus(except) {
  for (const menu of editorMenus) if (menu !== except) menu.open = false;
}
document.addEventListener('click', event => {
  const menu = event.target.closest('.editor-menu');
  closeEditorMenus(event.target.closest('button') ? null : menu);
});
document.addEventListener('keydown', event => {
  const open = editorMenus.find(menu => menu.open);
  if (open && event.key === 'Escape') {
    event.preventDefault();
    event.stopImmediatePropagation();
    open.open = false;
    open.querySelector('summary').focus();
  }
  if (event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && event.code === 'KeyZ'
      && activeTab() && !workspaceOverlayOpen()) {
    event.preventDefault();
    event.stopImmediatePropagation();
    wrapControl.checked = !wrapControl.checked;
    saveReadingOptions();
  }
}, true);

function quickOpen() {
  return showLocationPicker('快速打开', async () => {
    const tree = state.currentTree;
    if (tree && tree === indexedTree) return fileIndex;
    const index = await api('/api/projects/' + state.currentProject.id + '/files/index');
    for (const row of index.files) {
      const nestedSource = row.path.startsWith('sources/nested-jars/');
      const nestedXml = row.path.startsWith(NESTED_XML_PATH_PREFIX);
      row.label = (nestedSource || nestedXml ? '子包' : '主包') + ' · ' + row.path;
    }
    if (tree && tree === state.currentTree) {
      indexedTree = tree;
      fileIndex = index;
    }
    return index;
  });
}

async function pickDraftTab() {
  if (state.savingTabsForCompile || state.currentSavePromise) return;
  const session = state.projectSessionId;
  await showLocationPicker('未保存的文件',
    () => ({ files: state.openTabs.filter(tabIsDirty).map(({ path }) => ({ path })) }),
    async row => {
      if (session !== state.projectSessionId) return;
      const tab = state.openTabs.find(item => item.path === row.path);
      if (!tab || !tabIsDirty(tab)) {
        notify('该文件已没有待编辑的草稿', NOTICE_TYPE_INFO);
        return;
      }
      if (await openFile(tab) && activeTab() === tab) {
        if (state.unicodePreviewOpen) closeUnicodePreview();
        elements.editor.focus();
      }
    });
}

async function reopenClosedTab(path = state.closedTabs[0]?.path) {
  if (!path || state.savingTabsForCompile || state.currentTask || state.taskStarting || workspaceOverlayOpen()) return;
  const entry = state.closedTabs.find(item => item.path === path);
  if (!entry) return;
  const session = state.projectSessionId;
  if (await openFile(entry, entry.encoding, entry.viewState) && session === state.projectSessionId && activeTab()?.path === path) {
    elements.editor.focus();
  }
}

document.getElementById('recentTabsBtn').addEventListener('click', () => {
  void showLocationPicker('最近关闭的标签', () => ({ files: state.closedTabs.map(({ path }) => ({ path })) }),
    row => reopenClosedTab(row.path));
});

async function acceptLocation() {
  const row = visibleRows[pickerList.selectedIndex];
  if (!row) return;
  picker.close();
  await openPickerRow(row);
}

pickerQuery.addEventListener('input', filterPicker);
pickerList.addEventListener('dblclick', acceptLocation);
picker.addEventListener('keydown', event => {
  if (event.isComposing || event.keyCode === 229) return;
  if (event.key === 'Enter' && (event.target === pickerQuery || event.target === pickerList)) {
    event.preventDefault();
    void acceptLocation();
  } else if (event.target === pickerQuery && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
    event.preventDefault();
    pickerList.selectedIndex = Math.min(visibleRows.length - 1, Math.max(0, pickerList.selectedIndex + (event.key === 'ArrowDown' ? 1 : -1)));
  }
});
document.getElementById('openFilePickerBtn').addEventListener('click', quickOpen);
document.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'p' && !event.shiftKey && !event.altKey && state.currentProject && !workspaceOverlayOpen()) {
    event.preventDefault();
    event.stopPropagation();
    void quickOpen();
  }
}, true);
