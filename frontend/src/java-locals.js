// 只在当前文件上建立词法作用域。类体隔开内外成员，Lambda 则保留外层局部变量。
const TYPE_BODIES = new Set(['classBody', 'interfaceBody', 'recordBody', 'enumBody', 'annotationInterfaceBody']);
const SCOPES = new Set([
  'block', 'constructorBody', 'switchBlock', 'basicForStatement', 'enhancedForStatement',
  'lambdaExpression', 'catchClause', 'tryWithResourcesStatement',
  'methodDeclaration', 'interfaceMethodDeclaration', 'constructorDeclaration'
]);
const PARAMETER_NODES = new Set([
  'variableParaRegularParameter', 'variableArityParameter', 'regularLambdaParameter',
  'conciseLambdaParameter', 'lambdaParameters', 'catchFormalParameter'
]);
const LOCAL_PARENTS = new Set(['localVariableDeclarationStatement', 'forInit', 'enhancedForStatement', 'resource']);

function identifier(children) {
  return children.variableDeclaratorId?.[0].children.Identifier?.[0] ?? children.Identifier?.[0];
}

// 对 a.b() 只考虑 a，排除 this.a、无接收者的方法调用 a() 和类型字面量。
function variableUse(primary) {
  const name = primary.primaryPrefix[0].children.fqnOrRefType?.[0].children;
  if (!name) return;
  const suffix = primary.primarySuffix?.[0].children;
  if (suffix?.classLiteralSuffix || suffix?.This || (!name.fqnOrRefTypePartRest && suffix?.methodInvocationSuffix)) return;
  return name.fqnOrRefTypePartFirst[0].children.fqnOrRefTypePartCommon[0].children.Identifier?.[0];
}

function position(token) {
  return { line: token.startLine, column: token.startColumn, offset: token.startOffset };
}

/** 解析声明和使用位置，返回可传回编辑器的坐标，不保留语法树和源文件正文。 */
export function localJavaBindings(tree, recordNodes) {
  const bindings = [];
  const uses = [];
  function declare(scope, token, kind, start, end) {
    if (!scope || !token) return;
    const binding = { ...position(token), name: token.image, kind, start, end, references: [] };
    bindings.push(binding);
    scope.names.set(token.image, { binding, start, end });
  }

  function visit(node, parent, scope) {
    // 解析器误读成方法的嵌套 record 已由声明解析单独处理，不能把组件当作形参。
    if (recordNodes.has(node)) return;
    const { name, children } = node;
    if (TYPE_BODIES.has(name)) scope = null;
    if (SCOPES.has(name)) scope = { parent: scope, node, names: new Map() };
    if (scope && name === 'localVariableDeclaration' && LOCAL_PARENTS.has(parent)) {
      const body = scope.node.children;
      for (const variable of children.variableDeclaratorList[0].children.variableDeclarator) {
        const token = identifier(variable.children);
        if (!token) continue;
        // 增强 for 的迭代变量在循环体才可见，资源变量在 catch 和 finally 中不可见。
        const start = parent === 'enhancedForStatement' ? body.statement[0].location.startOffset : token.startOffset;
        const end = parent === 'resource' ? body.block[0].location.endOffset : scope.node.location.endOffset;
        declare(scope, token, parent === 'resource' ? '资源变量' : '局部变量', start, end);
      }
    } else if (scope && PARAMETER_NODES.has(name)) {
      const owner = scope.node.children;
      const body = owner.methodBody || owner.constructorBody || owner.lambdaBody || owner.block;
      const token = identifier(children);
      if (body && token) {
        const kind = owner.lambdaBody ? 'Lambda 参数' : name === 'catchFormalParameter' ? '异常参数' : '参数';
        declare(scope, token, kind, body[0].location.startOffset, body[0].location.endOffset);
      }
    } else if (scope && name === 'primary') {
      const token = variableUse(children);
      if (token) uses.push({ scope, token });
    }
    for (const group of Object.values(children)) {
      for (const child of group) if (child.children) visit(child, name, scope);
    }
  }
  visit(tree, '', null);
  // CST 按语法节点分组，不依赖对象键的遍历顺序来确定声明先后。
  for (const use of uses) {
    const { token } = use;
    for (let scope = use.scope; scope; scope = scope.parent) {
      const entry = scope.names.get(token.image);
      if (entry && token.startOffset >= entry.start && token.endOffset <= entry.end) {
        entry.binding.references.push(position(token));
        break;
      }
    }
  }
  return bindings;
}
