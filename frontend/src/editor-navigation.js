// 位置随编辑会话保存，书签正文预览只在打开列表时读取，不复制进 IndexedDB。
const BOOKMARK_TITLE = '项目书签';
const PROBLEM_TITLE = '当前文件问题';
const CHANGE_TITLE = '当前文件改动';
const bookmarkToggle = document.getElementById('bookmarkToggle');
const bookmarkListBtn = document.getElementById('bookmarkListBtn');
const problemListBtn = document.getElementById('problemListBtn');
const changeListBtn = document.getElementById('changeListBtn');
const focusEditorBtn = document.getElementById('focusEditorBtn');
let projectBookmarks = [];
let displayedBookmarks = [];
let changeBlocks = null;

function navigationBlocked() {
  return !state.currentProject || state.currentTask || state.taskStarting || state.savingTabsForCompile ||
    editorSession?.loading || workspaceOverlayOpen();
}

function restoreBookmarks(entries) {
  projectBookmarks = Array.isArray(entries) ? entries.filter(entry =>
    typeof entry?.path === 'string' && entry.path && Number.isSafeInteger(entry.line) && entry.line > 0 &&
    Number.isSafeInteger(entry.column) && entry.column > 0 &&
    (entry.digit == null || /^[0-9]$/.test(entry.digit))) : [];
  displayedBookmarks = [];
  updateBookmarkButtons();
}

function updateBookmarkButtons() {
  const line = elements.editor.getCursorPosition()?.lineNumber;
  const mark = displayedBookmarks.find(entry => entry.line === line);
  bookmarkToggle.disabled = !state.currentFilePath || state.unicodePreviewOpen || Boolean(state.currentTask || state.taskStarting);
  bookmarkToggle.setAttribute('aria-pressed', String(Boolean(mark)));
  bookmarkToggle.title = (mark ? '取消当前行书签' : '添加当前行书签') +
    (ideaKeys.checked ? (macKeymap ? '（F3）' : '（F11）') : '');
  bookmarkListBtn.hidden = !state.currentProject;
  const label = '书签 ' + projectBookmarks.length;
  if (bookmarkListBtn.textContent !== label) bookmarkListBtn.textContent = label;
}

function renderBookmarks() {
  const tab = activeTab();
  displayedBookmarks = !tab || editorSession?.loading ? [] : projectBookmarks.filter(item => item.path === tab.path);
  if (tab && elements.editor.model === tab.model) elements.editor.setBookmarks(displayedBookmarks);
  updateBookmarkButtons();
}

function syncBookmarkLines() {
  if (!displayedBookmarks.length || editorSession?.loading) return;
  const lines = elements.editor.bookmarkLines();
  if (lines.length !== displayedBookmarks.length) return;
  displayedBookmarks.forEach((entry, index) => { entry.line = lines[index]; });
  updateBookmarkButtons();
}

function toggleBookmark(digit = null) {
  const location = currentLocation();
  if (!location || navigationBlocked() || state.unicodePreviewOpen) return;
  const here = displayedBookmarks.find(item => item.line === location.line);
  const removing = here && (digit == null || digit === here.digit);
  projectBookmarks = projectBookmarks.filter(item => item !== here && (digit == null || item.digit !== digit));
  if (!removing) projectBookmarks.push({ ...location, digit });
  renderBookmarks();
  scheduleSessionWrite();
  elements.editor.focus();
}

function bookmarkRows() {
  const models = new Map(state.openTabs.map(tab => [tab.path, tab.model]));
  return projectBookmarks.slice().sort((a, b) => (a.digit ?? 10) - (b.digit ?? 10) ||
    a.path.localeCompare(b.path) || a.line - b.line).map(entry => {
    const model = models.get(entry.path);
    const preview = model && entry.line <= model.getLineCount()
      ? model.getLineContent(entry.line).trim().slice(0, 90) : '';
    const label = [entry.digit, entry.path + ':' + entry.line, preview].filter(Boolean).join(' · ');
    return { ...entry, label, searchText: label, entry };
  });
}

function showBookmarks() {
  if (navigationBlocked()) return;
  return showLocationPicker(BOOKMARK_TITLE, () => ({
    files: bookmarkRows(), hint: '回车跳转 · 选中列表项按 Delete 移除书签'
  }));
}

pickerList.addEventListener('keydown', event => {
  if (event.key !== 'Delete' || event.isComposing || event.repeat || pickerQuery.dataset.mode !== 'bookmarks') return;
  const index = pickerList.selectedIndex;
  const entry = visibleRows[index]?.entry;
  if (!entry) return;
  event.preventDefault();
  projectBookmarks = projectBookmarks.filter(item => item !== entry);
  renderBookmarks();
  scheduleSessionWrite();
  pickerRows = bookmarkRows();
  filterPicker();
  pickerList.selectedIndex = Math.min(index, visibleRows.length - 1);
});

function dropArchiveBookmarks(belongsToArchive) {
  projectBookmarks = projectBookmarks.filter(entry => !belongsToArchive(entry));
  renderBookmarks();
  scheduleSessionWrite();
}

function currentProblemRows() {
  const tab = activeTab();
  if (!tab || state.unicodePreviewOpen) return [];
  return elements.editor.currentProblems().map(problem => {
    const label = [problem.level, problem.line + ':' + problem.column, problem.source,
      problem.message.replace(/\s+/g, ' ')].filter(Boolean).join(' · ');
    return { ...problem, path: tab.path, kind: tab.kind, label, searchText: label };
  });
}

function updateFileProblems() {
  const rows = currentProblemRows();
  problemListBtn.hidden = !rows.length;
  const errors = rows.filter(row => row.level === '错误').length;
  const warnings = rows.filter(row => row.level === '警告').length;
  problemListBtn.dataset.level = errors ? 'error' : warnings ? 'warning' : 'info';
  problemListBtn.textContent = '问题 ' + rows.length;
  problemListBtn.title = errors + ' 个错误，' + warnings + ' 个警告，' + (rows.length - errors - warnings) + ' 条信息';
  if (picker.open && pickerQuery.dataset.mode === 'problems') {
    const selected = visibleRows[pickerList.selectedIndex]?.label;
    pickerRows = rows;
    filterPicker();
    const index = visibleRows.findIndex(row => row.label === selected);
    if (index >= 0) pickerList.selectedIndex = index;
  }
}

function setChangeBlocks(blocks) {
  if (changeBlocks === blocks) return;
  changeBlocks = blocks;
  changeListBtn.hidden = !blocks?.length || state.unicodePreviewOpen;
  changeListBtn.textContent = '改动 ' + (blocks?.length ?? 0);
}

function showChangeBlocks() {
  const tab = activeTab();
  if (!tab || navigationBlocked() || !changeBlocks?.length || state.unicodePreviewOpen) return;
  const files = changeBlocks.map(({ start, end, type, removed }) => {
    const range = start === end ? start : start + '–' + end;
    const detail = type === 'deleted' ? '删除 ' + removed + ' 行' : type === 'added' ? '新增' : '修改';
    const preview = tab.model.getLineContent(start).trim().slice(0, 100);
    const label = [detail, '第 ' + range + ' 行', preview].filter(Boolean).join(' · ');
    return { path: tab.path, kind: tab.kind, line: start, label, searchText: label };
  });
  return showLocationPicker(CHANGE_TITLE, () => ({ files, hint: '相对导入基线 · 回车定位，Shift+回车查看对比' }));
}

function stepChangeBlock(previous) {
  const current = currentLocation();
  if (!current || state.unicodePreviewOpen || navigationBlocked()) return;
  if (!changeBlocks?.length) {
    notify(changeBlocks ? '当前文件没有改动' : '当前文件的差异标记尚不可用', NOTICE_TYPE_INFO);
    return;
  }
  const blocks = previous ? changeBlocks.slice().reverse() : changeBlocks;
  const target = blocks.find(block => previous ? block.end < current.line : block.start > current.line) || blocks[0];
  return jumpToLocation({ ...current, line: target.start, column: 1 });
}

// 只覆盖布局，不改写用户原有的侧栏、分析面板和日志高度偏好。
function setEditorFocusMode(enabled) {
  elements.appShell.classList.toggle('editor-focused', enabled);
  focusEditorBtn.setAttribute('aria-pressed', String(enabled));
  focusEditorBtn.textContent = enabled ? '退出专注' : '专注编辑';
}

function toggleEditorFocusMode() {
  if (navigationBlocked() || !activeTab()) return;
  setEditorFocusMode(!elements.appShell.classList.contains('editor-focused'));
  (state.unicodePreviewOpen ? state.unicodePreviewView : elements.editor).focus();
}

bookmarkToggle.addEventListener('click', () => toggleBookmark());
bookmarkListBtn.addEventListener('click', showBookmarks);
changeListBtn.addEventListener('click', showChangeBlocks);
focusEditorBtn.addEventListener('click', toggleEditorFocusMode);
problemListBtn.addEventListener('click', () => {
  if (!navigationBlocked()) void showLocationPicker(PROBLEM_TITLE, () => ({
    files: currentProblemRows(), hint: '当前文件 · 输入来源或消息筛选，回车跳转'
  }));
});

document.addEventListener('keydown', event => {
  if (!ideaKeys.checked || event.isComposing || event.keyCode === 229 ||
      !(event.ctrlKey || event.metaKey || event.code === 'F11' || event.code === 'F3')) return;
  const mod = macKeymap ? event.metaKey : event.ctrlKey;
  const bookmarkKey = event.code === (macKeymap ? 'F3' : 'F11') && !event.ctrlKey && !event.altKey;
  let action;
  if (mod && event.shiftKey && !event.altKey && event.code === 'F12') action = toggleEditorFocusMode;
  else if (bookmarkKey && (macKeymap ? event.metaKey && !event.shiftKey : !event.metaKey && event.shiftKey)) {
    action = showBookmarks;
  } else if (ideaTextFocus()) {
    if (bookmarkKey && !event.shiftKey && !event.metaKey) action = () => toggleBookmark();
    if (event.ctrlKey && !event.metaKey && !event.altKey && /^Digit\d$/.test(event.code)) {
      const digit = event.code.at(-1);
      const target = projectBookmarks.find(entry => entry.digit === digit);
      if (event.shiftKey) action = () => toggleBookmark(digit);
      else if (target) action = () => jumpToLocation(target);
    }
    if (event.ctrlKey && event.altKey && event.shiftKey && !event.metaKey &&
        (event.code === 'ArrowUp' || event.code === 'ArrowDown')) {
      action = () => stepChangeBlock(event.code === 'ArrowUp');
    }
  }
  if (!action || navigationBlocked()) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  if (!event.repeat) void action();
}, true);
