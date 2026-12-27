// 标签菜单只持有当前会话的标签对象。动作执行前重新检查状态，避免操作已关闭或替换的模型。
const tabActionsMenu = document.getElementById('tabActions');
const tabActionItems = document.getElementById('tabActionItems');
let draggedEditorTab = null;
const compareTabsBtn = document.getElementById('compareTabsBtn');
const COMPARE_TABS_TITLE = '选择左侧对比文件';
let comparisonAnchor = null;

function pickComparisonTab(right = activeTab()) {
  if (!tabActionAllowed(right)) return;
  closeEditorMenus();
  const tabs = state.openTabs.filter(tab => tab !== right && !tab.closing)
    .sort((a, b) => b.lastVisit - a.lastVisit);
  if (!tabs.length) return notify('请先打开另一个文件', NOTICE_TYPE_INFO);
  const labels = editorTabLabels(state.openTabs);
  return showLocationPicker(COMPARE_TABS_TITLE, () => ({
    files: tabPickerRows(tabs),
    hint: '右侧：' + labels.get(right.path) + ' · 包括未保存草稿，回车只读对比'
  }), row => compareEditorTabs(tabs.find(tab => tab.path === row.path), right));
}

async function compareEditorTabs(left, right) {
  if (left === right || !tabActionAllowed(left) || !tabActionAllowed(right)) return;
  const session = state.projectSessionId;
  const snapshot = tab => ({
    tab, model: tab.model, version: tab.model.getVersionId(), content: tab.model.getValue(),
    label: (tabIsDirty(tab) ? '未保存 · ' : '') + tab.path
  });
  const sides = [snapshot(left), snapshot(right)];
  let destination;
  try {
    await compareText('标签对比 · 只读快照', {
      originalPath: left.path, path: right.path,
      originalContent: sides[0].content, currentContent: sides[1].content,
      originalLabel: sides[0].label, currentLabel: sides[1].label,
      tabComparison: {
        swapLabels() {
          const labels = document.getElementById('editorCompareLabels');
          labels.append(labels.firstElementChild);
        },
        locate(index, position) {
          destination = { side: sides[index], position };
          compareDialog.close();
        },
        copy(text) {
          return navigator.clipboard.writeText(text).then(
            () => notify('已复制差异行号清单，不含文件正文', NOTICE_TYPE_SUCCESS),
            error => notify('复制失败：' + error.message, NOTICE_TYPE_ERROR));
        }
      }
    }, 'tabs');
    if (!destination || session !== state.projectSessionId) return;
    const { side, position } = destination;
    if (!tabActionAllowed(side.tab) || side.tab.model !== side.model || side.model.isDisposed() ||
        side.model.getVersionId() !== side.version) {
      notify('标签或草稿已变化，请重新对比', NOTICE_TYPE_INFO);
      return;
    }
    await openPickerLocation({ path: side.tab.path, kind: side.tab.kind, line: position.lineNumber, column: position.column });
  } catch (error) {
    if (session === state.projectSessionId) notify('标签对比失败：' + error.message, NOTICE_TYPE_ERROR);
  }
}

compareTabsBtn.addEventListener('click', () => pickComparisonTab());

function tabActionAllowed(tab) {
  return tab && !tab.closing && state.openTabs.includes(tab) && !navigationBlocked() && !state.currentSavePromise;
}

function finishTabOrder(tab) {
  renderEditorTabs();
  const item = elements.editorTabs.children[state.openTabs.indexOf(tab)];
  item?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  item?.focus({ preventScroll: true });
}

function moveEditorTab(tab, target, after) {
  if (!tabActionAllowed(tab) || !tabActionAllowed(target) || tab === target || Boolean(tab.pinned) !== Boolean(target.pinned)) return;
  state.openTabs.splice(state.openTabs.indexOf(tab), 1);
  state.openTabs.splice(state.openTabs.indexOf(target) + Number(after), 0, tab);
  finishTabOrder(tab);
}

function clearTabDropHint() {
  elements.editorTabs.querySelector('.drop-before, .drop-after')?.classList.remove('drop-before', 'drop-after');
}

function bindTabActions(item, tab) {
  item.setAttribute('aria-haspopup', 'dialog');
  item.draggable = true;
  item.addEventListener('contextmenu', event => openTabActions(event, tab));
  item.addEventListener('keydown', event => {
    if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
      openTabActions(event, tab);
    } else if (event.target === item && event.altKey && event.shiftKey && !event.ctrlKey && !event.metaKey &&
               ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
      event.preventDefault();
      const right = event.key === 'ArrowRight';
      moveEditorTab(tab, state.openTabs[state.openTabs.indexOf(tab) + (right ? 1 : -1)], right);
    }
  });
  item.addEventListener('dragstart', event => {
    if (!tabActionAllowed(tab)) return event.preventDefault();
    draggedEditorTab = tab;
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('application/x-jarpatch-tab', 'move');
  });
  const after = event => {
    const rect = item.getBoundingClientRect();
    return event.clientX >= rect.left + rect.width / 2;
  };
  item.addEventListener('dragover', event => {
    if (!draggedEditorTab || draggedEditorTab === tab || Boolean(draggedEditorTab.pinned) !== Boolean(tab.pinned)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    clearTabDropHint();
    item.classList.add(after(event) ? 'drop-after' : 'drop-before');
  });
  item.addEventListener('dragleave', event => {
    if (!item.contains(event.relatedTarget)) item.classList.remove('drop-before', 'drop-after');
  });
  item.addEventListener('drop', event => {
    if (!draggedEditorTab) return;
    event.preventDefault();
    const source = draggedEditorTab;
    draggedEditorTab = null;
    clearTabDropHint();
    moveEditorTab(source, tab, after(event));
  });
  item.addEventListener('dragend', () => {
    draggedEditorTab = null;
    clearTabDropHint();
  });
}

function tabGroupToClose(target, scope) {
  const index = state.openTabs.indexOf(target);
  const folder = treeFolder(target);
  return otherSavedTabs().filter(tab => {
    if (tab === target) return false;
    if (scope === 'left') return state.openTabs.indexOf(tab) < index;
    if (scope === 'right') return state.openTabs.indexOf(tab) > index;
    if (scope === 'outside') return treeFolder(tab) !== folder;
    return scope === 'others';
  });
}

function openTabActions(event, tab) {
  event.preventDefault();
  if (!tabActionAllowed(tab)) return;
  const item = event.currentTarget;
  const rect = item.getBoundingClientRect();
  const name = tab.path.split('/').pop();
  const title = document.getElementById('tabActionName');
  title.textContent = name;
  title.title = tab.path;
  tabActionItems.replaceChildren();
  function add(label, run, disabled = false, group = false) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.disabled = disabled;
    if (group) button.className = 'group-start';
    button.addEventListener('click', () => {
      tabActionsMenu.close();
      if (tabActionAllowed(tab)) void run();
    });
    tabActionItems.append(button);
  }
  const canSave = () => !tab.readOnly && tabIsDirty(tab) && state.formattingTab !== tab && !editorSession?.pending.has(tab.path);
  add('保存此文件', () => canSave() && saveTab(tab), !canSave());
  add(tab.pinned ? '取消固定' : '固定标签', () => {
    tab.pinned = !tab.pinned;
    groupPinnedTabs();
    finishTabOrder(tab);
  });
  add('在文件树中定位', async () => {
    if (await openFile(tab) && activeTab() === tab) await revealCurrentFile();
  });
  add('在同目录快速打开…', () => quickOpen('', treeFolder(tab)));
  const current = activeTab();
  if (current && current !== tab) add('与当前文件对比', () => compareEditorTabs(tab, current));
  else add('与其他标签对比…', () => pickComparisonTab(tab), state.openTabs.length < 2);
  add(comparisonAnchor === tab ? '取消左侧对比标记' : '标记为左侧对比文件', () => {
    comparisonAnchor = comparisonAnchor === tab ? null : tab;
    renderEditorTabs();
  });
  if (comparisonAnchor && comparisonAnchor !== tab) {
    const anchor = comparisonAnchor;
    add('与标记文件对比 · ' + anchor.path.split('/').pop(), () => compareEditorTabs(anchor, tab));
  }
  add('复制文件名', () => copyWorkspacePath(name, '已复制文件名'));
  add('复制相对路径', () => copyWorkspacePath(tab.path));
  const sortTabs = compare => {
    state.openTabs.sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || compare(a, b));
    finishTabOrder(tab);
  };
  add('按文件名排序', () => sortTabs((a, b) => a.path.split('/').pop().localeCompare(b.path.split('/').pop(),
    undefined, { numeric: true }) || a.path.localeCompare(b.path)), state.openTabs.length < 2, true);
  add('按最近访问排序', () => sortTabs((a, b) => b.lastVisit - a.lastVisit), state.openTabs.length < 2);
  add('关闭此标签', () => closeEditorTab(tab.path), state.formattingTab === tab, true);
  for (const [scope, label] of [['left', '关闭左侧'], ['right', '关闭右侧'], ['outside', '关闭其他目录'], ['others', '关闭其他']]) {
    const count = tabGroupToClose(tab, scope).length;
    add(label + '已保存标签（' + count + '）', () => closeSavedTabGroup(tabGroupToClose(tab, scope)), !count);
  }
  add('重新打开上次关闭的标签', () => reopenClosedTab(), !state.closedTabs.length);
  item.focus({ preventScroll: true });
  tabActionsMenu.showModal();
  tabActionsMenu.scrollTop = 0;
  const x = event.clientX || rect.left;
  const y = event.clientY || rect.bottom;
  tabActionsMenu.style.left = Math.max(0, Math.min(x, window.innerWidth - tabActionsMenu.offsetWidth)) + 'px';
  tabActionsMenu.style.top = Math.max(0, Math.min(y, window.innerHeight - tabActionsMenu.offsetHeight)) + 'px';
}

tabActionsMenu.addEventListener('click', event => {
  if (event.target === tabActionsMenu) tabActionsMenu.close();
});
tabActionsMenu.addEventListener('close', () => {
  if (!tabActionsMenu.open) tabActionItems.replaceChildren();
});
tabActionsMenu.addEventListener('keydown', event => {
  if (event.key === 'Escape') event.stopPropagation();
  if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault();
  const buttons = [...tabActionItems.querySelectorAll('button:enabled')];
  const step = event.key === 'ArrowUp' ? -1 : 1;
  const index = (buttons.indexOf(event.target) + step + buttons.length) % buttons.length;
  buttons[event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : index]?.focus();
});
