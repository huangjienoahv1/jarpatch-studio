import { lexAndParse, parse } from 'java-parser';
import { localJavaBindings } from './java-locals.js';

const TYPE_DECLARATIONS = new Set([
  'normalClassDeclaration', 'normalInterfaceDeclaration', 'annotationInterfaceDeclaration',
  'enumDeclaration', 'recordDeclaration'
]);
const CALLABLE_DECLARATIONS = new Set([
  'methodDeclarator', 'constructorDeclarator', 'compactConstructorDeclaration', 'annotationInterfaceElementDeclaration'
]);

// 在 Worker 中解析完整草稿。方法大纲只取可调用声明，项目查找还需要类型和字段。
export function offlineJavaMethods(source, includeMembers = false) {
  return collectJavaDeclarations(source, parse(source), includeMembers);
}

// 当前文件大纲与局部跳转共用一次解析。项目检索不生成各文件的局部引用表。
export function offlineJavaNavigation(source) {
  return navigationFromTree(source, parse(source));
}

function navigationFromTree(source, tree) {
  const recordNodes = new WeakSet();
  const methods = collectJavaDeclarations(source, tree, false, recordNodes);
  return { methods, locals: localJavaBindings(tree, recordNodes) };
}

// 只在副本中改名，再用同一个 Java 解析器复核语法、可见范围和所有引用位置。
export function validateLocalRename(source, binding, newName) {
  const sites = [binding, ...binding.references].sort((a, b) => a.offset - b.offset);
  const expected = new Set();
  const parts = [];
  let previous = 0;
  for (const site of sites) {
    if (site.offset < previous || !source.startsWith(binding.name, site.offset)) {
      throw new Error('第 ' + site.line + ' 行的标识符与预览不一致，请重新发起重命名');
    }
    parts.push(source.slice(previous, site.offset), newName);
    expected.add(site.offset + expected.size * (newName.length - binding.name.length));
    previous = site.offset + binding.name.length;
  }
  parts.push(source.slice(previous));
  const updated = parts.join('');
  const { cst, tokens } = lexAndParse(updated);
  const { locals } = navigationFromTree(updated, cst);
  const renamed = locals.find(item => item.offset === binding.offset && item.name === newName);
  if (!renamed || renamed.kind !== binding.kind) throw new Error('无法确认改名后的声明，请换一个名称');
  const conflict = locals.find(item => item !== renamed && item.name === newName &&
    item.start <= renamed.end && renamed.start <= item.end);
  if (conflict) throw new Error('第 ' + conflict.line + ' 行已有同一作用域的「' + newName + '」');

  // 语法树不跨类体绑定。遇到可能捕获外部变量的匿名类、同名字段读取等，整次拒绝。
  // 跳过限定成员和普通方法调用，它们不引用局部变量。注释和字符串由词法分析器隔离。
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token.startOffset < renamed.start || token.startOffset > renamed.end ||
        expected.has(token.startOffset) || (token.image !== binding.name && token.image !== newName)) continue;
    const before = tokens[i - 1]?.image;
    if (before === '.' || before === '::' || tokens[i + 1]?.image === '(') continue;
    throw new Error('第 ' + token.startLine + ' 行还有「' + token.image + '」，无法确认是否会改变引用，请使用 JDT LS 核对');
  }
  if (renamed.references.length !== binding.references.length ||
      renamed.references.some(ref => !expected.has(ref.offset))) {
    throw new Error('改名后的引用与预览不一致，已保留原文');
  }
  return { count: expected.size };
}

function collectJavaDeclarations(source, tree, includeMembers, recordNodes) {
  const declarations = [];
  function visit(node, owner, origin = { offset: 0, line: 1, column: 1 }) {
    const children = node.children;
    const lineAt = line => origin.line + line - 1;
    const columnAt = (line, column) => line === 1 ? origin.column + column - 1 : column;
    const slice = (start, end) => source.slice(origin.offset + start, origin.offset + end + 1);
    function add(token, owner, kind, signature = token.image) {
      declarations.push({ owner, kind, name: token.image, signature,
        line: lineAt(token.startLine), column: columnAt(token.startLine, token.startColumn) });
    }
    // java-parser 3.0.1 在类体内优先尝试方法语法，可能把 record 识别成返回类型。
    // 将该声明交回库的 record 入口并换算坐标，避免误报方法或漏掉组件和嵌套成员。
    if (node.name === 'methodDeclaration' || node.name === 'interfaceMethodDeclaration') {
      const result = children.methodHeader[0].children.result[0].location;
      if (slice(result.startOffset, result.endOffset) === 'record') {
        recordNodes?.add(node);
        const record = parse(slice(result.startOffset, node.location.endOffset), 'recordDeclaration');
        visit(record, owner, {
          offset: origin.offset + result.startOffset, line: lineAt(result.startLine),
          column: columnAt(result.startLine, result.startColumn)
        });
        return;
      }
    }
    if (TYPE_DECLARATIONS.has(node.name)) {
      const type = children.typeIdentifier[0].children.Identifier[0];
      if (includeMembers) add(type, owner, 'type');
      owner = owner ? owner + '.' + type.image : type.image;
    } else if (node.name === 'unqualifiedClassInstanceCreationExpression' && children.classBody) {
      owner += '.匿名类@' + lineAt(node.location.startLine);
    } else if (node.name === 'enumConstant') {
      if (includeMembers) add(children.Identifier[0], owner, 'enum');
      if (children.classBody) owner += '.' + children.Identifier[0].image;
    } else if (includeMembers && (node.name === 'fieldDeclaration' || node.name === 'constantDeclaration')) {
      const type = children.unannType[0].location;
      const typeName = slice(type.startOffset, type.endOffset).replace(/\s+/g, ' ');
      for (const variable of children.variableDeclaratorList[0].children.variableDeclarator) {
        const token = variable.children.variableDeclaratorId[0].children.Identifier?.[0];
        if (token) add(token, owner, 'field', typeName + ' ' + token.image);
      }
    } else if (includeMembers && (node.name === 'recordComponent' || node.name === 'variableArityRecordComponent')) {
      if (children.Identifier) add(children.Identifier[0], owner, 'component');
    } else if (CALLABLE_DECLARATIONS.has(node.name)) {
      const name = children.Identifier?.[0] || children.simpleTypeName[0].children.typeIdentifier[0].children.Identifier[0];
      const end = children.RBrace?.[0].endOffset ?? name.endOffset;
      const signature = slice(name.startOffset, end).replace(/\s+/g, ' ');
      add(name, owner, children.simpleTypeName ? 'constructor' : 'method', signature);
    }
    for (const group of Object.values(children)) {
      for (const child of group) if (child.children) visit(child, owner, origin);
    }
  }
  visit(tree, '');
  return declarations;
}

// 后缀只包围一条完整表达式，拒绝顶层赋值、lambda 和不属于表达式的前后缀。
export function checkJavaExpression(source) {
  const tree = parse(source, 'expression');
  const conditional = tree.children.conditionalExpression?.[0];
  const binary = conditional?.children.binaryExpression[0].children;
  if (!binary || binary.AssignmentOperator || tree.location.startOffset !== 0 ||
      tree.location.endOffset !== source.length - 1) {
    throw new Error('请将单个 Java 表达式放在独立一行，再使用后缀补全');
  }
  return { group: Boolean(conditional.children.QuestionMark || binary.Instanceof || binary.unaryExpression.length > 1) };
}
