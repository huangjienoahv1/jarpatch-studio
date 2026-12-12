// JDT LS 仍保留 Monaco 行内重命名，离线操作单独预览，不在语义请求失败后自动切换。
const localRenameDialog = document.getElementById('localRename');
const localRenameName = document.getElementById('localRenameName');
const localRenameApply = document.getElementById('localRenameApply');
const localRenamePreview = document.getElementById('localRenamePreview');
const localRenameStatus = document.getElementById('localRenameStatus');
const localRenameSummary = document.getElementById('localRenameSummary');
let renameSession = null;

function updateLocalRenameInput() {
  if (!renameSession?.plan || renameSession.busy) return;
  const { plan, replacements } = renameSession;
  const name = localRenameName.value;
  const error = plan.validate(name);
  for (const replacement of replacements) replacement.textContent = name || '…';
  localRenameApply.disabled = Boolean(error);
  localRenameStatus.dataset.error = String(Boolean(error) && name !== plan.name);
  localRenameStatus.textContent = error || '确认后检查作用域和名称冲突，只修改当前草稿，可一次撤销。';
}

function renderLocalRename(session) {
  const { plan } = session;
  localRenameSummary.textContent = plan.kind + '「' + plan.name + '」 · 1 处声明，' + (plan.sites.length - 1) + ' 处引用';
  const fragment = document.createDocumentFragment();
  // 同一行内的多次使用一起展示，避免预览中留下看似没有改名的引用。
  const lines = new Map();
  for (const site of plan.sites) {
    if (!lines.has(site.line)) lines.set(site.line, []);
    lines.get(site.line).push(site);
  }
  for (const sites of lines.values()) {
    const site = sites[0];
    const row = document.createElement('div');
    const location = document.createElement('span');
    location.textContent = (site.declaration ? '声明 ' : '引用 ') + site.line + ':' + site.column;
    const code = document.createElement('code');
    let start = 0;
    for (const { column } of sites) {
      const previous = document.createElement('del');
      const replacement = document.createElement('ins');
      previous.textContent = plan.name;
      session.replacements.push(replacement);
      const prefix = site.text.slice(start, column - 1);
      code.append(start ? prefix : prefix.trimStart(), previous, ' → ', replacement);
      start = column - 1 + plan.name.length;
    }
    code.append(site.text.slice(start));
    row.append(location, code);
    fragment.append(row);
  }
  localRenamePreview.replaceChildren(fragment);
  localRenameName.value = plan.name;
  localRenameName.disabled = false;
  localRenameName.focus();
  localRenameName.select();
  updateLocalRenameInput();
}

function localRenameActive(session) {
  return renameSession === session && localRenameDialog.open && session.document === state.documentSessionId &&
    activeTab() === session.tab && !session.tab.readOnly && !state.unicodePreviewOpen && !state.currentTask &&
    !state.taskStarting && !state.savingTabsForCompile && !state.currentSavePromise && state.formattingTab !== session.tab;
}

function showLocalRenameError(error) {
  localRenameStatus.dataset.error = 'true';
  localRenameStatus.textContent = error.message || String(error);
}

document.getElementById('renameSymbolBtn').addEventListener('click', async () => {
  const tab = activeTab();
  if (!tab || navigationBlocked() || state.unicodePreviewOpen || tab.readOnly || !isJavaSourceFile(tab.path)) return;
  if (elements.editor.canRename()) return elements.editor.renameSymbol();
  if (state.currentSavePromise || state.formattingTab === tab) {
    notify('请等保存或格式化完成后再重命名', NOTICE_TYPE_INFO);
    return;
  }
  const session = { tab, document: state.documentSessionId, controller: new AbortController(), replacements: [] };
  renameSession = session;
  closeEditorMenus();
  localRenameName.value = '';
  localRenameName.readOnly = false;
  localRenameName.disabled = localRenameApply.disabled = true;
  localRenamePreview.replaceChildren();
  localRenameSummary.textContent = tab.path;
  localRenameStatus.dataset.error = 'false';
  localRenameStatus.textContent = '正在分析当前草稿…';
  localRenameDialog.showModal();
  try {
    session.plan = await elements.editor.prepareLocalRename();
    if (!localRenameActive(session)) {
      if (renameSession === session) localRenameDialog.close();
      return;
    }
    renderLocalRename(session);
  } catch (error) {
    if (renameSession === session && localRenameDialog.open) showLocalRenameError(error);
  }
});

localRenameName.addEventListener('input', updateLocalRenameInput);
localRenameName.addEventListener('keydown', event => {
  if (event.key === 'Enter' && (event.isComposing || event.keyCode === 229)) event.preventDefault();
});
document.getElementById('localRenameForm').addEventListener('submit', async event => {
  event.preventDefault();
  const session = renameSession;
  if (!session?.plan || session.busy || localRenameApply.disabled) return;
  const name = localRenameName.value;
  session.busy = true;
  localRenameName.readOnly = localRenameApply.disabled = true;
  localRenameStatus.dataset.error = 'false';
  localRenameStatus.textContent = '正在检查重命名后的声明和引用…';
  try {
    await session.plan.apply(name, session.controller.signal, () => localRenameActive(session));
    if (renameSession !== session) return;
    localRenameDialog.close();
    notify('已重命名 ' + session.plan.sites.length + ' 处，尚未保存', NOTICE_TYPE_SUCCESS);
  } catch (error) {
    if (renameSession !== session || !localRenameDialog.open) return;
    session.busy = false;
    localRenameName.readOnly = false;
    showLocalRenameError(error);
    localRenameName.focus();
    localRenameName.select();
  }
});
document.getElementById('localRenameCancel').addEventListener('click', () => localRenameDialog.close());
localRenameDialog.addEventListener('close', () => {
  if (localRenameDialog.open) return;
  const session = renameSession;
  renameSession = null;
  session?.controller.abort();
  localRenamePreview.replaceChildren();
  localRenameName.value = localRenameSummary.textContent = localRenameStatus.textContent = '';
  localRenameName.readOnly = false;
  if (session?.document === state.documentSessionId && !workspaceOverlayOpen()) elements.editor.focus();
});
