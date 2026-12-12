// 一条 WebSocket 消息或持久化日志为一个单元，筛选、截断和复制都保留多行上下文。
function createWorkbenchLog(panel, { maxChars, onCopy, onLocation }) {
  const output = panel.querySelector('.log-output');
  const filter = panel.querySelector('.log-filter');
  const errors = panel.querySelector('.log-errors');
  const context = panel.querySelector('.log-context');
  const counter = panel.querySelector('.log-count');
  const copy = panel.querySelector('.log-copy');
  const follow = panel.querySelector('#followLogBtn');
  const errorWords = /失败|错误|异常|无法|找不到|\b(?:error|failed|failure|fatal|exception|[\w$]+Exception)\b/i;
  const bottomTolerance = 3;
  const records = [];
  let retainedChars = 0;
  let visible = 0;
  let following = Boolean(follow);
  let unread = 0;
  let truncated = false;
  let keyword = '';
  let revision = 0;
  let pendingFrame = 0;
  let lastScrollTop = 0;

  function updateToolbar() {
    const filtered = Boolean(keyword || errors.checked);
    context.parentElement.hidden = !filtered;
    if (!filtered) context.checked = false;
    const count = filtered ? visible + ' / ' + records.length : records.length;
    counter.textContent = (truncated ? '仅保留最近 ' : '') + count + ' 条';
    counter.title = truncated ? '面板已达到容量上限，历史任务日志可在项目历史中查看' : '';
    copy.disabled = !visible;
    output.classList.toggle('log-no-match', filtered && !visible && records.length > 0);
    copy.textContent = filtered ? '复制结果' : '复制全部';
    copy.title = '复制当前显示的 ' + visible + ' 条日志，包含原始路径和报错内容';
    if (!follow) return;
    follow.setAttribute('aria-pressed', String(following));
    follow.textContent = following ? '暂停跟随' : '回到最新' + (unread ? ' (+' + unread + ')' : '');
    follow.title = following ? '暂停自动滚动，继续接收日志' : '滚动到最新一条并恢复跟随';
  }

  function scrollToLatest() {
    if (!following || pendingFrame) return;
    // 一帧内收到多条进度时只测量和滚动一次，用户中途暂停时不抢回滚动位置。
    pendingFrame = requestAnimationFrame(() => {
      pendingFrame = 0;
      if (following && output.clientHeight) {
        output.scrollTop = output.scrollHeight;
        lastScrollTop = output.scrollTop;
      }
    });
  }

  function matchesFilter(record) {
    return (!errors.checked || record.failed) && (!keyword || record.text.toLowerCase().includes(keyword));
  }

  // 按消息合并相邻命中的上下文，同一条日志只显示、复制一次。
  function updateRow(index) {
    const record = records[index];
    if (!record) return;
    const show = record.matches || (context.checked && Boolean(records[index - 1]?.matches || records[index + 1]?.matches));
    const wasVisible = !record.element.hidden;
    if (wasVisible !== show) {
      visible += show ? 1 : -1;
      record.element.hidden = !show;
    }
    record.element.classList.toggle('log-neighbor', show && !record.matches);
  }

  function filterRecords() {
    keyword = filter.value.trim().toLowerCase();
    unread = 0;
    for (const record of records) record.matches = matchesFilter(record);
    for (let index = 0; index < records.length; index++) updateRow(index);
    updateToolbar();
    if (following) scrollToLatest();
    else output.scrollTop = 0;
  }

  // 只把 Java 文件坐标交给项目内的快速打开，日志中的本机绝对路径不能直接用于打开文件。
  function renderMessage(element, text) {
    if (!text.includes('.java:')) {
      element.textContent = text;
      return;
    }
    const locations = /(?:\bat\s+([^\s()]+)\(|(?<![\p{L}\p{N}_$.-]))([\p{L}\p{N}_$.-]+\.java):([1-9]\d*)(?::([1-9]\d*))?/gu;
    let cursor = 0;
    for (const match of text.matchAll(locations)) {
      const [, method, name, line, column] = match;
      const coordinate = name + ':' + line + (column ? ':' + column : '');
      const start = match.index + match[0].length - coordinate.length;
      const link = document.createElement('button');
      link.type = 'button';
      link.className = 'log-location';
      link.textContent = coordinate;
      link.dataset.query = method && !column ? 'at ' + method + '(' + coordinate + ')' : coordinate;
      link.title = '在项目中查找 ' + coordinate;
      element.append(text.slice(cursor, start), link);
      cursor = start + coordinate.length;
    }
    element.append(text.slice(cursor));
  }

  function append(text, failed = false, projectId = null) {
    if (maxChars && text.length > maxChars) {
      text = '…' + text.slice(1 - maxChars);
      truncated = true;
    }
    while (maxChars && retainedChars + text.length > maxChars && records.length) {
      const oldest = records.shift();
      retainedChars -= oldest.text.length;
      if (!oldest.element.hidden) visible--;
      oldest.element.remove();
      truncated = true;
    }
    const element = document.createElement('div');
    element.className = 'log-record';
    element.hidden = true;
    if (projectId) element.dataset.projectId = projectId;
    const record = { text, failed: failed || errorWords.test(text), element };
    element.classList.toggle('log-failed', record.failed);
    if (projectId) renderMessage(element, text);
    else element.textContent = text;
    record.matches = matchesFilter(record);
    records.push(record);
    retainedChars += text.length;
    if (context.checked) {
      if (truncated) updateRow(0);
      updateRow(records.length - 2);
    }
    updateRow(records.length - 1);
    output.appendChild(element);
    if (follow) {
      if (!following && record.matches) unread++;
      updateToolbar();
      scrollToLatest();
    }
  }

  function clear(resetFilters = true) {
    revision++;
    if (pendingFrame) cancelAnimationFrame(pendingFrame);
    pendingFrame = 0;
    lastScrollTop = 0;
    records.length = 0;
    retainedChars = visible = unread = 0;
    truncated = false;
    following = Boolean(follow);
    output.replaceChildren();
    if (resetFilters) {
      filter.value = keyword = '';
      errors.checked = false;
      context.checked = false;
    }
    updateToolbar();
  }

  filter.addEventListener('input', filterRecords);
  errors.addEventListener('change', filterRecords);
  context.addEventListener('change', filterRecords);
  panel.addEventListener('keydown', event => {
    if (event.isComposing || event.altKey || event.shiftKey || !(event.ctrlKey || event.metaKey) || event.code !== 'KeyF') return;
    event.preventDefault();
    event.stopPropagation();
    filter.focus();
    filter.select();
  });
  output.addEventListener('click', event => {
    const link = event.target.closest('.log-location');
    if (link) onLocation(link.dataset.query, link.parentElement.dataset.projectId);
  });
  copy.addEventListener('click', async () => {
    const current = revision;
    const selected = records.filter(record => !record.element.hidden);
    if (!selected.length) return;
    try {
      await navigator.clipboard.writeText(selected.map(record => record.text).join('\n'));
      if (current === revision) onCopy('已复制 ' + selected.length + ' 条日志', false);
    } catch (error) {
      if (current === revision) onCopy(MESSAGE_LOG_COPY_FAILED + '：' + error.message, true);
    }
  });
  if (follow) {
    follow.addEventListener('click', () => {
      following = !following;
      unread = 0;
      updateToolbar();
      scrollToLatest();
    });
    output.addEventListener('scroll', () => {
      const movedUp = output.scrollTop < lastScrollTop;
      lastScrollTop = output.scrollTop;
      if (following && movedUp && output.clientHeight && output.scrollHeight - output.scrollTop - output.clientHeight > bottomTolerance) {
        following = false;
        updateToolbar();
      }
    });
  }
  updateToolbar();
  return { append, clear, scrollToLatest, updateToolbar };
}
