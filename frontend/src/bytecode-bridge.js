// 只向明确启用的本地客户端开放固定项目和固定动作。桌面会话凭据只在主进程使用。
const http = require('http');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs/promises');
const fetch = require('./http-fetch');

const MAX_REQUEST = 256 * 1024;
const ACTIONS = new Set(['CLASSES', 'SEARCH', 'INSPECT', 'CALLERS', 'CALLEES', 'MISSING', 'JAVA_BODY']);
const digest = data => crypto.createHash('sha256').update(data).digest('hex');

function createBridge({ folder, connection, choose, approve, deliver }) {
  let live = null;
  const stop = () => {
    const previous = live;
    live = null;
    previous?.server.close();
    previous?.server.closeAllConnections?.();
  };

  async function plugins() {
    await fs.mkdir(folder, { recursive: true });
    const rows = [];
    for (const file of await fs.readdir(folder)) {
      const match = /^([a-f0-9]{64})-(.+\.mjs)\.(on|off)$/.exec(file);
      if (match) rows.push({ id: match[1], name: match[2], enabled: match[3] === 'on' });
    }
    return rows;
  }

  const filename = row => path.join(folder, row.id + '-' + row.name + (row.enabled ? '.on' : '.off'));
  async function respond(session, req, res) {
    const send = (code, value) => {
      res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Connection: 'close' });
      res.end(JSON.stringify(value));
    };
    if (session !== live || req.method !== 'POST' || req.url !== '/' || req.headers.origin ||
        req.headers.authorization !== 'Bearer ' + session.secret) return send(403, { error: '未授权' });
    if (session.busy) return send(409, { error: '上一条请求尚未结束' });
    session.busy = true;
    try {
      let input = '';
      req.setEncoding('utf8');
      for await (const chunk of req) {
        input += chunk;
        if (Buffer.byteLength(input) > MAX_REQUEST) throw new Error('请求过大');
      }
      const { action, text, method, key, hash } = JSON.parse(input);
      if (session !== live) throw new Error('授权已结束');
      if (action === 'PLUGINS') {
        const list = [];
        for (const row of await plugins()) {
          if (!row.enabled) continue;
          const data = await fs.readFile(filename(row));
          if (digest(data) !== row.id) throw new Error('插件内容已改变，请重新安装');
          list.push(data.toString('base64'));
        }
        if (session !== live) throw new Error('授权已结束');
        return send(200, list);
      }
      if (!ACTIONS.has(action)) throw new Error('不允许此操作');
      if (action === 'JAVA_BODY' && (!hash || !await approve(session.project, key, method, text))) {
        throw new Error('未批准试编译');
      }
      if (session !== live) throw new Error('授权已结束');
      const { base, token, login } = connection();
      const response = await fetch(base + '/api/projects/' + encodeURIComponent(session.project) + '/bytecode', {
        method: 'POST', body: JSON.stringify({ action, text, method, key, hash }),
        headers: { 'Content-Type': 'application/json', 'X-JarPatch-Token': token, 'X-JarPatch-Session': login }
      });
      const result = await response.json();
      if (session !== live) throw new Error('授权已结束');
      if (!result.success) throw new Error(result.message);
      if (action === 'JAVA_BODY') {
        deliver({ project: session.project, patch: result.data.patch });
        const { changes, references, links, impact } = result.data;
        return send(200, { changes, references, links, impact, state: '已送至桌面待复核，未写回' });
      }
      send(200, result.data);
    } catch (error) {
      if (!res.headersSent) send(400, { error: error.message });
    } finally {
      session.busy = false;
    }
  }

  async function manage(action, arg) {
    if (action === 'start') {
      if (typeof arg !== 'string' || !/^[\w-]+$/.test(arg)) throw new Error('无效项目');
      stop();
      const session = { project: arg, secret: crypto.randomBytes(32).toString('hex') };
      const server = http.createServer((req, res) => respond(session, req, res));
      server.requestTimeout = 15000;
      server.headersTimeout = 10000;
      session.server = server;
      live = session;
      await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(0, '127.0.0.1', resolve);
      });
      if (session !== live) { server.close(); throw new Error('授权已结束'); }
      session.port = server.address().port;
    } else if (action === 'stop') stop();
    else if (action === 'install') {
      const file = await choose();
      if (file) {
        if (!file.endsWith('.mjs') || (await fs.stat(file)).size > MAX_REQUEST) throw new Error('请选择 256 KB 内的 .mjs 文件');
        const data = await fs.readFile(file);
        const id = digest(data);
        if ((await plugins()).some(row => row.id === id)) throw new Error('此插件已经安装');
        await fs.writeFile(filename({ id, name: path.basename(file) }), data, { flag: 'wx' });
      }
    } else if (['enable', 'disable', 'remove'].includes(action)) {
      const row = (await plugins()).find(item => item.id === arg);
      if (!row) throw new Error('找不到插件');
      stop();
      if (action === 'remove') await fs.unlink(filename(row));
      else if (row.enabled !== (action === 'enable')) {
        await fs.rename(filename(row), filename({ ...row, enabled: !row.enabled }));
      }
    }
    return { plugins: await plugins(), project: live?.project, port: live?.port, secret: live?.secret };
  }
  return { manage, stop };
}

module.exports = { createBridge };
