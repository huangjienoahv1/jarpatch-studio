// 工作台只持有候选，主编辑器草稿和磁盘源码始终独立。
(() => {
  const el = name => document.getElementById('bc' + name);
  const dialog = el('Lab');
  const source = el('Source');
  const methods = el('Method');
  const status = el('Status');
  const buttons = dialog.querySelectorAll('[data-bc]');
  let pending;
  let session, project, key, hash, batch, candidate, diff, mode, busy, dirty;

  function show(panel) {
    diff?.dispose();
    diff = null;
    for (const name of ['Source', 'Output', 'Diff']) el(name).hidden = panel !== name;
  }

  function controls() {
    dialog.querySelector('section').inert = busy;
    el('Close').disabled = busy;
    buttons.forEach(button => {
      const action = button.dataset.bc;
      button.disabled = !['SEARCH', 'CLASSES', 'BUNDLE'].includes(action) && !hash;
      if (action === 'ASSIST') button.disabled = mode !== 'COMPILE' || source.hidden;
    });
    for (const id of ['Edit', 'Java', 'Restore', 'Up', 'Down']) el(id).disabled = !methods.value;
    el('Open').disabled = !hash;
    methods.disabled = ['METHOD', 'JAVA_BODY'].includes(mode);
    el('Return').disabled = !mode || !source.hidden;
    el('Compile').disabled = !mode || source.hidden;
    el('Reverse').disabled = el('Apply').disabled = !candidate && !batch;
  }

  methods.onchange = controls;

  function reset() {
    key = hash = batch = candidate = mode = null;
    dirty = false;
    methods.replaceChildren();
    source.value = el('Target').textContent = el('Output').textContent = '';
    show('Output');
  }

  function discard() {
    return (!dirty && !candidate && !batch) || window.confirm('放弃工作台中尚未应用的编辑和候选？');
  }

  async function run(task) {
    if (busy) return;
    busy = true;
    controls();
    status.removeAttribute('data-error');
    status.textContent = '正在处理…';
    try {
      if (session !== state.projectSessionId) throw new Error('项目已切换，请重新打开工作台');
      await task();
    } catch (error) {
      status.setAttribute('data-error', '');
      status.textContent = error.message;
    } finally {
      busy = false;
      controls();
    }
  }

  async function request(action, args = {}) {
    const result = await api('/api/projects/' + project + '/bytecode', {
      method: 'POST', body: JSON.stringify({ action, key, hash, ...args })
    });
    if (session !== state.projectSessionId) throw new Error('项目已切换，结果未显示');
    return result;
  }

  async function inspect(target) {
    const data = await request('INSPECT', { key: target, hash: null });
    reset();
    key = target;
    hash = data.hash;
    el('Target').textContent = key.archive + ' / ' + key.name;
    const names = Object.keys(data.members);
    for (const name of names.filter(n => n.includes('(') && !n.startsWith('<'))) {
      methods.add(new Option(name, name));
    }
    el('Output').textContent = [...names, '', '静态引用', ...data.references, '', data.bytecode].join('\n');
    status.textContent = '当前工作区 class · ' + hash + '\n方法下拉框按 JVM 描述符区分重载。';
  }

  async function search(action) {
    const rows = await request(action, { text: el('Query').value });
    el('Results').replaceChildren();
    for (const row of rows) {
      const button = document.createElement('button');
      button.textContent = row;
      const split = row.split('  ')[0].lastIndexOf('!');
      button.disabled = split < 0;
      button.onclick = () => {
        if (!discard()) return;
        run(async () => {
          await inspect({ archive: row.slice(0, split), name: row.slice(split + 1).split('  ')[0] });
          el('Results').querySelector('[aria-current]')?.removeAttribute('aria-current');
          button.setAttribute('aria-current', 'true');
        });
      };
      el('Results').append(button);
    }
    status.textContent = rows.length ? '点击左侧结果查看目标类。检索范围含未反编译子包。' : '未找到匹配结果';
  }

  function review(data) {
    show('Diff');
    candidate = data.patch || null;
    const notes = [candidate ? '当前 → 候选，尚未写回' : '导入基线 → 当前工作区',
      '静态检查不覆盖反射、运行时类加载和外部依赖。'];
    if (data.links?.length) notes.push('引用校验（新增未解析引用将阻止写回）', ...data.links);
    if (data.stubs.length) notes.push('使用临时占位类，请确认运行环境提供依赖', ...data.stubs);
    if (data.changes.length) notes.push('结构变化', ...data.changes);
    if (data.impact.length) notes.push('可能受影响的引用', ...data.impact);
    if (data.references.length) notes.push('新增引用或常量', ...data.references);
    status.textContent = notes.join('\n');
    diff = window.jarPatchEditor.createDiffView(el('Diff'), {
      path: 'class.asm', originalContent: data.original, currentContent: data.current
    });
  }

  async function action(name) {
    if (['CLASSES', 'SEARCH'].includes(name)) return search(name);
    if (name === 'BUNDLE') {
      status.textContent = '已保存类与资源补丁集 ' + await request('BUNDLE');
      return;
    }
    if (name === 'INSPECT') return inspect(key);
    if (name === 'GRADE') {
      status.textContent = (await request('GRADE')).join('\n\n');
      return;
    }
    if (name === 'MISSING') {
      const missing = await request(name);
      status.textContent = missing.length ? '静态引用缺少以下类型，建议优先提供真实依赖。\n' + missing.join('\n')
        : '当前类的签名与直接指令中未发现缺失的外部类型。';
      return;
    }
    if (name === 'COMPARE') {
      const originalContent = await request('CFR');
      const currentContent = await request('VINEFLOWER');
      show('Diff');
      mode = candidate = null;
      dirty = false;
      status.textContent = '左侧 CFR · 右侧 Vineflower。点击对应引擎名称进入独立编辑。';
      diff = window.jarPatchEditor.createDiffView(el('Diff'), { path: 'compare.java', originalContent,
        currentContent, originalLabel: 'CFR', currentLabel: 'Vineflower' });
      return;
    }
    if (['CFR', 'VINEFLOWER'].includes(name)) {
      const text = await request(name);
      candidate = null;
      dirty = false;
      mode = 'COMPILE';
      source.value = text;
      show('Source');
      status.textContent = name + ' · 独立源码副本，仅支持生成一个 class。试编译后核对字节码差异。';
    } else if (['EXPORT', 'SNAPSHOT'].includes(name)) {
      status.textContent = '已保存到 ' + await request(name, { patch: name === 'EXPORT' ? candidate : null });
    } else {
      const result = await request(name, { method: methods.value, text: source.value });
      if (name === 'DIFF') { dirty = false; mode = null; }
      review(result);
    }
  }

  buttons.forEach(button => {
    button.onclick = () => {
      const name = button.dataset.bc;
      if (['CFR', 'VINEFLOWER', 'INSPECT', 'DIFF', 'COMPARE'].includes(name) && !discard()) return;
      if (name === 'EXPORT' && !candidate && !window.confirm('导出导入基线到当前 class 的补丁？未编译的文字不会包含在内。')) return;
      run(() => action(name));
    };
  });
  el('Query').onkeydown = event => {
    if (event.key === 'Enter') run(() => search(event.shiftKey ? 'SEARCH' : 'CLASSES'));
  };
  function editBody(java) {
    if (!discard()) return;
    mode = java ? 'JAVA_BODY' : 'METHOD';
    candidate = null;
    dirty = false;
    source.value = '{\n    \n}';
    status.textContent = java ? methods.value + ' · javac 方法体，用 this、$1、$2，类型请写全限定名。继承上下文和额外成员请用整类编译。'
      : methods.value + ' · 输入完整方法体，$1、$2 为参数，$0 为当前实例。仅支持 Javassist 语法。';
    show('Source');
    controls();
    source.focus();
    source.setSelectionRange(6, 6);
  };
  el('Edit').onclick = () => editBody(false);
  el('Java').onclick = () => editBody(true);
  el('Restore').onclick = () => {
    if (!discard()) return;
    run(async () => {
      const result = await request('RESTORE_METHOD', { method: methods.value });
      dirty = false;
      mode = null;
      review(result);
    });
  };
  el('Open').onclick = () => {
    if (!discard()) return;
    const prefix = key.archive === '@main' ? 'sources/' : 'sources/nested-jars/' + key.archive + '/';
    const path = prefix + key.name.replace(/\$[^/]*$/, '') + '.java';
    dialog.close();
    openFileFromAnalysis(path).catch(error => notify(error.message, NOTICE_TYPE_ERROR));
  };

  // 原始行号可能已与反编译文本错位。按签名和同一目标的出现次序定位 ASM 或引用行。
  async function jumpToCall(row, button) {
    await inspect(row.caller);
    const sig = row.from.slice(row.caller.name.length + 1);
    methods.value = sig;
    const output = el('Output');
    const lines = output.textContent.split(/\r?\n/);
    const reference = sig + ' → ' + row.to;
    const hits = [];
    let start = -1;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line === reference) hits.push(i);
      if (/^  \S/.test(line) && line.trim().split(/\s+/).includes(sig)) {
        start = i;
        break;
      }
    }
    let at = hits[row.occurrence - 1];
    if (at == null) throw new Error('调用位置已变化，请重新查询调用关系');
    if (start >= 0 && !row.dynamic) {
      const target = row.to.replace('(', ' (');
      let occurrence = 0;
      for (let i = start + 1; i < lines.length && !/^  \S/.test(lines[i]); i++) {
        const line = lines[i].trim();
        if (/^INVOKE(?:STATIC|VIRTUAL|INTERFACE|SPECIAL) /.test(line) &&
            line.slice(line.indexOf(' ') + 1).replace(/ \(itf\)$/, '') === target &&
            ++occurrence === row.occurrence) {
          at = i;
          break;
        }
      }
    }
    const mark = document.createElement('mark');
    mark.textContent = lines[at];
    output.replaceChildren(lines.slice(0, at).join('\n') + '\n', mark, '\n' + lines.slice(at + 1).join('\n'));
    mark.scrollIntoView({ block: 'center' });
    el('Results').querySelector('[aria-current]')?.removeAttribute('aria-current');
    button.setAttribute('aria-current', 'true');
    status.textContent = row.from + ' → ' + row.to + ' · 第 ' + row.occurrence + ' 处' +
      (row.line ? ' · 原始行 ' + row.line : '');
  }

  function calls(up) {
    run(async () => {
      const rows = await request(up ? 'CALLERS' : 'CALLEES', { method: methods.value });
      const results = el('Results');
      results.replaceChildren();
      const branches = new Map();
      for (const row of rows) {
        const parent = row.depth + ':' + (up ? row.to : row.from);
        if (!branches.has(parent)) branches.set(parent, []);
        branches.get(parent).push(row);
      }
      // 公共子链只展开一次，防止递归调用和重复调用使树无限膨胀。
      function appendBranch(container, parent) {
        const children = branches.get(parent);
        if (!children) return;
        branches.delete(parent);
        for (const row of children) {
          const button = document.createElement('button');
          button.textContent = row.caller.archive + ' · 第 ' + row.occurrence + ' 处' +
            (row.line ? ' · 原始行 ' + row.line : '') + '\n' + row.from + ' → ' + row.to;
          button.onclick = () => {
            if (discard()) run(() => jumpToCall(row, button));
          };
          container.append(button);
          const child = (row.depth + 1) + ':' + (up ? row.from : row.to);
          if (branches.has(child)) {
            const group = document.createElement('details');
            const summary = document.createElement('summary');
            summary.textContent = (up ? '上游' : '下游') + ' · ' + branches.get(child).length + ' 处';
            group.open = row.depth === 1;
            group.append(summary);
            appendBranch(group, child);
            container.append(group);
          }
        }
      }
      appendBranch(results, '1:' + key.name + '.' + methods.value);
      status.textContent = rows.length + ' 条静态调用关系，最多三层、500 条。点击跳转到调用方，共用分支仅展开一次。';
    });
  }
  el('Up').onclick = () => calls(true);
  el('Down').onclick = () => calls(false);
  source.oninput = () => { dirty = true; candidate = null; controls(); };
  el('Compile').onclick = () => run(() => action(mode));
  el('Return').onclick = () => {
    candidate = null;
    show('Source');
    status.textContent = '返回独立编辑，修改后请重新试编译。';
    controls();
  };
  el('Reverse').onclick = () => run(async () => {
    status.textContent = '应用成功后可导入此文件恢复原字节。已保存到 ' +
      await request('ROLLBACK', { batch: batch || [candidate] });
  });
  el('Apply').onclick = () => {
    if ((!candidate && !batch) || hasDrafts() || state.currentTask || state.taskStarting) {
      status.textContent = '请先处理主编辑器草稿或等待任务结束';
      return;
    }
    const changedResources = new Set(batch?.map(item => item.resource).filter(Boolean) || []);
    if (state.openTabs.some(tab => changedResources.has(tab.path))) {
      status.textContent = '请先关闭待更新的资源标签，避免旧内容覆盖补丁。';
      return;
    }
    const label = batch ? batch.length + ' 个补丁条目' : key.archive + ' 内的 ' + key.name;
    if (!window.confirm('确认将候选写入 ' + label +
        '？仅应用可信补丁。已打开的源码不会自动同步，整类重编可能覆盖此变更。')) return;
    run(async () => {
      const target = key;
      if (batch) await request('APPLY_BATCH', { batch });
      else await request('APPLY', { patch: candidate });
      reset();
      if (target) await inspect(target);
      status.textContent = '已写回工作区，请导出新包。再次编译旧源码可能覆盖变更。';
      await loadTree(project);
    });
  };
  el('Import').onclick = () => el('File').click();
  el('File').onchange = event => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file || !discard()) return;
    run(async () => {
      if (file.size > 12 * 1024 * 1024) throw new Error('补丁超过 12 MB');
      const payload = JSON.parse(await file.text());
      const entries = Array.isArray(payload) ? payload : [payload];
      if (entries.length !== 1 || entries[0]?.resource || entries[0]?.before === 'absent' || entries[0]?.after === 'absent') {
        const rows = await request('REVIEW_BATCH', { batch: entries });
        reset();
        batch = entries;
        el('Output').textContent = rows.join('\n');
        status.textContent = '共 ' + batch.length + ' 个条目，目标与摘要校验通过。请核对全部条目，确认来源可信。';
        return;
      }
      const patch = Array.isArray(payload) ? payload[0] : payload;
      const data = await request('REVIEW', { key: patch.key, hash: null, patch });
      await inspect(patch.key);
      if (patch.before !== hash) throw new Error('目标发生变化，请重新导入');
      review(data);
    });
  };
  window.jarPatch.onBytecodeCandidate(value => {
    if (state.currentProject?.id !== value.project) return;
    pending = { ...value, session: state.projectSessionId };
    el('Pending').hidden = false;
    if (dialog.open) status.textContent = '收到 MCP 方法候选，点击左侧查看。';
    else notify('收到 MCP 候选，请打开字节码工作台复核', NOTICE_TYPE_INFO);
  });
  el('Pending').onclick = () => {
    if (!pending || pending.session !== session || !discard()) return;
    run(async () => {
      const { patch } = pending;
      const data = await request('REVIEW', { key: patch.key, hash: patch.before, patch });
      await inspect(patch.key);
      if (hash !== patch.before) throw new Error('目标已变化，需重新试编译');
      review(data);
      if (pending?.patch === patch) { pending = null; el('Pending').hidden = true; }
    });
  };

  async function manage(action, arg) {
    const manager = el('Manager');
    manager.inert = true;
    try {
      const result = await window.jarPatch.manageBytecode(action, arg);
      if (session !== state.projectSessionId || !manager.open) return;
      el('Connect').disabled = !!result.port;
      el('Disconnect').disabled = !result.port;
      el('Config').value = result.port ? JSON.stringify({ command: 'node', args: [result.serverPath, '--live'],
        env: { JARPATCH_MCP_PORT: String(result.port), JARPATCH_MCP_SECRET: result.secret } }, null, 2)
        : '实时访问已关闭。启用后可复制客户端配置。';
      el('Feedback').textContent = result.port ? '配置含本次访问密钥，仅供可信客户端使用。请保密，停止访问后失效。' : '';
      el('Plugins').replaceChildren();
      for (const row of result.plugins) {
        const line = document.createElement('div');
        const name = document.createElement('span');
        name.textContent = row.name + ' · ' + (row.enabled ? '已启用' : '已禁用');
        name.title = row.id;
        const toggle = document.createElement('button');
        toggle.textContent = row.enabled ? '禁用' : '启用';
        toggle.onclick = () => {
          if (row.enabled || window.confirm('确认信任并启用此 Node 插件？\n' + row.name + '\nSHA-256 ' + row.id)) {
            manage(row.enabled ? 'disable' : 'enable', row.id);
          }
        };
        const remove = document.createElement('button');
        remove.textContent = '卸载';
        remove.onclick = () => { if (window.confirm('移除已安装的副本 ' + row.name + '？')) manage('remove', row.id); };
        line.append(name, toggle, remove);
        el('Plugins').append(line);
      }
    } catch (error) { el('Feedback').textContent = error.message; }
    finally { manager.inert = false; }
  }
  el('Bridge').onclick = () => { el('Manager').showModal(); manage('list'); };
  el('Dismiss').onclick = () => el('Manager').close();
  el('Manager').onclose = () => { el('Config').value = ''; };
  el('Connect').onclick = () => manage('start', project);
  el('Disconnect').onclick = () => manage('stop');
  el('Install').onclick = () => manage('install');
  el('Close').onclick = () => { if (!busy && discard()) dialog.close(); };
  dialog.oncancel = event => { if (busy || !discard()) event.preventDefault(); };
  dialog.onclose = reset;
  document.getElementById('bytecodeBtn').onclick = () => {
    if (!state.currentProject || state.currentTask || state.taskStarting) {
      notify('请先打开项目并等待当前任务结束', NOTICE_TYPE_INFO);
      return;
    }
    session = state.projectSessionId;
    project = state.currentProject.id;
    if (pending?.session !== session) pending = null;
    el('Pending').hidden = !pending;
    el('Results').replaceChildren();
    reset();
    dialog.showModal();
    run(() => search('CLASSES'));
  };
})();
