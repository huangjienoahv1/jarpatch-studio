// 工作台统一入口。每次打开只取一次文件索引和当前文件大纲，正文搜索仍由用户显式触发。
const everywhereBtn = document.getElementById('everywhereBtn');
const everywhereScopes = document.getElementById('everywhereScopes');
const everywherePreview = document.getElementById('everywherePreview');
const scopeButtons = [...everywhereScopes.querySelectorAll('[data-scope]')];
const SHIFT_TAP_MS = 350;
const DOUBLE_SHIFT_MS = 450;
const SEARCH_PREFIXES = { '>': 'actions', '#': 'methods', '@': 'bookmarks' };
let everywhere = null;

function clearEverywhere() {
  cancelMethodSearch(everywhere);
  everywhere = null;
  everywhereScopes.hidden = true;
  everywherePreview.replaceChildren();
  everywherePreview.hidden = true;
}

// 优先预览已打开的草稿，其次使用项目方法搜索附带的片段，不额外读取文件或打开标签。
function updateEverywherePreview() {
  const row = visibleRows[pickerList.selectedIndex];
  const model = row?.line && state.openTabs.find(tab => tab.path === row.path)?.model;
  everywherePreview.replaceChildren();
  everywherePreview.hidden = true;
  if (row?.previewTemplate) {
    const code = document.createElement('pre');
    code.textContent = row.previewTemplate() || '等待填写';
    everywherePreview.append(code);
    everywherePreview.hidden = false;
    return;
  }
  if (!row?.line || (!model && !row.preview) || model?.isDisposed()) return;
  if (model && row.line > model.getLineCount()) return;
  const first = model ? Math.max(1, row.line - 1) : row.first;
  const last = model ? Math.min(model.getLineCount(), row.line + 1) : first + row.preview.length - 1;
  const width = String(last).length;
  for (let line = first; line <= last; line++) {
    const item = document.createElement('div');
    if (line === row.line) item.className = 'target-line';
    const text = model ? model.getLineContent(line).slice(0, METHOD_PREVIEW_CHARS) : row.preview[line - first];
    item.textContent = String(line).padStart(width) + '  ' + text;
    everywherePreview.append(item);
  }
  everywherePreview.hidden = false;
}

function everywhereActions() {
  // 只列出明确支持的工作台操作，仍由原按钮判断可用状态、执行和处理异常。
  const entries = [
    ['openFilePickerBtn', '快速打开文件', 'open file'],
    ['openTabsBtn', '已打开的文件', 'recent tabs'],
    ['recentTabsBtn', '最近关闭的标签', 'reopen closed'],
    ['recentLocationsBtn', '最近位置', 'recent locations 编辑历史 Ctrl Shift E'],
    ['methodOutlineBtn', '方法大纲', 'structure methods'],
    ['findInEditorBtn', '查找当前文件', 'find 搜索'],
    ['revealFileBtn', '在文件树中定位', 'locate tree'],
    ['fileBaselineBtn', '查看文件改动', 'diff 比较 差异'],
    ['compareTabsBtn', '与其他标签对比', 'compare tabs diff 对比文件 Ctrl Alt D'],
    ['copyFileLocationBtn', '复制当前位置', 'copy path 路径'],
    ['referencesBtn', '查找引用', 'references usages'],
    ['implementationsBtn', '查找实现', 'implementation'],
    ['renameSymbolBtn', '重命名符号', 'rename'],
    ['generateMembersBtn', '生成 Getter、Setter、构造器和对象方法', 'generate constructor equals hashCode toString 生成代码 构造方法'],
    ['quickFixBtn', '快速修复', 'quick fix'],
    ['surroundCodeBtn', '包围代码', 'surround'],
    ['extractVariableBtn', '提取局部变量', 'introduce extract variable 重构 Ctrl Alt V'],
    ['postfixBtn', '后缀补全', 'postfix'],
    ['insertTemplateBtn', '插入 Java 模板', 'live templates snippet Ctrl J'],
    ['unicodePreviewBtn', state.unicodePreviewOpen ? '返回原文' : '中文预览', 'unicode'],
    ['focusEditorBtn', focusEditorBtn.textContent, 'focus 专注编辑'],
    ['settingsBtn', '开发能力设置', 'jdk jdt ai settings'],
    ['helpBtn', '离线帮助', 'help 手册 快捷键']
  ];
  const actions = entries.flatMap(([id, label, aliases]) => {
    const button = document.getElementById(id);
    if (!button || button.disabled || button.closest('[hidden]')) return [];
    return [{ label, searchText: label + ' ' + aliases, run: () => button.click() }];
  });
  if (!elements.searchHistoryBtn.disabled) {
    actions.push({ label: SEARCH_HISTORY_TITLE, searchText: SEARCH_HISTORY_TITLE + ' recent search history', run: showProjectSearchHistory });
  }
  if (!editingToolsMenu.hidden) {
    for (const tool of editingTools) {
      if (tool.button.disabled) continue;
      const enabled = tool.button.getAttribute('aria-pressed') === 'true';
      const label = tool.label + (enabled ? '（已开启）' : '');
      actions.push({ label, searchText: [label, tool.id, tool.aliases, tool.shortcut.textContent].join(' '),
        run: () => tool.button.click() });
    }
  }
  return actions;
}

function openEverywhere(scope = 'all', definition = null) {
  if (navigationBlocked() || everywhereBtn.disabled || !window.jarPatchAuth.getCurrentUser()) return;
  closeEditorMenus();
  const tab = activeTab();
  const recent = state.openTabs.slice().sort((a, b) =>
    Number(a === tab) - Number(b === tab) || b.lastVisit - a.lastVisit);
  const byPath = new Set(recent.map(item => item.path));
  const closed = state.closedTabs.filter(item => !byPath.has(item.path));
  const tabs = [...recent, ...closed];
  const session = {
    project: state.projectSessionId, document: state.documentSessionId, tab,
    scope, definition, pending: new Set(), hints: new Map(),
    recent: tabPickerRows(tabs).map((row, index) => ({
      ...row, closed: index >= recent.length, kind: tabs[index].kind
    })),
    actions: everywhereActions(), bookmarks: bookmarkRows()
  };
  everywhere = session;
  ++pickerRequest;
  setPickerFolder('');
  pickerQuery.dataset.mode = 'everywhere';
  recentFilter.hidden = true;
  pickerQuery.value = definition?.name || '';
  document.getElementById('editorPickerTitle').textContent = '随处搜索';
  everywhereScopes.hidden = false;
  openPickerRow = async row => {
    if (state.projectSessionId !== session.project || state.documentSessionId !== session.document || navigationBlocked()) return;
    if (row.run) return row.run();
    if (row.closed && !row.line) return reopenClosedTab(row.path);
    return openPickerLocation(row);
  };
  picker.showModal();
  pickerQuery.focus();
  if (definition) pickerQuery.select();
  filterEverywhere();
}

async function loadEverywhereSource(session, scope) {
  if (session[scope] || session.pending.has(scope)) return;
  if (scope === 'methods' && (!isJavaSourceFile(session.tab?.path) || state.unicodePreviewOpen)) {
    session.methods = [];
    session.hints.set(scope, '请先打开 Java 源码');
    return;
  }
  session.pending.add(scope);
  try {
    const result = scope === 'files' ? await loadProjectFileIndex() : await elements.editor.methodOutline(session.tab.path);
    session[scope] = result.files;
    if (result.warnings?.length) session.hints.set(scope,
      '文件索引有 ' + result.warnings.length + ' 条提示：' + result.warnings[0]);
  } catch (error) {
    session[scope] = [];
    session.hints.set(scope, (scope === 'files' ? '文件索引' : '方法大纲') + '：' + error.message);
  } finally {
    session.pending.delete(scope);
    if (everywhere === session && picker.open && pickerQuery.dataset.mode === 'everywhere' &&
        state.projectSessionId === session.project && state.documentSessionId === session.document) {
      filterEverywhere(true);
    }
  }
}

function everywhereQuery() {
  const input = pickerQuery.value.trim();
  if (input.startsWith('##')) return { scope: 'symbols', input: input.slice(2).trim() };
  const prefix = SEARCH_PREFIXES[input[0]];
  return { scope: prefix || everywhere.scope, input: prefix ? input.slice(1).trim() : input };
}

function filterEverywhere(preserveSelection = false) {
  const session = everywhere;
  if (!session) return;
  const selected = preserveSelection && session.navigated ? visibleRows[pickerList.selectedIndex] : null;
  if (!preserveSelection) session.navigated = false;
  const { scope, input } = everywhereQuery();
  pickerQuery.placeholder = scope === 'declarations' ? '完整名称，区分大小写，可追加参数类型或路径'
    : scope === 'symbols' ? '方法名或 类名#方法名，可追加参数类型或路径'
      : '文件名或路径:行:列，# 本文件方法，## 项目方法，> 操作，@ 书签';
  for (const button of scopeButtons) button.setAttribute('aria-pressed', String(button.dataset.scope === scope));
  if (scope === 'symbols' || scope === 'declarations') {
    const job = projectMethodResults(session, input, scope === 'declarations');
    renderEverywhereResults(job.rows, job.total, job.hint, selected);
    return;
  }
  cancelMethodSearch(session);
  const all = scope === 'all';
  const target = all || scope === 'files' ? parseQuickOpenQuery(input) : { query: input };
  const positioned = target.line !== undefined;
  if (positioned && ![target.line, target.column].every(value => Number.isSafeInteger(value) && value > 0)) {
    renderPickerRows([], 0, '行号和列号须为从 1 开始的整数');
    updateEverywherePreview();
    return;
  }
  const query = target.query.replaceAll('\\', '/').toLowerCase();
  const terms = query.split(/\s+/).filter(Boolean);
  const qualified = query.replaceAll('.', '/');
  const buckets = [[], [], [], [], []];
  let total = 0;
  function add(row, category, rank) {
    total++;
    if (buckets[rank].length >= PICKER_LIMIT) return;
    const location = positioned ? ' · ' + target.line + ':' + target.column : '';
    const result = { ...row, label: category + '  ·  ' + (row.label || row.path) + location };
    if (positioned) Object.assign(result, { line: target.line, column: target.column });
    buckets[rank].push(result);
  }
  const requested = [];
  if (positioned && !query) {
    if (session.tab) add({ path: session.tab.path, kind: session.tab.kind }, '当前', 0);
    else {
      renderPickerRows([], 0, '请先打开文件，或在行号前输入文件名');
      updateEverywherePreview();
      return;
    }
  } else if (all || scope === 'files') {
    const recentPaths = new Set();
    function matchFile(row, category, recent) {
      if (target.stackFrame && row.path !== target.query && !row.path.endsWith('/' + target.query)) return;
      const path = row.path.toLowerCase();
      const file = path.slice(path.lastIndexOf('/') + 1);
      const initials = row.initials ?? (recent && isJavaSourceFile(row.path)
        ? row.path.split('/').pop().replace(/\.java$/i, '').replace(/[^A-Z]/g, '').toLowerCase() : '');
      const exact = path === query || file === query || file === query + JAVA_FILE_EXTENSION;
      const starts = file.startsWith(query);
      const abbreviated = query.length >= 2 && initials.startsWith(query);
      if (!target.stackFrame && !exact && !starts && !abbreviated && !path.includes(qualified) &&
          !terms.every(term => path.includes(term) || (recent && row.searchText.toLowerCase().includes(term)))) return;
      add(row, category, exact || target.stackFrame ? 0 : recent ? 1 : starts || abbreviated ? 2 : 4);
    }
    for (const row of session.recent) {
      recentPaths.add(row.path);
      matchFile(row, row.closed ? '已关闭' : '已打开', true);
    }
    if (query || scope === 'files') {
      requested.push('files');
      void loadEverywhereSource(session, 'files');
      for (const row of session.files || []) {
        if (!recentPaths.has(row.path)) matchFile(row, '文件', false);
      }
    }
  }
  if (!positioned) {
    if (scope === 'methods' || (all && query && isJavaSourceFile(session.tab?.path) && !state.unicodePreviewOpen)) {
      requested.push('methods');
      void loadEverywhereSource(session, 'methods');
    }
    for (const [key, category] of [['methods', '方法'], ['actions', '操作'], ['bookmarks', '书签'], ['problems', '问题']]) {
      if ((!all && key !== scope) || (all && !query && key === 'methods')) continue;
      const rows = key === 'problems' ? currentProblemRows() : session[key] || [];
      for (const row of rows) {
        const text = (row.searchText || row.label).toLowerCase();
        if (!terms.every(term => text.includes(term))) continue;
        const exact = query && (row.label.toLowerCase() === query || (key === 'methods' && text.includes(' · ' + query + '(')));
        add(row, category, exact ? 0 : text.startsWith(query) ? 2 : 3);
      }
    }
  }
  const hints = requested.flatMap(key => {
    if (session.pending.has(key)) return [key === 'files' ? '正在加载文件' : '正在读取方法'];
    return session.hints.has(key) ? [session.hints.get(key)] : [];
  });
  if (input) hints.push('Shift+回车转到项目搜索');
  if (!input) hints.push('Tab 切换范围 · ↑↓ 选择 · 回车打开');
  renderEverywhereResults(buckets, total, hints.join(' · '), selected);
}

function renderEverywhereResults(buckets, total, hint, selected) {
  const rows = buckets.flat().slice(0, PICKER_LIMIT);
  if (selected && rows.length === PICKER_LIMIT && !rows.some(row => row.label === selected.label)) {
    rows[rows.length - 1] = selected;
  }
  renderPickerRows(rows, total, hint);
  if (selected) {
    const index = visibleRows.findIndex(row => row.label === selected.label);
    if (index >= 0) pickerList.selectedIndex = index;
  }
  updateEverywherePreview();
}

function selectEverywhereScope(scope) {
  everywhere.definition = null;
  pickerQuery.value = everywhereQuery().input;
  everywhere.scope = scope;
  filterEverywhere();
  pickerQuery.focus();
}

everywhereBtn.addEventListener('click', () => openEverywhere());
// 开始筛选或浏览后，保留用户的选择，不因剩余批次完成而自动关闭弹窗。
pickerQuery.addEventListener('input', () => {
  if (everywhere) everywhere.definition = null;
}, true);
picker.addEventListener('pointerdown', () => {
  if (everywhere) everywhere.navigated = true;
}, true);
document.addEventListener('keydown', event => {
  if (!ideaKeys.checked || event.isComposing || event.keyCode === 229 || event.getModifierState('AltGraph') ||
      !event.altKey || !event.shiftKey || !(macKeymap ? event.metaKey : event.ctrlKey) ||
      event.code !== 'KeyN' || navigationBlocked()) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  if (!event.repeat) openEverywhere('symbols');
}, true);
for (const button of scopeButtons) {
  button.addEventListener('click', () => selectEverywhereScope(button.dataset.scope));
}
pickerList.addEventListener('change', () => {
  if (['recent', 'templates'].includes(pickerQuery.dataset.mode)) updateEverywherePreview();
  if (everywhere) {
    everywhere.navigated = true;
    updateEverywherePreview();
  }
});
picker.addEventListener('keydown', event => {
  if (!everywhere || pickerQuery.dataset.mode !== 'everywhere' || event.isComposing || event.keyCode === 229 ||
      event.ctrlKey || event.altKey || event.metaKey) return;
  if (['ArrowDown', 'ArrowUp', 'Home', 'End', 'PageDown', 'PageUp'].includes(event.key)) everywhere.navigated = true;
  const { scope, input } = everywhereQuery();
  if (event.key === 'Tab' && (event.target === pickerQuery || event.target === pickerList)) {
    event.preventDefault();
    const index = scopeButtons.findIndex(button => button.dataset.scope === scope);
    const next = (index + (event.shiftKey ? -1 : 1) + scopeButtons.length) % scopeButtons.length;
    selectEverywhereScope(scopeButtons[next].dataset.scope);
  } else if (event.key === 'Enter' && event.shiftKey && input && !elements.searchInput.disabled &&
             (event.target === pickerQuery || event.target === pickerList)) {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (state.projectSessionId !== everywhere.project || state.taskStarting || state.currentTask) return;
    picker.close();
    setEditorFocusMode(false);
    elements.searchInput.value = input;
    resetProjectSearch(false);
    elements.searchInput.focus();
    void searchProject();
  } else if (event.key === 'Enter' && !everywhere.navigated && everywhere.pending.size &&
             (event.target === pickerQuery || event.target === pickerList) &&
             scope === 'all' && input && visibleRows[pickerList.selectedIndex]?.run) {
    // 未加载完的同名文件可能排在操作之前，避免用户按回车时意外执行操作。
    event.preventDefault();
    event.stopImmediatePropagation();
    pickerStatus.textContent = '仍在加载结果。可用方向键选中操作，或输入 > 只查操作。';
  }
}, true);

// 只认可两次完整的 Shift 单击。组合键、选择文本、输入法和窗口失焦都会中断计时。
let shiftPressed = null;
let lastShiftUp = null;
function cancelDoubleShift() {
  shiftPressed = lastShiftUp = null;
}
window.addEventListener('blur', cancelDoubleShift);
document.addEventListener('pointerdown', cancelDoubleShift, true);
document.addEventListener('compositionstart', cancelDoubleShift, true);
document.addEventListener('keydown', event => {
  if (event.repeat && event.key === 'Shift') return;
  if (event.key !== 'Shift' || !ideaKeys.checked || event.isComposing || event.keyCode === 229 ||
      event.ctrlKey || event.altKey || event.metaKey || shiftPressed != null ||
      (event.target.closest?.('input, textarea, select, [contenteditable="true"]') &&
        !event.target.closest?.('#editor .inputarea, #unicodePreview .inputarea')) || navigationBlocked()) {
    cancelDoubleShift();
    return;
  }
  shiftPressed = event.timeStamp;
}, true);
document.addEventListener('keyup', event => {
  if (event.key !== 'Shift' || shiftPressed == null) return;
  const duration = event.timeStamp - shiftPressed;
  shiftPressed = null;
  if (duration > SHIFT_TAP_MS || event.isComposing || event.ctrlKey || event.altKey || event.metaKey) {
    cancelDoubleShift();
  } else if (lastShiftUp != null && event.timeStamp - lastShiftUp <= DOUBLE_SHIFT_MS) {
    cancelDoubleShift();
    openEverywhere();
  } else {
    lastShiftUp = event.timeStamp;
  }
}, true);
