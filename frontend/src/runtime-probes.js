// 表达式完全由主进程拼装。只在目标 JVM 上投影元数据，不读取业务对象的属性或 toString。
const MAX_LINE = 65535;
const DESCRIPTOR = /^\((?:\[*(?:[BCDFIJSZ]|L[\w$/]+;))*\)(?:V|\[*(?:[BCDFIJSZ]|L[\w$/]+;))$/;
const PROBE_LIMITS = ' -n 3 -x 2 -M 4096';
const PRIVATE_NAME = '.*(pass|secret|token|auth|cookie|credential|phone|mobile|card|identity|idno|patient|pin|key).*';

function describe(value, showNumbers) {
  const text = value + ' instanceof java.lang.String ? "String(length="+' + value + '.length()+")" : ';
  const number = showNumbers
    ? '(' + ['Integer', 'Short', 'Byte', 'Long'].map((name) => value + ' instanceof java.lang.' + name).join(' || ')
      + ') && ' + value + ' >= -999999 && ' + value + ' <= 999999 ? ' + value + '.toString() : '
    : '';
  return '(' + value + ' == null ? "null" : ' + text + number
    + value + ' instanceof java.lang.Boolean ? ' + value + '.toString() : ' + value + '.getClass().getName())';
}

function probeCommand(request, name, method, loader, timeout) {
  const base = 'line --class ' + name + ' --method ' + method + loader;
  if (request.type === 'lines') return base + ' --list-lines';
  const numeric = request.showNumbers === true;
  const params = '"args="+params.{' + describe('#this', numeric) + '}';
  if (request.type === 'watch') {
    const result = '"return="+' + describe('returnObj', numeric);
    const error = '"exception="+(throwExp==null?"null":throwExp.getClass().getName())';
    return 'watch' + loader + ' -b -f -n 6 -x 2 -M 4096' + timeout + ' ' + name + ' ' + method
      + " '{" + [params, result, error].join(',') + "}'";
  }
  if (!Number.isInteger(request.line) || request.line < 1 || request.line > MAX_LINE
      || typeof request.descriptor !== 'string' || request.descriptor.length > 2048 || !DESCRIPTOR.test(request.descriptor)) {
    throw new Error('请先加载并选择该方法的可探测行');
  }
  const local = '"locals="+localVarMap.entrySet().{#this.key+"="+(#this.key.toLowerCase().matches("'
    + PRIVATE_NAME + '")?"***":' + describe('#this.value', numeric) + ')}';
  return base + " --desc '" + request.descriptor + "' --line " + request.line + ' --stack --stack-depth 8'
    + PROBE_LIMITS + timeout + " --express '{" + params + ',' + local + "}'";
}

// 只传输固定表达式的结果及定位字段，原始命令和会话数据不交给界面。
function probeResult(row) {
  if (typeof row.value !== 'string') throw new Error('未收到可识别的脱敏观察结果');
  return { className: row.className, methodName: row.methodName, ts: row.ts, cost: row.cost,
    lineNumber: row.lineNumber, accessPoint: row.accessPoint, value: row.value.slice(0, 4096),
    stack: (row.stackTrace || []).slice(0, 8).map(({ className, methodName, lineNumber }) =>
      className + '.' + methodName + (lineNumber > 0 ? ':' + lineNumber : '')) };
}

module.exports = { probeCommand, probeResult };
