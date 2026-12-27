import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

const [snapshot, ...plugins] = process.argv.slice(2);
if (!snapshot) throw new Error('请提供工作台导出的 JSON 快照和可选的本地插件路径');
const schema = z.object({
  key: z.object({ archive: z.string(), name: z.string() }),
  hash: z.string().regex(/^[0-9a-f]{64}$/),
  members: z.record(z.string(), z.number()),
  references: z.array(z.string()),
  bytecode: z.string()
});
const live = snapshot === '--live';
const port = Number(process.env.JARPATCH_MCP_PORT);
const secret = process.env.JARPATCH_MCP_SECRET;
if (live && (!Number.isInteger(port) || port <= 0 || port > 65535 || !secret)) throw new Error('缺少桌面 MCP 授权配置');
const data = live ? null : schema.parse(JSON.parse(await readFile(snapshot, 'utf8')));
const target = { archive: z.string().default('@main'), name: z.string().min(1).max(1024) };
const keyOf = ({ archive, name }) => ({ archive, name });
const output = value => ({ content: [{ type: 'text', text: JSON.stringify(value) }] });

async function request(action, args = {}) {
  const response = await fetch('http://127.0.0.1:' + port + '/', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(120000),
    headers: { Authorization: 'Bearer ' + secret, 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...args })
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || '桌面授权已结束');
  return result;
}
const server = new McpServer({ name: 'jarpatch-inspector', version: '1.0.0' });
const names = new Set();

function register(name, description, analyze) {
  if (!/^[a-z][a-z0-9_]{0,63}$/.test(name) || names.has(name) || typeof analyze !== 'function') {
    throw new Error('工具名称重复或插件定义无效 ' + name);
  }
  names.add(name);
  server.registerTool(name, {
    description,
    inputSchema: {
      ...(live ? target : {}),
      query: z.string().max(256).default(''),
      offset: z.number().int().nonnegative().default(0),
      limit: z.number().int().min(1).max(200).default(50)
    }
  }, async ({ query, offset, limit, ...args }) => {
    const current = live ? schema.parse(await request('INSPECT', { key: keyOf(args) })) : data;
    const rows = await analyze(structuredClone(current));
    if (!Array.isArray(rows)) throw new Error('插件必须返回行数组');
    const matches = rows.map(String).filter(row => row.toLowerCase().includes(query.toLowerCase()));
    const text = JSON.stringify({ ...current.key, hash: current.hash, total: matches.length, offset,
      rows: matches.slice(offset, offset + limit) });
    return { content: [{ type: 'text', text }] };
  });
}

register('class_members', '查询快照中的类结构、成员与 JVM 访问标志', d =>
  Object.entries(d.members).map(([member, flags]) => member + ' flags=' + flags));
register('class_references', '查找该类发出的静态引用与常量', d => d.references);
register('class_bytecode', '按行查找 ASM 指令', d => d.bytecode.split(/\r?\n/));
if (live) {
  for (const [name, action, description] of [
    ['workspace_classes', 'CLASSES', '在已授权工作区查类'],
    ['workspace_search', 'SEARCH', '在已授权工作区查成员和引用']
  ]) {
    server.registerTool(name, { description, inputSchema: { query: z.string().max(256) } },
      async ({ query }) => output(await request(action, { text: query })));
  }
  for (const [name, action] of [['workspace_callers', 'CALLERS'], ['workspace_callees', 'CALLEES']]) {
    server.registerTool(name, { description: '按 JVM 方法签名查询最多三层调用关系',
      inputSchema: { ...target, method: z.string().min(1) } },
    async args => output(await request(action, { key: keyOf(args), method: args.method })));
  }
  server.registerTool('workspace_missing', { description: '分析当前类缺失依赖', inputSchema: target },
    async args => output(await request('MISSING', { key: keyOf(args) })));
  server.registerTool('propose_java_body', { description: '经桌面用户授权，试编译方法体并送交桌面复核，不直接应用',
    inputSchema: { ...target, method: z.string().min(1), hash: schema.shape.hash, text: z.string().max(8000) } },
  async args => output(await request('JAVA_BODY', { key: keyOf(args), method: args.method, hash: args.hash, text: args.text })));
  for (const encoded of await request('PLUGINS')) {
    const plugin = await import('data:text/javascript;base64,' + encoded);
    register(plugin.name, plugin.description, plugin.analyze);
  }
}
for (const path of plugins) {
  const plugin = await import(pathToFileURL(resolve(path)).href);
  register(plugin.name, plugin.description, plugin.analyze);
}
await server.connect(new StdioServerTransport());
