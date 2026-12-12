// 每次打开项目差异只持有一份报告。文件状态、对比和复制清单使用同一组筛选结果。
function renderDiffReport(report, forExport, signal) {
  const session = state.projectSessionId;
  const project = state.currentProject;
  const dialog = elements.diffDialog;
  const content = elements.diffContent;
  const filter = document.getElementById('diffQuery');
  const pending = document.getElementById('diffPendingOnly');
  const scope = document.getElementById('diffScope');
  const reset = document.getElementById('resetDiffFiltersBtn');
  const copy = document.getElementById('copyDiffListBtn');
  const previousFile = document.getElementById('diffPrevFileBtn');
  const nextFile = document.getElementById('diffNextFileBtn');
  const count = document.getElementById('diffCount');
  const feedback = document.getElementById('diffFeedback');
  const fileTemplate = document.getElementById('diffFileTemplate');
  const sources = report.sourceDiffs || [];
  const resources = report.resourceDiffs || [];
  const artifacts = report.compiledArtifacts || [];
  const drafts = new Map(state.openTabs.filter(tabIsDirty).map(tab => [tab.path, tab]));
  const files = new Map([...sources, ...resources].map(diff => [diff.path, diff]));
  for (const path of drafts.keys()) {
    if (!files.has(path)) files.set(path, { path });
  }
  const current = () => !signal.aborted && dialog.open && session === state.projectSessionId;
  const views = new Map();
  // 全部展开时先占位。滚动接近文件再创建 Monaco，已读文件保留光标直到折叠。
  const expanded = new Map();
  const observer = new IntersectionObserver(entries => {
    if (!current()) return;
    for (const { target, isIntersecting } of entries) {
      const row = expanded.get(target);
      if (!row || !isIntersecting || views.has(row)) continue;
      observer.unobserve(target);
      try {
        mountComparison(row);
      } catch (error) {
        setExpanded(row, false);
        feedback.textContent = '打开对比失败：' + error.message;
      }
    }
  }, { root: content, rootMargin: '50% 0px' });
  const rows = [];
  let shownArtifacts = [];
  let shownComparisons = [];
  let activeRow = null;
  let draftRequest = null;
  let filterVersion = 0;

  // 草稿单独与磁盘比较，不把编辑器中的未保存内容混入基线报告或导出数据。
  async function previewDraft(tab, button) {
    if (!current() || button.disabled || compareDialog.open) return;
    draftRequest?.abort();
    const request = new AbortController();
    draftRequest = request;
    const model = tab.model;
    const version = model.getVersionId();
    button.disabled = true;
    feedback.textContent = '正在读取磁盘版本…';
    try {
      const disk = await api('/api/projects/' + project.id + '/files/content?path=' +
        encodeURIComponent(tab.path) + '&encoding=' + encodeURIComponent(tab.encoding), { signal: request.signal });
      if (!current() || request.signal.aborted || compareDialog.open) return;
      feedback.textContent = '';
      if (button.closest('.diff-item').hidden || elements.helpDialog.open) return;
      if (!state.openTabs.includes(tab) || tab.model !== model || model.getVersionId() !== version || !tabIsDirty(tab)) {
        feedback.textContent = '草稿已变化，请重新打开差异。';
        return;
      }
      await compareText('草稿对比 · ' + tab.path, {
        path: tab.path, originalContent: disk.content, currentContent: model.getValue(),
        originalLabel: disk.contentHash === tab.hash ? '当前磁盘版本' : '当前磁盘版本（已被外部修改）',
        currentLabel: '未保存草稿（只读）'
      }, 'draft', position => {
        if (!current() || !state.openTabs.includes(tab) || tab.model !== model || model.getVersionId() !== version) return;
        void editPatchFile(tab.path, session, position);
      });
    } catch (error) {
      if (current() && !request.signal.aborted) feedback.textContent = '读取草稿对比失败：' + error.message;
    } finally {
      if (draftRequest === request) draftRequest = null;
      button.disabled = false;
    }
  }

  function mountComparison(row) {
    const { body, diff, draft, canEdit } = row;
    const labels = document.createElement('div');
    labels.className = 'diff-side-labels';
    for (const [name, value] of [['导入基线', diff.originalContent], ['已保存版本', diff.currentContent]]) {
      const label = document.createElement('span');
      label.textContent = value == null ? name + '（文件不存在）' : name;
      labels.appendChild(label);
    }
    body.replaceChildren(labels);
    if (diff.originalContent != null && diff.currentContent != null &&
        diff.originalContent.replace(/\r\n?/g, '\n') === diff.currentContent.replace(/\r\n?/g, '\n')) {
      const note = document.createElement('p');
      note.className = 'diff-note';
      note.textContent = MESSAGE_DIFF_METADATA_ONLY;
      body.appendChild(note);
    }
    const host = document.createElement('div');
    host.className = 'diff-editor-host';
    body.appendChild(host);
    const edit = canEdit && !draft ? position => editPatchFile(diff.path, session, position) : null;
    views.set(row, window.jarPatchEditor.createDiffView(host, diff, edit));
  }

  function setExpanded(row, open) {
    const { body, diff, savedButton, draft } = row;
    if (open === expanded.has(body) || !diff.status) return;
    body.hidden = !open;
    if (open) {
      expanded.set(body, row);
      observer.observe(body);
    } else {
      observer.unobserve(body);
      expanded.delete(body);
      views.get(row)?.dispose();
      views.delete(row);
      body.replaceChildren();
    }
    savedButton.setAttribute('aria-expanded', String(open));
    savedButton.textContent = open ? '收起对比' : draft ? '对比已保存' : '展开对比';
  }

  for (const diff of files.values()) {
    const draft = drafts.get(diff.path);
    const status = patchFileStatus(diff, Boolean(draft));
    const target = tabArchivePath(diff.path) || project.name;
    const entries = diff.compiledEntries || [];
    const canEdit = Boolean(draft) || (diff.status !== 'DELETED' && !isExtractedJarPath(diff.path));
    const element = fileTemplate.content.firstElementChild.cloneNode(true);
    const badge = element.querySelector('.diff-status-badge');
    const change = DIFF_STATUS_LABEL_MAP[diff.status];
    badge.textContent = change?.label || '草稿';
    badge.classList.add(change?.className || 'diff-modified');
    const path = document.createElement(canEdit ? 'button' : 'span');
    path.textContent = diff.path;
    if (canEdit) {
      path.type = 'button';
      path.className = 'patch-file-link';
      path.title = (forExport ? '退出本次导出，' : '') + '在编辑器中打开 ' + diff.path;
      path.addEventListener('click', () => void editPatchFile(diff.path, session));
    }
    element.querySelector('.diff-path').appendChild(path);
    const stateLabel = element.querySelector('.diff-file-state');
    stateLabel.textContent = status.label + ' · ' + target;
    stateLabel.classList.toggle('pending', status.pending);
    const savedButton = element.querySelector('.preview-saved');
    const row = {
      element, savedButton, canEdit, draft, diff, body: element.querySelector('.saved-diff'), pending: status.pending,
      category: diff.path.startsWith('sources/') ? 'source' : 'resource',
      search: normalizeIssueText([diff.path, target, ...entries.map(entry => entry.path)].join('\n')),
      description: [badge.textContent, status.label, diff.path, target].join('\t')
    };
    if (draft) {
      const button = element.querySelector('.preview-draft');
      button.hidden = false;
      button.addEventListener('click', () => void previewDraft(draft, button));
    }
    if (diff.status) {
      savedButton.hidden = false;
      if (draft) savedButton.textContent = '对比已保存';
      savedButton.addEventListener('click', () => {
        setExpanded(row, row.body.hidden);
        markActive(row.body.hidden ? null : row);
      });
      element.addEventListener('focusin', () => {
        if (!row.body.hidden) markActive(row);
      });
    }
    if (entries.length) {
      const outputs = document.createElement('details');
      const title = document.createElement('summary');
      title.textContent = '最近编译产物（' + entries.length + '）';
      const paths = document.createElement('pre');
      paths.textContent = entries.map(entry => (entry.removed ? '已移除 · ' : '') + entry.path).join('\n');
      outputs.append(title, paths);
      row.body.before(outputs);
    }
    rows.push(row);
    content.appendChild(element);
  }

  const classes = document.createElement('section');
  classes.className = 'diff-artifacts';
  const classTitle = document.createElement('strong');
  const classPaths = document.createElement('pre');
  classes.append(classTitle, classPaths);
  const empty = document.createElement('div');
  empty.className = 'diff-empty';
  empty.textContent = files.size || artifacts.length ? '没有符合条件的变更，请调整或重置筛选。' : MESSAGE_DIFF_EMPTY;
  content.append(classes, empty);

  function markActive(row) {
    activeRow?.element.removeAttribute('aria-current');
    activeRow = row;
    if (row) row.element.setAttribute('aria-current', 'true');
  }

  function stepFile(backward) {
    const total = shownComparisons.length;
    if (!total) return;
    const index = shownComparisons.indexOf(activeRow);
    const start = index < 0 && backward ? 0 : index;
    const next = shownComparisons[(start + (backward ? -1 : 1) + total) % total];
    if (activeRow && expanded.size === 1 && activeRow !== next) setExpanded(activeRow, false);
    setExpanded(next, true);
    markActive(next);
    next.element.scrollIntoView({ block: 'start' });
  }

  function applyFilter() {
    filterVersion++;
    draftRequest?.abort();
    feedback.textContent = '';
    const term = normalizeIssueText(filter.value.trim());
    const mode = scope.value;
    pending.disabled = mode === 'class' || mode === 'draft';
    if (pending.disabled) pending.checked = false;
    let visible = 0;
    shownComparisons = [];
    for (const row of rows) {
      const inScope = mode === 'all' || mode === row.category || (mode === 'draft' && row.draft);
      row.element.hidden = !inScope || (pending.checked && !row.pending) || !row.search.includes(term);
      if (row.element.hidden) {
        setExpanded(row, false);
      } else {
        visible++;
        if (row.diff.status) shownComparisons.push(row);
      }
    }
    shownArtifacts = !pending.checked && (mode === 'all' || mode === 'class')
      ? artifacts.filter(path => normalizeIssueText(path).includes(term)) : [];
    classes.hidden = !shownArtifacts.length;
    classTitle.textContent = '已提交 class 清单（' + shownArtifacts.length + '）';
    classPaths.textContent = shownArtifacts.join('\n');
    empty.hidden = Boolean(visible || shownArtifacts.length);
    count.textContent = '显示 ' + visible + ' 个文件 · ' + shownArtifacts.length + ' 个 class';
    copy.disabled = !empty.hidden;
    reset.disabled = !term && !pending.checked && mode === 'all';
    if (!shownComparisons.includes(activeRow)) markActive(null);
    previousFile.disabled = nextFile.disabled = !shownComparisons.length;
    elements.diffExpandAllBtn.disabled = elements.diffCollapseAllBtn.disabled = !shownComparisons.length;
    content.scrollTop = 0;
  }

  function resetFilters() {
    scope.value = 'all';
    filter.value = '';
    pending.checked = false;
    applyFilter();
  }

  function expandVisible(open) {
    for (const row of rows) if (!row.element.hidden) setExpanded(row, open);
    if (!open) markActive(null);
  }

  copy.addEventListener('click', async () => {
    const version = filterVersion;
    const lines = rows.filter(row => !row.element.hidden).map(row => row.description);
    const sections = [];
    if (lines.length) sections.push('变更\t状态\t文件\t归档\n' + lines.join('\n'));
    if (shownArtifacts.length) sections.push('已提交 class\n' + shownArtifacts.join('\n'));
    if (!sections.length) return;
    try {
      await navigator.clipboard.writeText(sections.join('\n\n'));
      if (current() && version === filterVersion) feedback.textContent = '已复制当前清单，不含文件正文';
    } catch (error) {
      if (current() && version === filterVersion) feedback.textContent = '复制清单失败：' + error.message;
    }
  }, { signal });
  filter.addEventListener('input', applyFilter, { signal });
  scope.addEventListener('change', applyFilter, { signal });
  pending.addEventListener('change', applyFilter, { signal });
  reset.addEventListener('click', () => { resetFilters(); filter.focus(); }, { signal });
  previousFile.addEventListener('click', () => stepFile(true), { signal });
  nextFile.addEventListener('click', () => stepFile(false), { signal });
  elements.diffExpandAllBtn.addEventListener('click', () => expandVisible(true), { signal });
  elements.diffCollapseAllBtn.addEventListener('click', () => expandVisible(false), { signal });
  elements.diffDialogSummary.textContent = [
    '已保存源码 ' + sources.length, '资源 ' + resources.length, 'class ' + artifacts.length,
    '未保存草稿 ' + drafts.size, '待处理文件 ' + rows.filter(row => row.pending).length
  ].join(' · ');
  resetFilters();
  return () => {
    draftRequest?.abort();
    observer.disconnect();
    expanded.clear();
    for (const view of views.values()) view.dispose();
    views.clear();
    filter.value = feedback.textContent = '';
  };
}
