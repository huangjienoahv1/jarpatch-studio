import { format } from 'prettier/standalone';
import java from 'prettier-plugin-java';
import { parse } from 'java-parser';
import { inspectJavaMembers } from './java-members.js';
import xml from '@prettier/plugin-xml';
import { applyEdits, format as formatJson, parseTree, printParseErrorCode } from 'jsonc-parser';
import { checkJavaExpression, extractJavaVariable, offlineJavaMethods, offlineJavaNavigation, validateLocalRename } from './java-syntax.js';

// JSON 只替换空白，保留大整数、字符串转义、重复键及原始键顺序。
function formatJsonDocument(source, options) {
  const errors = [];
  parseTree(source, errors, { disallowComments: true });
  if (errors.length) {
    const { error, offset } = errors[0];
    const line = source.slice(0, offset).split(/\r\n?|\n/).length;
    throw new Error('JSON 第 ' + line + ' 行：' + printParseErrorCode(error));
  }
  return applyEdits(source, formatJson(source, undefined, options));
}

self.onmessage = async ({ data }) => {
  try {
    const { source, language, tabSize, insertSpaces, eol } = data;
    if (data.operation === 'extractJavaVariable') {
      self.postMessage({ result: extractJavaVariable(source, data.start, data.end, data.keywords) });
      return;
    }
    if (data.operation === 'javaClassMembers') {
      self.postMessage({ result: inspectJavaMembers(source, parse(source), data.offset, data.indent, data.selection) });
      return;
    }
    if (data.operation === 'javaCheckInsertion') {
      parse(source.slice(0, data.offset) + data.insertion + source.slice(data.offset));
      self.postMessage({ result: true });
      return;
    }
    if (data.operation === 'javaLocalRename') {
      self.postMessage({ result: validateLocalRename(source, data.binding, data.newName) });
      return;
    }
    if (data.operation === 'javaNavigation') {
      self.postMessage({ result: offlineJavaNavigation(source) });
      return;
    }
    if (data.operation === 'javaMethods') {
      self.postMessage({ result: offlineJavaMethods(source, data.includeMembers === true) });
      return;
    }
    if (data.operation === 'javaExpression') {
      self.postMessage({ result: checkJavaExpression(source) });
      return;
    }
    let formatted;
    if (language === 'json') {
      formatted = formatJsonDocument(source, { tabSize, insertSpaces, eol });
    } else {
      const options = {
        tabWidth: tabSize, useTabs: !insertSpaces, endOfLine: eol === '\r\n' ? 'crlf' : 'lf'
      };
      if (language === 'java') {
        formatted = await format(source, { ...options, parser: 'java', plugins: [java] });
      } else if (language === 'xml') {
        // xml:space 具有继承语义，出现 preserve 的文档采用严格空白模式。
        const whitespace = /\bxml:space\s*=\s*(['"])preserve\1/.test(source) ? 'strict' : 'preserve';
        formatted = await format(source, { ...options, parser: 'xml', plugins: [xml], xmlWhitespaceSensitivity: whitespace });
      } else {
        throw new Error('当前文件类型没有格式化器');
      }
    }
    self.postMessage({ result: formatted });
  } catch (error) {
    const message = error.message || String(error);
    const location = data.operation && message.match(/(?:lexing|parsing) errors detected in line: (\d+), column: (\d+)/);
    self.postMessage({ error: location
      ? 'Java 语法无法解析，请检查第 ' + location[1] + ' 行第 ' + location[2] + ' 列附近的代码'
      : message });
  }
};
