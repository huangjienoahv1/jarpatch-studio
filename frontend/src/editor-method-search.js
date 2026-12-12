// 项目方法和同名声明共用候选文件与解析线程，不把源码写入编辑会话。
const METHOD_BATCH_SIZE = 64;
const METHOD_QUERY_DELAY_MS = 300;
const METHOD_PARSE_TIMEOUT_MS = 15000;
const METHOD_CACHE_LIMIT = 256;
const METHOD_PROGRESS_MS = 160;
const METHOD_PREVIEW_CHARS = 320;
const DECLARATION_LABELS = {
  type: '类型', field: '字段', enum: '枚举常量', component: '记录组件', constructor: '构造器', method: '方法'
};

function cancelMethodSearch(session) {
  const job = session?.methodSearch;
  if (!job) return;
  session.methodSearch = null;
  clearTimeout(job.timer);
  job.controller.abort();
  job.worker?.terminate();
}

function methodQuery(input) {
  const terms = input.trim().toLowerCase().split(/\s+/);
  const first = terms.shift();
  const split = first.lastIndexOf('#');
  if (split > 0) terms.unshift(first.slice(0, split));
  return { name: first.slice(split + 1), terms };
}

function projectMethodResults(session, input, declarations) {
  if (session.methodSearch?.input === input && session.methodSearch.declarations === declarations) return session.methodSearch;
  cancelMethodSearch(session);
  const { name, terms } = methodQuery(input);
  const job = {
    input, name, terms, declarations, exactName: input.split(/\s+/, 1)[0].split('#').at(-1),
    rows: [[], [], []], checked: 0, failed: 0, total: 0, controller: new AbortController(),
    hint: declarations ? '输入完整标识符，区分大小写，可追加类名或路径' : '输入方法名或 类名#方法名，可追加参数类型或路径'
  };
  session.methodSearch = job;
  if (name) {
    job.hint = declarations ? '正在查找同名声明…' : '等待搜索项目方法…';
    job.timer = setTimeout(() => scanProjectMethods(session, job), session.definition ? 0 : METHOD_QUERY_DELAY_MS);
  }
  return job;
}

function methodJobActive(session, job) {
  return everywhere === session && session.methodSearch === job && picker.open &&
    state.projectSessionId === session.project && state.documentSessionId === session.document &&
    !job.controller.signal.aborted;
}

// 同一时刻只有一个文件在解析。超时的线程会销毁，晚到的消息不能被下一文件消费。
function parseMethodSource(job, source) {
  const worker = job.worker ??= new Worker('./generated/format-worker.js');
  const signal = job.controller.signal;
  let timer;
  let abort;
  return new Promise((resolve, reject) => {
    abort = () => reject(signal.reason);
    signal.addEventListener('abort', abort, { once: true });
    timer = setTimeout(() => {
      worker.terminate();
      job.worker = null;
      resolve({ error: '解析超时' });
    }, METHOD_PARSE_TIMEOUT_MS);
    worker.onerror = error => reject(new Error(error.message || 'Java 解析线程启动失败'));
    worker.onmessage = event => resolve(event.data);
    worker.postMessage({ operation: 'javaMethods', source, includeMembers: true });
  }).finally(() => {
    clearTimeout(timer);
    signal.removeEventListener('abort', abort);
    worker.onerror = worker.onmessage = null;
  });
}

function recordMethodFailure(job, path, reason) {
  job.failed++;
  job.firstFailure ??= path + ' · ' + reason;
}

async function collectFileMethods(session, job, file) {
  const { path, source, hash, error, draft } = file;
  job.checked++;
  if (error) return recordMethodFailure(job, path, error);
  if (source == null) return;
  const cache = session.methodCache ??= new Map();
  const cached = cache.get(path);
  let declarations = hash && cached?.hash === hash ? cached.declarations : null;
  if (!declarations) {
    const parsed = await parseMethodSource(job, source);
    if (parsed.error) return recordMethodFailure(job, path, parsed.error);
    declarations = parsed.result;
    if (hash) {
      if (cache.size >= METHOD_CACHE_LIMIT) cache.delete(cache.keys().next().value);
      cache.set(path, { hash, declarations });
    }
  }
  let lines;
  for (const declaration of declarations) {
    const { signature, owner, line, column, kind } = declaration;
    const callable = kind === 'method' || kind === 'constructor';
    const name = declaration.name.toLowerCase();
    if (job.declarations) {
      if (declaration.name !== job.exactName) continue;
      if (session.definition?.call && !callable && kind !== 'component') continue;
      if (session.definition?.construction && kind !== 'type' && kind !== 'constructor') continue;
      if (session.definition && !session.definition.call && !session.definition.construction && kind === 'constructor') continue;
    } else if (!callable || !name.includes(job.name)) continue;
    const text = [owner, signature, path].join(' ').toLowerCase();
    if (!job.terms.every(term => text.includes(term))) continue;
    const title = [draft && '草稿', job.declarations && DECLARATION_LABELS[kind], owner, signature].filter(Boolean);
    const label = title.join(' · ') + '  —  ' + path + ':' + line;
    const rank = job.declarations ? (path === session.tab?.path ? 0 : draft ? 1 : 2)
      : name === job.name ? 0 : name.startsWith(job.name) ? 1 : 2;
    job.total++;
    if (job.rows[rank].length >= PICKER_LIMIT) continue;
    // 只在本次弹窗中保留命中附近的几行，未打开的文件也能预览，不再请求一次正文。
    lines ??= source.split(/\r\n?|\n/);
    const first = Math.max(1, line - 1);
    const preview = lines.slice(first - 1, line + 1).map(text => text.slice(0, METHOD_PREVIEW_CHARS));
    job.rows[rank].push({ path, kind: 'JAVA', label, line, column, preview, first, declarationKind: kind });
  }
}

function publishMethodProgress(session, job, done = false) {
  if (!methodJobActive(session, job)) return;
  const now = performance.now();
  if (!done && now - job.lastUpdate < METHOD_PROGRESS_MS) return;
  job.lastUpdate = now;
  const count = job.fileCount == null ? job.checked : job.checked + '/' + job.fileCount;
  const hints = [(done ? '已检查 ' : '正在检查 ') + count + ' 个 Java 文件'];
  if (job.declarations) {
    hints.push('按名称匹配，不推断类型或局部变量作用域');
    if (done && !job.total && !job.failure) hints.push('没有同名声明，可按 Shift+回车搜索正文');
  }
  if (job.failed) hints.push(job.failed + ' 个文件未检索，首个为 ' + job.firstFailure);
  if (job.failure) hints.push('搜索未完成：' + job.failure);
  job.hint = hints.join(' · ');
  filterEverywhere(true);
  // 按名检索不能推断局部作用域。字段、重载和部分检索结果都交给用户确认。
  if (done && job.declarations && session.definition && !session.navigated &&
      !job.failure && !job.failed && job.total === 1 && document.activeElement === pickerQuery) {
    const row = visibleRows[0];
    const straightforward = row?.declarationKind === 'type' ||
      (session.definition.call && row?.declarationKind === 'method');
    if (straightforward &&
        !(row.path === session.tab?.path && row.line === session.definition.range.startLineNumber &&
          row.column === session.definition.range.startColumn)) {
      void acceptLocation();
    }
  }
}

async function scanProjectMethods(session, job) {
  if (!methodJobActive(session, job)) return;
  job.lastUpdate = -Infinity;
  const tabs = state.openTabs.filter(tab => isJavaSourceFile(tab.path))
    .sort((a, b) => Number(tabIsDirty(b)) - Number(tabIsDirty(a)) || b.lastVisit - a.lastVisit);
  const opened = new Set(tabs.map(tab => tab.path));
  try {
    publishMethodProgress(session, job);
    for (const tab of tabs) {
      if (!methodJobActive(session, job)) return;
      const source = tab.model.getValue();
      const draft = tabIsDirty(tab);
      await collectFileMethods(session, job, {
        path: tab.path, draft, hash: draft ? null : tab.hash,
        source: source.toLowerCase().includes(job.name) ? source : null
      });
      publishMethodProgress(session, job);
    }
    if (!methodJobActive(session, job)) return;
    const index = await loadProjectFileIndex();
    if (!methodJobActive(session, job)) return;
    const paths = index.files.filter(row => isJavaSourceFile(row.path) && !opened.has(row.path)).map(row => row.path);
    // 同名源文件先到达候选列表，仍继续查找其他包和嵌套类型，避免把文件名当成唯一声明。
    if (job.declarations) {
      const filename = '/' + job.exactName + JAVA_FILE_EXTENSION;
      paths.sort((a, b) => Number(b.endsWith(filename)) - Number(a.endsWith(filename)));
    }
    job.fileCount = paths.length + tabs.length;
    const url = '/api/projects/' + state.currentProject.id + '/files/java-candidates?keyword=' + encodeURIComponent(job.name);
    for (let offset = 0; offset < paths.length;) {
      if (!methodJobActive(session, job)) return;
      const batch = paths.slice(offset, offset + METHOD_BATCH_SIZE);
      const files = await api(url, {
        method: 'POST', body: JSON.stringify(batch), signal: job.controller.signal
      });
      if (!files?.length || files.length > batch.length || files.some((file, i) => file.path !== batch[i])) {
        throw new Error('候选文件与项目索引不一致，请刷新后重试');
      }
      for (const file of files) {
        if (!methodJobActive(session, job)) return;
        await collectFileMethods(session, job, file);
        publishMethodProgress(session, job);
      }
      offset += files.length;
    }
  } catch (error) {
    if (methodJobActive(session, job)) job.failure = error.message;
  } finally {
    job.worker?.terminate();
    job.worker = null;
    publishMethodProgress(session, job, true);
  }
}
