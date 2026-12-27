// 只保留当前连接的有限采样窗口。单次请求结束后再计时，避免慢链路堆积任务。
window.createRuntimeMetrics = function createRuntimeMetrics({ view, invoke, cancel, selectedTarget, tasks, showError }) {
  const intervalMs = 3000;
  const maxPoints = 60;
  const history = [];
  const toggle = view('DashboardToggle');
  const status = view('DashboardStatus');
  const clock = (time) => new Date(time).toLocaleTimeString('zh-CN', { hour12: false });
  const valid = (value) => Number.isFinite(value) && value >= 0;
  const mib = (value) => (value / 1048576).toFixed(1) + ' MiB';
  const series = [
    ['cpu', '进程 CPU', (value) => value.toFixed(1) + '%'],
    ['heapUsed', '堆已用', mib],
    ['gcCount', '累计 GC', (value) => value + ' 次'],
    ['threads', '活动线程', (value) => String(value)]
  ];
  let running = false;
  let timer;
  let generation = 0;

  function element(tag, text) {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  }

  function draw(sample) {
    history.push(sample);
    if (history.length > maxPoints) history.shift();
    const cards = series.map(([key, label, format]) => {
      const card = document.createElement('div');
      const value = sample[key];
      const values = history.map((point) => point[key]).filter(valid);
      const high = Math.max(...values);
      const low = Math.min(...values);
      const detail = key === 'heapUsed' && sample.heapMax > 0 ? '上限 ' + mib(sample.heapMax)
        : key === 'gcCount' && valid(sample.gcTime) ? '累计耗时 ' + sample.gcTime + ' ms'
        : values.length ? '峰值 ' + format(high) : '暂无数据';
      card.append(element('span', label), element('strong', valid(value) ? format(value) : '—'));
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 200 36');
      svg.setAttribute('preserveAspectRatio', 'none');
      svg.setAttribute('aria-hidden', 'true');
      const path = document.createElementNS(svg.namespaceURI, 'path');
      const startTime = history[0].time;
      let move = true;
      const points = [];
      for (const point of history) {
        if (!valid(point[key])) { move = true; continue; }
        const x = 2 + 196 * (point.time - startTime) / Math.max(1, sample.time - startTime);
        const y = high === low ? 18 : 33 - 30 * (point[key] - low) / (high - low);
        points.push((move ? 'M' : 'L') + x + ' ' + y);
        if (move) points.push('h0.1');
        move = false;
      }
      path.setAttribute('d', points.join(' '));
      svg.append(path);
      card.append(svg, element('small', detail));
      return card;
    });
    view('Metrics').replaceChildren(...cards);
    status.textContent = [clock(history[0].time) + ' – ' + clock(sample.time), history.length + ' 个采样点',
      '每次采样完成 3 秒后刷新', sample.cpuError].filter(Boolean).join(' · ');
  }

  function pause() {
    if (!running) return;
    running = false;
    generation++;
    clearTimeout(timer);
    toggle.textContent = '重新启动仪表盘';
    toggle.setAttribute('aria-pressed', 'false');
    status.textContent = history.length ? '已暂停 · 最后更新 ' + clock(history[history.length - 1].time) : '已暂停';
    if (tasks.has('dashboard')) {
      toggle.disabled = true;
      cancel('dashboard').catch(showError);
    }
  }

  async function refresh(id) {
    try {
      const sample = await invoke('dashboard', { action: 'diagnose', type: 'dashboard', ...selectedTarget() });
      if (id !== generation) return;
      draw(sample);
      timer = setTimeout(() => refresh(id), intervalMs);
    } catch (error) {
      if (id !== generation) return;
      pause();
      status.textContent = '采集停止 · ' + error.message;
    }
  }

  function reset() {
    pause();
    history.length = 0;
    view('Dashboard').hidden = true;
    view('Metrics').replaceChildren();
    status.textContent = '';
    toggle.textContent = '启动实时仪表盘';
  }

  toggle.addEventListener('click', () => {
    if (running) return pause();
    reset();
    running = true;
    toggle.textContent = '暂停仪表盘';
    toggle.setAttribute('aria-pressed', 'true');
    view('Dashboard').hidden = false;
    status.textContent = '正在读取 JVM 指标…';
    refresh(++generation);
  });

  function formatLocks({ owner, blocked, count }) {
    const lines = [];
    if (owner) {
      const thread = owner.threadInfo;
      const lock = thread.lockedMonitors?.find((item) => item.identityHashCode === owner.lockIdentityHashCode);
      lines.push('主要持锁线程  #' + thread.threadId + '  ' + thread.threadName + '  ·  ' + thread.threadState,
        '锁  ' + (lock?.className || '') + '@' + (owner.lockIdentityHashCode >>> 0).toString(16)
          + '  ·  阻塞 ' + owner.blockingThreadCount + ' 个线程', '', '持锁线程调用栈');
      for (const [index, frame] of (thread.stackTrace || []).entries()) {
        const location = frame.lineNumber === -2 ? 'Native Method' : (frame.fileName || '未知来源')
          + (frame.lineNumber > 0 ? ':' + frame.lineNumber : '');
        lines.push('  ' + frame.className + '.' + frame.methodName + '(' + location + ')'
          + (index === lock?.lockedStackDepth ? '  ← 获取锁' : ''));
      }
    } else {
      lines.push('当前未发现阻塞其他线程的持锁者。');
    }
    lines.push('', '全部 BLOCKED 线程  ·  ' + count + ' 个（独立快照，不一定在等待同一把锁）');
    for (const item of blocked) lines.push('  #' + item.id + '  ' + item.name + (item.group ? '  ·  ' + item.group : ''));
    lines.push('', '主要持锁者分析针对 synchronized，不覆盖所有并发锁。');
    return lines.join('\n');
  }

  function appendTrace(output, trace, raw) {
    const root = trace.root;
    const lines = [];
    const visit = (node, depth) => {
      const nanos = node.totalCost ?? node.cost;
      const elapsed = valid(nanos) ? (nanos / 1000000).toFixed(3) + ' ms' : '—';
      const name = [node.className, node.methodName].filter(Boolean).join('.') || node.type;
      const line = node.lineNumber > 0 ? ':' + node.lineNumber : '';
      const count = node.times > 1 ? ' × ' + node.times : '';
      lines.push('  '.repeat(depth) + elapsed + '  ' + name + line + count + (node.throw ? '  · 异常' : ''));
      for (const child of node.children || []) visit(child, depth + 1);
    };
    for (const child of root?.children || []) visit(child, 0);
    if (!lines.length) {
      output.append(document.createTextNode(raw + '\n\n'));
      return;
    }
    const heading = [clock(root.timestamp), root.threadName, '线程 #' + root.threadId].join(' · ');
    const detail = document.createElement('details');
    detail.append(element('summary', '原始追踪数据'), element('div', raw));
    output.append(element('strong', heading), element('div', lines.join('\n')), detail);
  }

  function appendMonitor(output, rows) {
    let table = output.querySelector('table');
    if (!table) {
      table = document.createElement('table');
      table.className = 'runtime-monitor';
      const heading = table.createTHead().insertRow();
      for (const label of ['时间', '方法', '调用', '成功', '异常', '成功率', '异常率', '平均耗时']) heading.append(element('th', label));
      table.createTBody();
      output.replaceChildren(table);
    }
    for (const item of rows) {
      const row = table.tBodies[0].insertRow();
      const rate = (value) => item.total > 0 ? (100 * value / item.total).toFixed(1) + '%' : '—';
      const cost = item.total > 0 && valid(item.cost) ? item.cost.toFixed(3) + ' ms' : '—';
      const time = String(item.timestamp).split(' ').pop().slice(0, 8);
      row.title = item.timestamp;
      for (const value of [time, item.className + '.' + item.methodName, item.total, item.success,
        item.failed, rate(item.success), rate(item.failed), cost]) row.insertCell().textContent = value;
      if (item.failed > 0) row.className = 'runtime-monitor-failed';
    }
  }

  return { pause, reset, formatLocks, appendTrace, appendMonitor };
};
