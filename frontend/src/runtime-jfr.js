const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const { runCommand } = require('./runtime-transport');

const MAX_JSON_BYTES = 48 * 1024 * 1024;
const TOP_COUNT = 10;
const EVENT_GROUPS = [
  ['热点方法', 'jdk.ExecutionSample,jdk.NativeMethodSample'],
  ['内存分配', 'jdk.ObjectAllocationSample,jdk.ObjectAllocationInNewTLAB,jdk.ObjectAllocationOutsideTLAB'],
  ['垃圾回收', 'jdk.GarbageCollection']
];

function add(map, key, amount) {
  map.set(key, (map.get(key) || 0) + amount);
}

function top(map) {
  return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, TOP_COUNT);
}

function durationMs(value) {
  const match = /^PT(?:(\d+)H)?(?:(\d+)M)?(\d+(?:\.\d+)?)S$/.exec(value);
  return match ? (Number(match[1] || 0) * 3600 + Number(match[2] || 0) * 60 + Number(match[3])) * 1000 : null;
}

// 不把 JFR 线程、环境变量、系统属性等原始内容传递到渲染进程。
async function analyzeJfr(contents, executable, signal, emit) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'jarpatch-jfr-'));
  const file = path.join(directory, 'recording.jfr');
  const methods = new Map();
  const sampled = new Map();
  const allocations = new Map();
  const collectors = new Map();
  let totalPauseMs = 0;
  let longestPauseMs = 0;
  let sampleCount = 0;
  try {
    await fs.writeFile(file, contents, { flag: 'wx', mode: 0o600, signal });
    // 按事件组分批读取，逐批释放 JSON。每组限制输出，避免大文件耗尽桌面进程内存。
    for (const [label, types] of EVENT_GROUPS) {
      emit('status', '正在分析 JFR · ' + label);
      const json = await runCommand(executable, ['-J-Dfile.encoding=UTF-8', '-J-Xmx256m', 'print',
        '--json', '--stack-depth', '1', '--events', types, file],
      { signal, timeout: 30000, maxOutputBytes: MAX_JSON_BYTES });
      const events = JSON.parse(json)?.recording?.events;
      if (!Array.isArray(events)) throw new Error('无法识别 JFR 事件结构');
      for (const { type, values } of events) {
        if (type === 'jdk.ExecutionSample' || type === 'jdk.NativeMethodSample') {
          const method = values.stackTrace?.frames?.[0]?.method;
          if (!method?.type?.name || !method.name) continue;
          sampleCount++;
          add(methods, method.type.name.replaceAll('/', '.') + '.' + method.name + (method.descriptor || ''), 1);
        } else if (type === 'jdk.GarbageCollection') {
          add(collectors, values.name || '未知回收器', 1);
          const sum = durationMs(values.sumOfPauses);
          const longest = durationMs(values.longestPause);
          totalPauseMs = sum === null || totalPauseMs === null ? null : totalPauseMs + sum;
          longestPauseMs = longest === null || longestPauseMs === null ? null : Math.max(longestPauseMs, longest);
        } else {
          const weighted = type === 'jdk.ObjectAllocationSample';
          const bytes = weighted ? values.weight : values.allocationSize;
          if (Number.isFinite(bytes) && bytes > 0) {
            add(weighted ? sampled : allocations, values.objectClass?.name?.replaceAll('/', '.') || '未知类', bytes);
          }
        }
      }
    }
    // 新版 JDK 按采样权重估算，旧 JDK 仅列记录到的分配事件，避免两种口径重复累加。
    return { methods: top(methods), sampleCount, allocations: top(sampled.size ? sampled : allocations),
      weighted: sampled.size > 0, collectors: [...collectors], totalPauseMs, longestPauseMs };
  } catch (error) {
    if (signal.aborted) throw new Error('操作已取消');
    if (error.code === 'ENOENT') throw new Error('找不到本地 JFR 工具，请使用包含 jdk.jfr 的运行时');
    if (error instanceof SyntaxError) throw new Error('JFR 工具输出格式无效，请核对本机 JDK 版本');
    throw error;
  } finally {
    await fs.rm(file, { force: true });
    await fs.rmdir(directory);
  }
}

module.exports = { analyzeJfr };
