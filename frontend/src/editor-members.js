const memberDialog = document.getElementById('generateMembers');
const memberOptionsPanel = document.getElementById('memberOptions');
const memberMode = document.getElementById('memberMode');
const memberQuery = document.getElementById('memberQuery');
const memberFields = document.getElementById('memberFields');
const memberPreview = document.getElementById('memberPreview');
const memberStatus = document.getElementById('memberStatus');
const memberApply = document.getElementById('memberApply');
let memberSession = null;

function memberSessionActive(session) {
  return memberSession === session && memberDialog.open && session.document === state.documentSessionId &&
    activeTab() === session.tab && !session.tab.readOnly && !state.unicodePreviewOpen && !state.currentTask &&
    !state.taskStarting && !state.savingTabsForCompile && !state.currentSavePromise && state.formattingTab !== session.tab;
}

function memberMessage(text, error = false) {
  memberStatus.dataset.error = String(error);
  memberStatus.textContent = text;
}

function updateMemberPreview() {
  const session = memberSession;
  if (!session?.plan || session.busy) return;
  const checked = [...memberFields.querySelectorAll('input:checked')];
  const selected = new Set(checked.map(input => input.value));
  const { info } = session.plan;
  const count = memberFields.querySelectorAll('label:not([hidden])').length;
  document.getElementById('memberFieldCount').textContent = '已选 ' + selected.size + ' / ' + info.fields.length +
    (memberQuery.value.trim() ? ' · 匹配 ' + count : '');
  const notes = info.staticCount ? ['已忽略 ' + info.staticCount + ' 个静态字段'] : [];
  if (memberMode.value === 'toString' && info.fields.some(field => field.sensitive)) {
    notes.push('疑似敏感字段需单独勾选');
  }
  const hiddenCount = checked.filter(input => input.parentElement.hidden).length;
  if (hiddenCount) notes.push('包含筛选外的 ' + hiddenCount + ' 个已选字段');
  if (!selected.size && memberMode.value === 'constructor') notes.push('未选字段，将生成无参构造器');
  try {
    const preview = session.plan.preview(memberMode.value, selected);
    session.preview = preview;
    memberPreview.textContent = preview.code;
    memberApply.disabled = false;
    memberMessage(['将在类末尾插入 ' + preview.count + ' 个成员', ...notes, ...preview.notes, '可一次撤销'].join(' · '));
  } catch (error) {
    session.preview = null;
    memberPreview.textContent = '';
    memberApply.disabled = true;
    const noneAvailable = !memberFields.querySelector('input:enabled') && ['both', 'getter', 'setter'].includes(memberMode.value);
    memberMessage([noneAvailable ? '没有可生成的访问器，请检查已有方法或切换生成内容' : error.message,
      ...notes].join(' · '), !noneAvailable);
  }
}

function filterMemberFields() {
  const query = memberQuery.value.trim().toLowerCase();
  for (const label of memberFields.children) {
    label.hidden = !label.dataset.search.includes(query);
  }
  const enabled = Boolean(memberFields.querySelector('label:not([hidden]) input:enabled'));
  document.getElementById('memberSelectAll').disabled =
    !memberFields.querySelector('label:not([hidden]) input:enabled:not([data-sensitive="true"])');
  document.getElementById('memberSelectNone').disabled = !enabled;
  updateMemberPreview();
}

function renderMemberFields() {
  const session = memberSession;
  if (!session?.plan || session.busy) return;
  const fragment = document.createDocumentFragment();
  session.selection = session.selections.get(memberMode.value) || session.defaultSelection;
  for (const field of session.plan.info.fields) {
    const options = session.plan.memberOptions(field, memberMode.value);
    const label = document.createElement('label');
    label.dataset.search = (field.type + ' ' + field.name).toLowerCase();
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.value = field.name;
    input.disabled = Boolean(options.required || options.disabled);
    input.checked = Boolean(options.required || (!options.disabled && session.selection.has(field.name)));
    const description = document.createElement('span');
    description.textContent = (field.isFinal ? 'final ' : '') + field.type + ' ' + field.name;
    const detail = document.createElement('small');
    if (memberMode.value === 'toString') {
      detail.textContent = field.sensitive ? '疑似敏感字段 · 谨慎输出' : '输出字段值';
      input.dataset.sensitive = String(field.sensitive);
    } else if (memberMode.value === 'equality') {
      detail.textContent = '参与比较和哈希计算';
    } else if (memberMode.value === 'constructor') {
      detail.textContent = options.required ? '必选 · 尚未赋值' : options.disabled ? '已初始化，不可重复赋值' : '构造器参数';
    } else {
      const labels = [];
      if (memberMode.value !== 'setter') labels.push(options.getter ? field.getter + '()' : '已有 Getter');
      if (memberMode.value !== 'getter') labels.push(field.isFinal ? '只读' : options.setter ? field.setter + '(…)' : '已有 Setter');
      detail.textContent = labels.join(' · ');
    }
    description.append(detail);
    label.append(input, description);
    fragment.append(label);
  }
  memberFields.replaceChildren(fragment);
  filterMemberFields();
}

document.getElementById('generateMembersBtn').addEventListener('click', async () => {
  const tab = activeTab();
  if (!tab || navigationBlocked() || state.unicodePreviewOpen || tab.readOnly || !isJavaSourceFile(tab.path)) return;
  if (state.currentSavePromise || state.formattingTab === tab) {
    notify('请等保存或格式化完成后再生成代码', NOTICE_TYPE_INFO);
    return;
  }
  closeEditorMenus();
  const session = { tab, document: state.documentSessionId, controller: new AbortController() };
  memberSession = session;
  const title = document.getElementById('generateMembersTitle');
  title.textContent = '生成 Java 代码';
  memberOptionsPanel.hidden = memberApply.disabled = true;
  memberOptionsPanel.inert = false;
  memberQuery.value = '';
  memberMessage('正在分析当前草稿的字段与已有成员…');
  memberDialog.showModal();
  try {
    session.plan = await elements.editor.prepareJavaMembers(session.controller.signal);
    if (!memberSessionActive(session)) {
      if (memberSession === session) memberDialog.close();
      return;
    }
    const { info } = session.plan;
    title.textContent = '生成代码 · ' + info.className;
    const selected = info.fields.filter(field => field.selected);
    const initial = selected.length ? selected : info.fields;
    session.defaultSelection = new Set(initial.map(field => field.name));
    session.selections = new Map([
      ['equality', new Set(session.defaultSelection)],
      ['toString', new Set(initial.filter(field => !field.sensitive).map(field => field.name))]
    ]);
    memberMode.value = initial.some(field => !session.plan.memberOptions(field, 'both').disabled)
      ? 'both' : 'constructor';
    memberOptionsPanel.hidden = false;
    renderMemberFields();
    memberMode.focus();
  } catch (error) {
    if (memberSession === session && memberDialog.open) memberMessage(error.message, true);
  }
});

memberMode.addEventListener('change', renderMemberFields);
memberQuery.addEventListener('input', filterMemberFields);
memberQuery.addEventListener('keydown', event => {
  if (event.key === 'Enter') event.preventDefault();
});
memberFields.addEventListener('change', event => {
  const input = event.target;
  if (!memberSession || memberSession.busy || input.disabled) return;
  if (input.checked) memberSession.selection.add(input.value);
  else memberSession.selection.delete(input.value);
  updateMemberPreview();
});
for (const [id, checked] of [['memberSelectAll', true], ['memberSelectNone', false]]) {
  document.getElementById(id).addEventListener('click', () => {
    if (!memberSession || memberSession.busy) return;
    for (const input of memberFields.querySelectorAll('label:not([hidden]) input:enabled')) {
      if (checked && input.dataset.sensitive === 'true') continue;
      input.checked = checked;
      if (checked) memberSession.selection.add(input.value);
      else memberSession.selection.delete(input.value);
    }
    updateMemberPreview();
  });
}

document.getElementById('memberForm').addEventListener('submit', async event => {
  event.preventDefault();
  const session = memberSession;
  if (!session?.preview || session.busy || memberApply.disabled) return;
  session.busy = memberOptionsPanel.inert = memberApply.disabled = true;
  memberMessage('正在检查插入后的 Java 语法…');
  try {
    await session.plan.apply(session.preview, () => memberSessionActive(session));
    if (memberSession !== session) return;
    memberDialog.close();
    notify('已插入 ' + session.preview.count + ' 个成员，尚未保存', NOTICE_TYPE_SUCCESS);
  } catch (error) {
    if (memberSession !== session || !memberDialog.open) return;
    session.busy = memberOptionsPanel.inert = false;
    memberApply.disabled = !memberSessionActive(session);
    memberMessage(error.message, true);
  }
});
document.getElementById('memberCancel').addEventListener('click', () => memberDialog.close());
memberDialog.addEventListener('close', () => {
  if (memberDialog.open) return;
  const session = memberSession;
  memberSession = null;
  session?.controller.abort();
  memberFields.replaceChildren();
  memberQuery.value = '';
  memberPreview.textContent = memberStatus.textContent = '';
  if (session?.document === state.documentSessionId && !workspaceOverlayOpen()) elements.editor.focus();
});
