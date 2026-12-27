// 项目内的文件和 Java 符号位置共用键盘选择器。
const picker = document.getElementById('editorPicker');
const pickerQuery = document.getElementById('editorPickerQuery');
const pickerList = document.getElementById('editorPickerList');
const pickerStatus = document.getElementById('editorPickerStatus');
const pickerFolderBar = document.getElementById('pickerFolderBar');
const pickerFolderPath = document.getElementById('pickerFolderPath');
let pickerFolder = '';
const PICKER_LIMIT = 100;
const CLASS_PICKER_TITLE = '跳转到 Java 类';
const SURROUND_PICKER_TITLE = '包围代码';
const POSTFIX_PICKER_TITLE = '后缀补全';
const TEMPLATE_PICKER_TITLE = '插入 Java 模板';
const REFERENCE_TITLE = '查找引用';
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

function setPickerFolder(folder) {
  pickerFolder = folder;
  pickerFolderBar.hidden = !folder;
  pickerFolderPath.textContent = folder ? '目录范围 · ' + folder : '';
}

function inPickerFolder(path) {
  if (!pickerFolder || path.startsWith(pickerFolder)) return true;
  // 解压目录下的子包 XML 使用虚拟路径，按所属归档判断目录边界。
  return pickerFolder.startsWith('extracted/') && path.startsWith(NESTED_XML_PATH_PREFIX)
    && ('extracted/' + tabArchivePath(path)).startsWith(pickerFolder);
}

function filterPicker() {
  if (pickerQuery.dataset.mode === 'recent') {
    const terms = pickerQuery.value.toLowerCase().trim().split(/\s+/);
    const matches = pickerRows.filter(row => (!recentEditsOnly.checked || row.edited) &&
      terms.every(term => row.searchText.includes(term)));
    const hint = pickerRows.length ? '回车跳转 · 再按 ' + (macKeymap ? '⌘⇧E' : 'Ctrl+Shift+E') + ' 切换仅编辑位置'
      : '切换文件、跳转或编辑代码后，位置会出现在这里';
    renderPickerRows(matches, matches.length, hint);
    updateEverywherePreview();
    return;
  }
  if (pickerQuery.dataset.mode === 'everywhere') {
    filterEverywhere();
    return;
  }
  const input = pickerQuery.value.trim();
  const classes = pickerQuery.dataset.mode === 'classes';
  const files = classes || pickerQuery.dataset.mode === 'files';
  const target = files ? parseQuickOpenQuery(input) : { query: input };
  const exactPath = target.query.replaceAll('\\', '/');
  const query = exactPath.toLowerCase();
  const qualified = query.replaceAll('.', '/');
  const initials = files && /^[a-z]{2,}$/i.test(exactPath) ? query : '';
  const hasPosition = target.line !== undefined;
  let hint = pickerHint;
  let matches;
  if (hasPosition && ![target.line, target.column].every(value => Number.isSafeInteger(value) && value > 0)) {
    matches = [];
    hint = '行号和列号须为从 1 开始的整数';
  } else if (hasPosition && !query) {
    const tab = activeTab();
    matches = tab && (!classes || isJavaSourceFile(tab.path)) && inPickerFolder(tab.path)
      ? [{ path: tab.path, kind: tab.kind }] : [];
    hint = matches.length ? '' : '请在行号前输入该范围内的文件名';
  } else {
    matches = pickerRows.filter(row => {
      if (!inPickerFolder(row.path) || (classes && !isJavaSourceFile(row.path))) return false;
      if (target.stackFrame) return row.path === target.query || row.path.endsWith('/' + target.query);
      const relative = pickerFolder && row.path.startsWith(pickerFolder) ? row.path.slice(pickerFolder.length) : row.path;
      const path = relative.toLowerCase();
      return row.path === exactPath || path.includes(query) || path.includes(qualified)
        || (initials && row.initials?.startsWith(initials)) || Boolean(row.searchText?.toLowerCase().includes(query));
    });
    if ((query || pickerFolder) && files && !target.stackFrame) {
      const rank = row => {
        if (row.path === exactPath) return -1;
        const name = row.path.slice(row.path.lastIndexOf('/') + 1).toLowerCase();
        if (name === query || name === query + '.java') return 0;
        if (pickerFolder && row.path.startsWith(pickerFolder) && row.path.lastIndexOf('/') === pickerFolder.length - 1) return 1;
        if (name.startsWith(query)) return 2;
        return initials && row.initials?.startsWith(initials) ? 3 : 4;
      };
      matches.sort((a, b) => rank(a) - rank(b));
    }
  }
  const rows = matches.slice(0, PICKER_LIMIT);
  if (hasPosition && rows.length) {
    hint = ['第 ' + target.line + ' 行，第 ' + target.column + ' 列', hint].filter(Boolean).join(' · ');
  }
  renderPickerRows(hasPosition ? rows.map(row => ({ ...row, line: target.line, column: target.column })) : rows,
    matches.length, hint);
}

function renderPickerRows(rows, total, hint) {
  visibleRows = rows;
  pickerList.replaceChildren(...visibleRows.map(row => {
    const label = pickerFolder && row.path.startsWith(pickerFolder)
      ? row.path.slice(pickerFolder.length) : row.label || row.path;
    const option = new Option(label);
    if (row.label && row.path) option.title = row.path;
    return option;
  }));
  pickerList.selectedIndex = visibleRows.length ? 0 : -1;
  if (pickerQuery.dataset.mode === 'templates') updateEverywherePreview();
  pickerStatus.textContent = [total + ' 项' + (total > PICKER_LIMIT ? '，显示前 ' + PICKER_LIMIT + ' 项' : ''), hint].filter(Boolean).join(' · ');
}

async function showLocationPicker(title, loadRows, onSelect = jumpToLocation, initialQuery = '', folder = '') {
  if (!state.currentProject || state.taskStarting || state.currentTask || !window.jarPatchAuth.getCurrentUser() || workspaceOverlayOpen()) return;
  const request = ++pickerRequest;
  openPickerRow = onSelect;
  const session = state.projectSessionId;
  pickerRows = [];
  pickerHint = '正在读取…';
  setPickerFolder(folder);
  clearEverywhere();
  pickerQuery.dataset.mode = title === CLASS_PICKER_TITLE ? 'classes' : title === '快速打开' ? 'files' : 'locations';
  if (title === BOOKMARK_TITLE) pickerQuery.dataset.mode = 'bookmarks';
  if (title === PROBLEM_TITLE) pickerQuery.dataset.mode = 'problems';
  if (title === CHANGE_TITLE) pickerQuery.dataset.mode = 'changes';
  if (title === RECENT_LOCATION_TITLE) pickerQuery.dataset.mode = 'recent';
  if (title === TEMPLATE_PICKER_TITLE || title === POSTFIX_PICKER_TITLE) pickerQuery.dataset.mode = 'templates';
  recentFilter.hidden = title !== RECENT_LOCATION_TITLE;
  document.getElementById('editorPickerTitle').textContent = title;
  if (title === RECENT_LOCATION_TITLE) pickerQuery.placeholder = '按文件路径、行号或打开文件的代码筛选，空格分隔关键词';
  else if (title === NAMING_TITLE) pickerQuery.placeholder = '输入驼峰、下划线、短横线或英文名称';
  else if (title === SEARCH_HISTORY_TITLE) pickerQuery.placeholder = '按关键词、范围或路径查找搜索历史';
  else if (title === COMPARE_TABS_TITLE) pickerQuery.placeholder = '按文件名、路径或未保存状态筛选';
  else if (title === CLASS_PICKER_TITLE) pickerQuery.placeholder = '类名、首字母（如 OSI）或全限定类名';
  else if (title === SURROUND_PICKER_TITLE) pickerQuery.placeholder = '输入 if、try 等关键词，回车应用';
  else if (title === POSTFIX_PICKER_TITLE) pickerQuery.placeholder = '输入后缀或用途，如 sout、非空、循环';
  else if (title === TEMPLATE_PICKER_TITLE) pickerQuery.placeholder = '输入模板缩写或用途，如 psvm、打印、常量';
  else if (title === BOOKMARK_TITLE) pickerQuery.placeholder = '输入编号、路径或已打开文件中的行内容';
  else if (title === PROBLEM_TITLE) pickerQuery.placeholder = '按级别、行号、来源或消息筛选';
  else if (title === CHANGE_TITLE) pickerQuery.placeholder = '按改动类型、行号或行内容筛选';
  else if (title === REFERENCE_TITLE) pickerQuery.placeholder = '输入行号、代码片段或路径筛选引用';
  else if (pickerQuery.dataset.mode === 'files') pickerQuery.placeholder = '文件名、文件:行:列 或 Java 堆栈行';
  else pickerQuery.placeholder = title === '方法大纲' ? '输入方法名、参数类型或所属类' : '输入类名、文件名或路径';
  pickerQuery.value = initialQuery;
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
  if (event.key !== 'F8' || event.isComposing || !state.compileProblems.length || workspaceOverlayOpen()) return;
  event.preventDefault();
  event.stopPropagation();
  stepCompileProblem(event.shiftKey);
}, true);

const compareDialog = document.getElementById('editorCompare');
let baselineTracker = null;
let baselineRequest = 0;

function stopFileBaseline() {
  ++baselineRequest;
  setChangeBlocks(null);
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
      error => notify('差异标记计算失败：' + error.message, NOTICE_TYPE_ERROR), setChangeBlocks);
  } catch (error) {
    if (request === baselineRequest) notify('导入基线读取失败：' + error.message, NOTICE_TYPE_ERROR);
  }
}

compareDialog.addEventListener('cancel', event => {
  if (compareDialog.dataset.mode === 'recovery') event.preventDefault();
});

function compareText(title, diff, mode = 'baseline', editPosition = null) {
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
    label.title = text;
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
  let view;
  try {
    view = window.jarPatchEditor.createDiffView(document.getElementById('editorCompareHost'), diff,
      editPosition && (position => {
        compareDialog.close('edit');
        editPosition(position);
      }));
  } catch (error) {
    compareDialog.close();
    throw error;
  }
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
  ['referencesBtn', REFERENCE_TITLE, 'references'],
  ['implementationsBtn', '查找实现', 'implementation']
]) {
  document.getElementById(id).addEventListener('click', () =>
    showLocationPicker(title, () => elements.editor.symbolLocations(method, state.currentFilePath)));
}

// 声明和上下方法可能等待同一次解析。只接受最后一次跳转，期间打开过选择器也视为取消。
let symbolJumpRequest = 0;
function beginSymbolJump(origin) {
  const request = ++symbolJumpRequest;
  const pickerId = pickerRequest;
  const documentId = state.documentSessionId;
  const model = elements.editor.model;
  const version = model.getVersionId();
  return () => request === symbolJumpRequest && pickerId === pickerRequest &&
    documentId === state.documentSessionId && model === elements.editor.model && !model.isDisposed() &&
    version === model.getVersionId() && sameLocation(origin, currentLocation()) &&
    !navigationBlocked() && !state.unicodePreviewOpen;
}

async function lookupJavaDeclaration(target) {
  if (navigationBlocked() || state.unicodePreviewOpen) return;
  const tab = activeTab();
  if (!tab || !isJavaSourceFile(tab.path)) return;
  // 方法调用和构造表达式不会绑定到局部变量，不需要额外解析一次当前文件。
  if (target.call || target.construction) return openEverywhere('declarations', target);
  const current = beginSymbolJump(currentLocation());
  let local;
  try {
    local = await elements.editor.localBinding(target.range.getStartPosition());
  } catch (error) {
    if (!current()) return;
    notify('当前文件作用域解析失败，将查找项目同名声明：' + error.message, NOTICE_TYPE_INFO);
  }
  if (!current()) return;
  if (!local) return openEverywhere('declarations', target);
  if (local.line === target.range.startLineNumber && local.column === target.range.startColumn) {
    return showLocationPicker(REFERENCE_TITLE, () => elements.editor.localReferences(tab.path, local));
  }
  return jumpToLocation({ path: tab.path, kind: tab.kind, line: local.line, column: local.column });
}

const MAX_JUMP_HISTORY = 100;
const backLocations = [];
const forwardLocations = [];
let lastEditLocation = null;
const RECENT_LOCATION_TITLE = '最近位置';
const recentFilter = document.getElementById('recentLocationFilter');
const recentEditsOnly = document.getElementById('recentEditsOnly');
const recentLocationsBtn = document.getElementById('recentLocationsBtn');
let recentLocations = [];
let trackedRecent = [];

function trackRecentLocations() {
  trackedRecent = recentLocations.filter(entry => entry.path === state.currentFilePath);
  if (elements.editor.model) elements.editor.trackRecentLocations(trackedRecent);
}

function syncRecentLocations() {
  if (!trackedRecent.length || trackedRecent[0].path !== state.currentFilePath) return;
  const ranges = elements.editor.recentRanges();
  if (ranges.length !== trackedRecent.length) return;
  trackedRecent.forEach((entry, i) => {
    entry.line = ranges[i].startLineNumber;
    entry.column = ranges[i].startColumn;
  });
}

// 只保存会话内的坐标。相同行合并，后续浏览不会抹掉该行的编辑标记。
function recordRecentLocation(location, edited = false) {
  if (!location || editorSession?.loading) return;
  const latest = recentLocations[0];
  if (sameLocation(latest, location) && (!edited || latest.edited)) {
    if (edited) lastEditLocation = latest;
    return;
  }
  if (!edited) location = { ...location };
  const previous = recentLocations.find(entry => entry.path === location.path && entry.line === location.line);
  if (previous) {
    if (previous.edited && !edited) location = previous;
    recentLocations.splice(recentLocations.indexOf(previous), 1);
  }
  if (edited) location.edited = true;
  recentLocations.unshift(location);
  if (recentLocations.length > MAX_JUMP_HISTORY) recentLocations.pop();
  trackRecentLocations();
}

function showRecentLocations() {
  if (navigationBlocked() || state.currentSavePromise) return;
  closeEditorMenus();
  recentEditsOnly.checked = false;
  return showLocationPicker(RECENT_LOCATION_TITLE, () => {
    const models = new Map(state.openTabs.map(tab => [tab.path, tab.model]));
    // 删除多行后多个跟踪点可能落到同一行，保留最新位置及编辑标记。
    const unique = new Map();
    for (const entry of recentLocations) {
      const key = entry.path + ':' + entry.line;
      if (!unique.has(key)) unique.set(key, { ...entry });
      else if (entry.edited) unique.get(key).edited = true;
    }
    const files = Array.from(unique.values(), entry => {
      const model = models.get(entry.path);
      const preview = model && entry.line <= model.getLineCount()
        ? model.getLineContent(entry.line).trim().slice(0, METHOD_PREVIEW_CHARS) : '';
      const label = [entry.edited ? '编辑' : '浏览', entry.path + ':' + entry.line + ':' + entry.column,
        model ? preview : '已关闭'].filter(Boolean).join(' · ');
      return { ...entry, label, searchText: label.toLowerCase() };
    });
    return { files };
  }, openPickerLocation);
}

recentLocationsBtn.addEventListener('click', showRecentLocations);
recentEditsOnly.addEventListener('change', () => {
  filterPicker();
  pickerQuery.focus();
});

function refreshJumpButtons() {
  document.getElementById('navBackBtn').disabled = !backLocations.length;
  document.getElementById('navForwardBtn').disabled = !forwardLocations.length;
}

function resetJumpHistory() {
  recentLocations = [];
  trackedRecent = [];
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
    recordRecentLocation(location, true);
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
    if (from?.path === state.currentFilePath) recordRecentLocation(from);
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
    if (current?.path === state.currentFilePath) recordRecentLocation(current);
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

async function jumpToAdjacentMethod(previous) {
  if (navigationBlocked() || state.unicodePreviewOpen) return;
  const origin = currentLocation();
  if (!origin) return;
  const current = beginSymbolJump(origin);
  try {
    const { files } = await elements.editor.methodOutline(origin.path);
    if (!current()) return;
    const compare = row => row.line - origin.line || row.column - origin.column;
    const target = previous ? files.reverse().find(row => compare(row) < 0) : files.find(row => compare(row) > 0);
    if (target) await jumpToLocation(target);
    else notify(previous ? '前面没有其他方法' : '后面没有其他方法', NOTICE_TYPE_INFO);
  } catch (error) {
    if (current()) notify('方法跳转失败：' + error.message, NOTICE_TYPE_ERROR);
  }
}

function pickJavaTemplate(title) {
  const [button, prepare] = {
    [TEMPLATE_PICKER_TITLE]: ['insertTemplateBtn', () => elements.editor.prepareTemplate()],
    [POSTFIX_PICKER_TITLE]: ['postfixBtn', () => elements.editor.preparePostfix()],
    [SURROUND_PICKER_TITLE]: ['surroundCodeBtn', () => elements.editor.prepareSurround()]
  }[title];
  if (document.getElementById(button).disabled || navigationBlocked()) return;
  closeEditorMenus();
  const documentId = state.documentSessionId;
  let choices;
  return showLocationPicker(title, async () => {
    choices = await prepare();
    return choices;
  }, row => {
    if (documentId !== state.documentSessionId || state.unicodePreviewOpen || state.currentTask ||
        state.taskStarting || state.savingTabsForCompile || workspaceOverlayOpen()) return;
    try {
      choices.apply(row.path);
    } catch (error) {
      notify(error.message, NOTICE_TYPE_ERROR);
    }
  });
}

const extractVariableBtn = document.getElementById('extractVariableBtn');
let extractingVariable = false;
extractVariableBtn.addEventListener('click', async () => {
  const tab = activeTab();
  const documentId = state.documentSessionId;
  const active = () => tab && activeTab() === tab && documentId === state.documentSessionId &&
    !navigationBlocked() && !state.unicodePreviewOpen && !tab.readOnly && !extractVariableBtn.disabled &&
    !state.currentSavePromise && state.formattingTab !== tab;
  if (extractingVariable || !active()) return;
  closeEditorMenus();
  extractingVariable = true;
  try {
    await elements.editor.introduceVariable(active);
  } catch (error) {
    if (documentId === state.documentSessionId && activeTab() === tab) notify(error.message, NOTICE_TYPE_ERROR);
  } finally {
    extractingVariable = false;
  }
});

document.getElementById('surroundCodeBtn').addEventListener('click', () => pickJavaTemplate(SURROUND_PICKER_TITLE));
document.getElementById('postfixBtn').addEventListener('click', () => pickJavaTemplate(POSTFIX_PICKER_TITLE));
document.getElementById('insertTemplateBtn').addEventListener('click', () => pickJavaTemplate(TEMPLATE_PICKER_TITLE));
document.getElementById('methodOutlineBtn').addEventListener('click', openMethodOutline);
document.getElementById('saveAllBtn').addEventListener('click', () => saveAllFiles());
document.getElementById('lastEditBtn').addEventListener('click', returnToLastEdit);
document.getElementById('navBackBtn').addEventListener('click', () => traverseHistory(backLocations, forwardLocations));
document.getElementById('navForwardBtn').addEventListener('click', () => traverseHistory(forwardLocations, backLocations));

const ideaKeys = document.getElementById('ideaKeys');
const macKeymap = navigator.platform.startsWith('Mac');

function ideaTextFocus() {
  return ideaKeys.checked && !state.unicodePreviewOpen && elements.editor.hasTextFocus();
}

function closeTabTitle() {
  if (macKeymap) return '关闭标签（⌘W）';
  return ideaKeys.checked ? '关闭标签（Ctrl+F4）' : '关闭标签（Ctrl+W）';
}

// 工作台操作复用工具栏的可用状态和现有异步保存、跳转保护。
function ideaWorkspaceAction(event) {
  const mod = macKeymap ? event.metaKey : event.ctrlKey;
  if (mod && !event.altKey && !event.shiftKey && event.code === (macKeymap ? 'KeyO' : 'KeyN')) {
    return () => quickOpen('', '', true);
  }
  if (!ideaTextFocus()) return;
  if (mod && !event.altKey && !event.shiftKey && event.code === 'KeyJ' && !event.repeat &&
      !document.getElementById('insertTemplateBtn').disabled) return () => pickJavaTemplate(TEMPLATE_PICKER_TITLE);
  const tool = editingTools.find(item => item.code === event.code && item.mod === mod &&
    item.alt === event.altKey && item.shift === event.shiftKey && !item.button.disabled);
  if (tool) return () => { if (!event.repeat) tool.button.click(); };
  const generate = macKeymap ? event.metaKey && !event.ctrlKey && !event.altKey && event.code === 'KeyN'
    : !mod && event.altKey && event.code === 'Insert';
  if (generate && !event.shiftKey && !event.repeat && !document.getElementById('generateMembersBtn').disabled) {
    return () => document.getElementById('generateMembersBtn').click();
  }
  if (!mod && !event.altKey && event.shiftKey && event.code === 'F6' && !elements.editor.canRename()) {
    return () => document.getElementById('renameSymbolBtn').click();
  }
  if (mod && event.altKey && !event.shiftKey) {
    if (event.code === 'KeyD' && !event.repeat) return () => pickComparisonTab();
    if (event.code === 'KeyL') return formatCurrentDocument;
    if (event.code === 'KeyT') return () => pickJavaTemplate(SURROUND_PICKER_TITLE);
    if (event.code === 'KeyJ') return () => pickJavaTemplate(POSTFIX_PICKER_TITLE);
    if (event.code === 'KeyV' && !extractVariableBtn.disabled && !event.repeat) return () => extractVariableBtn.click();
    if (event.code === 'KeyB') return () => document.getElementById('implementationsBtn').click();
    if (event.code === 'KeyO') return () => elements.organizeImportsBtn.click();
  }
  if (mod && !event.altKey && !event.shiftKey && event.code === 'F12') return openMethodOutline;
  if (!mod && event.altKey && !event.shiftKey && event.code === 'F7') {
    return () => document.getElementById('referencesBtn').click();
  }
}

document.addEventListener('keydown', event => {
  if (event.isComposing || event.keyCode === 229 || event.getModifierState('AltGraph')) return;
  const mod = event.ctrlKey || event.metaKey;
  const closeWithW = event.code === 'KeyW' && (macKeymap || !ideaKeys.checked ||
    (!ideaTextFocus() && !event.target.closest?.('#editor, input, textarea, [contenteditable="true"]')));
  if (state.currentProject && mod && !event.altKey && !event.shiftKey && (closeWithW || event.code === 'F4')) {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.repeat && state.currentFilePath && !workspaceOverlayOpen()) void closeEditorTab(state.currentFilePath);
    return;
  }
  if (!state.currentProject || workspaceOverlayOpen() || state.currentTask || state.taskStarting) return;
  let action = ideaKeys.checked ? ideaWorkspaceAction(event) : null;
  if (!event.ctrlKey && !event.metaKey && event.shiftKey && event.altKey && event.code === 'KeyF') action = formatCurrentDocument;
  if (mod && event.altKey && !event.shiftKey && event.code === 'KeyC' && state.currentFilePath &&
      (!event.target.closest?.('input, textarea, [contenteditable="true"]') || event.target.closest?.('.monaco-editor'))) {
    action = () => copyCurrentFilePath(true);
  }
  if (!event.altKey && !state.savingTabsForCompile) {
    if (ideaKeys.checked && mod && event.shiftKey && event.code === 'KeyE' && !event.repeat &&
        (!event.target.closest?.('input, textarea, [contenteditable="true"]') || event.target.closest?.('.monaco-editor'))) {
      action = showRecentLocations;
    }
    if (mod && !event.shiftKey && event.code === 'KeyE' && state.openTabs.length && !state.currentSavePromise &&
        (!event.target.closest?.('input, textarea, [contenteditable="true"]') || event.target.closest?.('.monaco-editor'))) {
      action = pickOpenTab;
    }
    if (event.ctrlKey && !event.metaKey && event.key === 'Tab' && state.openTabs.length > 1) {
      action = () => switchAdjacentTab(event.shiftKey);
    }
  }
  if (mod && event.shiftKey && !event.altKey && event.key === 'Backspace' &&
      (!event.target.closest?.('input, textarea, [contenteditable="true"]') || event.target.closest?.('.monaco-editor'))) {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.repeat) void returnToLastEdit();
    return;
  }
  if (mod && event.altKey && !event.shiftKey && event.code === 'KeyS') action = saveAllFiles;
  if (mod && event.shiftKey && !event.altKey && event.code === 'KeyT' && state.closedTabs.length && !event.repeat) action = reopenClosedTab;
  if (mod && event.shiftKey && !event.altKey) {
    if (event.code === 'KeyO') action = ideaKeys.checked && macKeymap ? quickOpen : openMethodOutline;
    if (ideaKeys.checked && !macKeymap && event.code === 'KeyN') action = quickOpen;
  }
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

async function revealCurrentFile(manual = true) {
  if (manual) setEditorFocusMode(false);
  const path = state.currentFilePath;
  const session = state.projectSessionId;
  const documentId = state.documentSessionId;
  const revision = state.treeRevision;
  const current = () => session === state.projectSessionId && documentId === state.documentSessionId &&
    revision === state.treeRevision && path === state.currentFilePath && !state.taskStarting && !state.currentTask &&
    (manual || elements.followEditorFile.checked);
  if (!path || !current() || editorSession?.loading) return;
  try {
    let item = state.visibleTreeLabels.get(path);
    if (!item) {
      if (!state.currentTree && manual) await loadTree(state.currentProject.id);
      if (!current() || !state.currentTree || !await expandPathParents(path, false, current) || !current()) return;
      renderCurrentTree(true);
      item = state.visibleTreeLabels.get(path);
    }
    if (!item) {
      if (manual) notify('当前文件已不在项目文件树中', NOTICE_TYPE_INFO);
      return;
    }
    if (manual && !workspaceOverlayOpen()) item.focus({ preventScroll: true });
    item.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  } catch (error) {
    if (current()) notify('文件定位失败：' + error.message, NOTICE_TYPE_ERROR);
  }
}
document.getElementById('revealFileBtn').addEventListener('click', () => revealCurrentFile());

const READING_PREFS_KEY = 'jarpatch.editor.reading';
const CODE_FONT_SIZES = [12, 13.5, 14, 16, 18, 20, 24];
const DEFAULT_CODE_SIZE = 13.5;
const wrapControl = document.getElementById('wrapCode');
const sizeControl = document.getElementById('codeFontSize');
const columnModeBtn = document.getElementById('columnModeBtn');
const editingToolsMenu = document.getElementById('editingTools');
const NAMING_TITLE = '转换命名风格';
let columnMode = false;
let showWhitespace = false;

// 菜单、快捷键和随处搜索共用同一份操作表。列选择仅在本次项目会话生效。
const editingTools = [
  { id: 'column', label: '矩形列选择', aliases: 'column selection', code: macKeymap ? 'Digit8' : 'Insert',
    mod: macKeymap, alt: !macKeymap, shift: true, key: macKeymap ? '8' : 'Insert' },
  { id: 'whitespace', label: '显示空白字符', aliases: 'whitespace 空格 制表符', code: 'KeyW', alt: true, shift: true },
  { id: 'editor.fold', label: '折叠当前代码块', code: 'NumpadSubtract', key: '小键盘 −', group: true },
  { id: 'editor.unfold', label: '展开当前代码块', code: 'NumpadAdd', key: '小键盘 +' },
  { id: 'editor.foldAll', label: '全部折叠', code: 'NumpadSubtract', key: '小键盘 −', shift: true },
  { id: 'editor.unfoldAll', label: '全部展开', code: 'NumpadAdd', key: '小键盘 +', shift: true },
  { id: 'editor.action.sortLinesAscending', label: '选中行升序排列', aliases: '排序', code: 'KeyA', lines: true, group: true },
  { id: 'editor.action.sortLinesDescending', label: '选中行降序排列', aliases: '排序', code: 'KeyZ', lines: true },
  { id: 'editor.action.removeDuplicateLines', label: '选中行去重', aliases: '删除重复行', code: 'KeyD', lines: true },
  { id: 'editor.action.reverseLines', label: '反转选中行顺序', aliases: '倒序', code: 'KeyR', lines: true },
  { id: 'trimSelected', label: '清理选中行尾空白', aliases: 'trim 空格 制表符', code: 'KeyT', lines: true },
  { id: 'deleteBlank', label: '删除选区内空白行', aliases: '删除空行', code: 'KeyB', lines: true },
  { id: 'editor.action.insertCursorAbove', label: '向上追加光标', code: 'ArrowUp', key: '↑', alt: true, group: true },
  { id: 'editor.action.insertCursorBelow', label: '向下追加光标', code: 'ArrowDown', key: '↓', alt: true },
  { id: 'editor.action.insertCursorAtEndOfEachLineSelected', label: '选区各行末尾添加光标',
    code: 'KeyI', mod: false, shift: true, alt: true },
  { id: 'editor.action.moveSelectionToNextFindMatch', label: '跳过当前匹配', aliases: '下一个匹配', code: 'KeyK', mod: false, alt: true },
  { id: 'editor.action.focusPreviousCursor', label: '上一个主光标', code: 'BracketLeft', key: '[', alt: true, shift: true, writable: true },
  { id: 'editor.action.focusNextCursor', label: '下一个主光标', code: 'BracketRight', key: ']', alt: true, shift: true, writable: true },
  { id: 'editor.action.selectToBracket', label: '选中配对括号及内容', code: 'KeyM', alt: true, shift: true, group: true },
  { id: 'editor.action.removeBrackets', label: '移除配对括号', code: 'Backspace', key: '⌫', alt: true, writable: true },
  { id: 'naming', label: NAMING_TITLE + '…', aliases: '驼峰 下划线 短横线 camel pascal snake kebab',
    code: 'KeyU', alt: true, shift: true, writable: true }
].map(item => {
  const tool = { mod: true, alt: Boolean(item.lines), shift: Boolean(item.lines), writable: Boolean(item.lines), ...item };
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'editor-btn' + (item.group ? ' group-start' : '');
  const shortcut = document.createElement('small');
  shortcut.textContent = [tool.mod && (macKeymap ? '⌘' : 'Ctrl'), tool.alt && (macKeymap ? '⌥' : 'Alt'),
    tool.shift && (macKeymap ? '⇧' : 'Shift'), item.key || item.code.slice(3)].filter(Boolean).join(macKeymap ? '' : '+');
  button.append(item.label, shortcut);
  if (item.lines) button.title = '处理单个选区覆盖的整行，可撤销';
  button.addEventListener('click', () => runEditingTool(tool));
  document.getElementById('editingToolList').append(button);
  return { ...tool, button, shortcut };
});

function refreshEditingTools() {
  const tab = activeTab();
  const hidden = !tab || state.unicodePreviewOpen || Boolean(state.currentTask || state.taskStarting);
  editingToolsMenu.hidden = hidden;
  columnModeBtn.hidden = hidden || !columnMode;
  for (const tool of editingTools) {
    tool.shortcut.hidden = !ideaKeys.checked;
    tool.button.disabled = hidden || Boolean(tool.writable && (tab.readOnly || elements.editor.disabled ||
      state.formattingTab === tab || state.currentSavePromise || state.savingTabsForCompile));
    if (tool.id === 'column') tool.button.setAttribute('aria-pressed', String(columnMode));
    if (tool.id === 'whitespace') tool.button.setAttribute('aria-pressed', String(showWhitespace));
  }
}

function setColumnMode(enabled) {
  columnMode = enabled;
  elements.editor.setReadingOptions({ columnSelection: enabled });
  refreshEditingTools();
}

async function runEditingTool(tool) {
  const tab = activeTab();
  if (!tab || navigationBlocked() || state.unicodePreviewOpen) return;
  closeEditorMenus();
  if (tool.id === 'column') {
    setColumnMode(!columnMode);
    elements.editor.focus();
    return;
  }
  if (tool.id === 'whitespace') {
    showWhitespace = !showWhitespace;
    saveReadingOptions();
    refreshEditingTools();
    elements.editor.focus();
    return;
  }
  const writable = () => activeTab() === tab && !tab.readOnly && !elements.editor.disabled &&
    !state.unicodePreviewOpen && state.formattingTab !== tab && !state.currentSavePromise && !navigationBlocked();
  if (tool.writable && !writable()) return;
  try {
    if (tool.id === 'naming') {
      const plan = elements.editor.prepareNamingStyles();
      const documentId = state.documentSessionId;
      return showLocationPicker(NAMING_TITLE, () => ({
        files: plan.files, hint: '只改所选文本或光标处单词，不更新引用 · 回车转换'
      }), async row => {
        if (state.documentSessionId !== documentId || !writable()) return;
        try {
          const message = await plan.apply(row.path);
          if (message) notify(message, NOTICE_TYPE_INFO);
        } catch (error) {
          notify(error.message, NOTICE_TYPE_ERROR);
        }
      });
    }
    const message = await elements.editor.runEditingAction(tool);
    if (typeof message === 'string' && activeTab() === tab) notify(message, NOTICE_TYPE_INFO);
  } catch (error) {
    notify(error.message, NOTICE_TYPE_ERROR);
  }
}

columnModeBtn.addEventListener('click', () => {
  setColumnMode(false);
  elements.editor.focus();
});

function readingOptions() {
  const fontSize = Number(sizeControl.value) || DEFAULT_CODE_SIZE;
  return { wordWrap: wrapControl.checked ? 'on' : 'off', renderWhitespace: showWhitespace ? 'all' : 'selection',
    fontSize, lineHeight: Math.round(fontSize * 1.6) };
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
  showWhitespace = prefs?.showWhitespace === true;
  ideaKeys.checked = prefs?.ideaKeys !== false;
  applyEditorKeymap();
  elements.followEditorFile.checked = prefs?.followFile === true;
  applyReadingOptions();
}

function saveReadingOptions() {
  applyReadingOptions();
  try {
    localStorage.setItem(READING_PREFS_KEY, JSON.stringify({
      fontSize: Number(sizeControl.value), wrap: wrapControl.checked, followFile: elements.followEditorFile.checked,
      ideaKeys: ideaKeys.checked, showWhitespace
    }));
  } catch (error) {
    notify('当前设置已应用，保存偏好失败：' + error.message, NOTICE_TYPE_ERROR);
  }
}
function applyEditorKeymap() {
  elements.editor.setIdeaKeymap(ideaKeys.checked);
  refreshEditingTools();
  everywhereBtn.title = ideaKeys.checked ? '随处搜索（连按两次 Shift）' : '随处搜索';
  for (const button of elements.editorTabs.querySelectorAll('.editor-tab-close')) button.title = closeTabTitle();
  const openKey = macKeymap ? '⌘⇧O' : 'Ctrl+Shift+N';
  document.getElementById('openFilePickerBtn').title = ideaKeys.checked
    ? '快速打开（' + openKey + '）' : '快速打开（Ctrl+P / ⌘P）';
  document.getElementById('methodOutlineBtn').title = ideaKeys.checked
    ? '当前 Java 文件的方法（' + (macKeymap ? '⌘F12' : 'Ctrl+F12') + '）' : '当前 Java 文件的方法（Ctrl+Shift+O）';
}
ideaKeys.addEventListener('change', () => {
  applyEditorKeymap();
  saveReadingOptions();
});
wrapControl.addEventListener('change', saveReadingOptions);
sizeControl.addEventListener('change', saveReadingOptions);
// 使用已有字号档位，避免 Electron 整个工作台跟随编辑区缩放。
const ZOOM_WHEEL_INTERVAL_MS = 90;
let lastCodeZoom = -Infinity;
function zoomCode(event) {
  if (!(event.ctrlKey || (macKeymap && event.metaKey)) || event.altKey || event.shiftKey ||
      !event.deltaY || !activeTab() || workspaceOverlayOpen()) return;
  event.preventDefault();
  event.stopPropagation();
  if (event.timeStamp - lastCodeZoom < ZOOM_WHEEL_INTERVAL_MS) return;
  lastCodeZoom = event.timeStamp;
  const index = sizeControl.selectedIndex - Math.sign(event.deltaY);
  if (index < 0 || index >= CODE_FONT_SIZES.length) return;
  sizeControl.selectedIndex = index;
  saveReadingOptions();
}
for (const id of ['editor', 'unicodePreview']) {
  document.getElementById(id).addEventListener('wheel', zoomCode, { capture: true, passive: false });
}
document.getElementById('followEditorFile').addEventListener('change', () => {
  saveReadingOptions();
  if (elements.followEditorFile.checked) void revealCurrentFile(false);
});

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

// 快速打开与随处搜索共用同一棵文件树的请求，避免连续开关弹窗时重复遍历归档。
function loadProjectFileIndex() {
  const tree = state.currentTree;
  if (tree && tree === indexedTree) return fileIndex;
  const pending = readProjectFileIndex();
  if (tree) {
    indexedTree = tree;
    fileIndex = pending;
    pending.catch(() => {
      if (fileIndex === pending) {
        indexedTree = null;
        fileIndex = null;
      }
    });
  }
  return pending;
}

async function readProjectFileIndex() {
  const index = await api('/api/projects/' + state.currentProject.id + '/files/index');
  for (const row of index.files) {
    if (isJavaSourceFile(row.path)) {
      const name = row.path.slice(row.path.lastIndexOf('/') + 1, -JAVA_FILE_EXTENSION.length);
      row.initials = name.replace(/[^A-Z]/g, '').toLowerCase();
    }
    const nestedSource = row.path.startsWith('sources/nested-jars/');
    const nestedXml = row.path.startsWith(NESTED_XML_PATH_PREFIX);
    row.label = (nestedSource || nestedXml ? '子包' : '主包') + ' · ' + row.path;
  }
  return index;
}

async function openPickerLocation(row) {
  if (await jumpToLocation(row) && !workspaceOverlayOpen()) {
    (state.unicodePreviewOpen ? state.unicodePreviewView : elements.editor).focus();
  }
}

function quickOpen(initialQuery = '', folder = '', classesOnly = false) {
  return showLocationPicker(classesOnly ? CLASS_PICKER_TITLE : '快速打开',
    loadProjectFileIndex, openPickerLocation, initialQuery, folder);
}

async function activateOpenTab(tab, editDraft = false) {
  if (!tab || tab.closing || workspaceOverlayOpen() || state.savingTabsForCompile) return;
  closeEditorMenus();
  if (!await openFile(tab) || activeTab() !== tab || workspaceOverlayOpen()) return;
  if (editDraft && state.unicodePreviewOpen) closeUnicodePreview();
  (state.unicodePreviewOpen ? state.unicodePreviewView : elements.editor).focus();
}

function switchAdjacentTab(backward) {
  const tabs = state.openTabs;
  const index = tabs.indexOf(activeTab());
  const next = index < 0 ? (backward ? tabs.length - 1 : 0)
    : (index + (backward ? -1 : 1) + tabs.length) % tabs.length;
  return activateOpenTab(tabs[next]);
}

function tabPickerRows(tabs) {
  const current = activeTab();
  const labels = editorTabLabels(tabs);
  return tabs.map(tab => {
    const tags = [tab === current && '当前', tab.pinned && '已固定', tab.model && tabIsDirty(tab) && '未保存'];
    const label = [labels.get(tab.path), ...tags, tab.path].filter(Boolean).join(' · ');
    return { path: tab.path, label, searchText: label };
  });
}

async function pickOpenTab(draftsOnly = false) {
  if (state.savingTabsForCompile || state.currentSavePromise) return;
  const session = state.projectSessionId;
  closeEditorMenus();
  const current = activeTab();
  const tabs = state.openTabs.filter(tab => !draftsOnly || tabIsDirty(tab));
  if (!draftsOnly) {
    // 当前文件放在末尾，打开列表直接回车即可切回刚才阅读的文件。
    tabs.sort((a, b) => Number(a === current) - Number(b === current) || b.lastVisit - a.lastVisit);
  }
  await showLocationPicker(draftsOnly ? '未保存的文件' : '已打开的文件',
    () => ({ files: tabPickerRows(tabs), hint: draftsOnly ? '' : '按最近使用排序，当前文件排在最后 · 回车切换' }),
    async row => {
      if (session !== state.projectSessionId) return;
      const tab = state.openTabs.find(item => item.path === row.path);
      if (!tab || (draftsOnly && !tabIsDirty(tab))) {
        notify(draftsOnly ? '该文件已没有待编辑的草稿' : '该标签已关闭', NOTICE_TYPE_INFO);
        return;
      }
      await activateOpenTab(tab, draftsOnly);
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
  void showLocationPicker('最近关闭的标签', () => ({ files: tabPickerRows(state.closedTabs) }),
    row => reopenClosedTab(row.path));
});

async function acceptLocation() {
  const row = visibleRows[pickerList.selectedIndex];
  if (!row) return;
  const accept = openPickerRow;
  picker.close();
  await accept(row);
}

picker.addEventListener('close', () => {
  if (picker.open) return;
  recentFilter.hidden = true;
  if (pickerQuery.dataset.mode === 'recent') {
    pickerList.replaceChildren();
    pickerQuery.value = '';
  }
  clearEverywhere();
  openPickerRow = jumpToLocation;
  pickerRows = [];
  visibleRows = [];
});
pickerQuery.addEventListener('input', filterPicker);
document.getElementById('pickerAllFilesBtn').addEventListener('click', () => {
  setPickerFolder('');
  filterPicker();
  pickerQuery.focus();
});
pickerList.addEventListener('dblclick', acceptLocation);
picker.addEventListener('keydown', event => {
  if (event.isComposing || event.keyCode === 229) return;
  if (pickerQuery.dataset.mode === 'recent' && (event.ctrlKey || event.metaKey) &&
      event.shiftKey && !event.altKey && event.code === 'KeyE') {
    event.preventDefault();
    if (!event.repeat) recentEditsOnly.click();
    return;
  }
  if (event.key === 'Enter' && (event.target === pickerQuery || event.target === pickerList)) {
    event.preventDefault();
    if (event.shiftKey && pickerQuery.dataset.mode === 'changes') {
      const row = visibleRows[pickerList.selectedIndex];
      if (row && row.path === state.currentFilePath) {
        picker.close();
        showFileChanges(row.line);
      }
      return;
    }
    void acceptLocation();
  } else if (event.target === pickerQuery && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
    event.preventDefault();
    pickerList.selectedIndex = Math.min(visibleRows.length - 1, Math.max(0, pickerList.selectedIndex + (event.key === 'ArrowDown' ? 1 : -1)));
    if (everywhere || ['recent', 'templates'].includes(pickerQuery.dataset.mode)) updateEverywherePreview();
  }
});
document.getElementById('openFilePickerBtn').addEventListener('click', () => quickOpen());
document.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'p' && !event.shiftKey && !event.altKey && state.currentProject && !workspaceOverlayOpen()) {
    if (event.isComposing || event.keyCode === 229 || (ideaTextFocus() && elements.editor.hasParameterHints())) return;
    event.preventDefault();
    event.stopPropagation();
    void quickOpen();
  }
}, true);
