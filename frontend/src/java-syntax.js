import { parse } from 'java-parser';

const TYPE_DECLARATIONS = new Set([
  'normalClassDeclaration', 'normalInterfaceDeclaration', 'annotationInterfaceDeclaration',
  'enumDeclaration', 'recordDeclaration'
]);
const CALLABLE_DECLARATIONS = new Set([
  'methodDeclarator', 'constructorDeclarator', 'compactConstructorDeclaration', 'annotationInterfaceElementDeclaration'
]);

// 在 Worker 中解析完整草稿。只返回声明坐标和签名，不把整棵语法树传回编辑线程。
export function offlineJavaMethods(source) {
  const methods = [];
  function visit(node, owner) {
    const children = node.children;
    if (TYPE_DECLARATIONS.has(node.name)) {
      const type = children.typeIdentifier[0].children.Identifier[0].image;
      owner = owner ? owner + '.' + type : type;
    } else if (node.name === 'unqualifiedClassInstanceCreationExpression' && children.classBody) {
      owner += '.匿名类@' + node.location.startLine;
    } else if (node.name === 'enumConstant' && children.classBody) {
      owner += '.' + children.Identifier[0].image;
    } else if (CALLABLE_DECLARATIONS.has(node.name)) {
      const name = children.Identifier?.[0] || children.simpleTypeName[0].children.typeIdentifier[0].children.Identifier[0];
      const end = children.RBrace?.[0].endOffset ?? name.endOffset;
      const signature = source.slice(name.startOffset, end + 1).replace(/\s+/g, ' ');
      methods.push({ owner, signature, line: name.startLine, column: name.startColumn });
    }
    for (const group of Object.values(children)) {
      for (const child of group) if (child.children) visit(child, owner);
    }
  }
  visit(parse(source), '');
  return methods;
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
