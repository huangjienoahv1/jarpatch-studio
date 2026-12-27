// 分析和排版分开，解析在 Worker 内执行，切换勾选只重排当前类的成员。
const TYPE_NODES = new Set(['classDeclaration', 'interfaceDeclaration', 'recordDeclaration', 'enumDeclaration']);
const SIGNATURE_WIDTH = 110;
const SENSITIVE_NAME = /password|passwd|pwd|secret|token|credential|private_?key|api_?key|access_?key|authorization|cookie|salt/i;

function classAtCursor(tree, offset, text) {
  let selected;
  function visit(node) {
    if (offset < node.location.startOffset || offset > node.location.endOffset + 1) return;
    const { name, children } = node;
    if (TYPE_NODES.has(name)) selected = children.normalClassDeclaration ? node : null;
    if (name === 'classBody' && node !== selected?.children.normalClassDeclaration[0].children.classBody[0]) selected = null;
    // java-parser 3.0.1 在类体内可能把嵌套 record 当成返回类型为 record 的方法。
    if (name === 'methodDeclaration' && text(children.methodHeader[0].children.result[0]) === 'record') selected = null;
    for (const group of Object.values(children)) {
      for (const item of group) if (item.children) visit(item);
    }
  }
  visit(tree);
  if (!selected) throw new Error('请将光标放在要生成成员的普通 Java 类中，接口、枚举、record 和匿名类不支持生成');
  return selected.children;
}

// 以简单类型和数组维度保守判重，避免为 List<A> 与 List<B> 生成擦除后冲突的签名。
function typeKey(type) {
  let depth = 0;
  let raw = '';
  for (const char of type) {
    if (char === '<') depth++;
    else if (char === '>') depth--;
    else if (!depth) raw += char;
  }
  return raw.replace(/\s/g, '').split('.').at(-1);
}

function parameterKey(declarator, text) {
  const parameters = declarator.children.formalParameterList?.[0].children.formalParameter || [];
  return parameters.map(parameter => {
    const { variableParaRegularParameter, variableArityParameter } = parameter.children;
    const parts = (variableParaRegularParameter || variableArityParameter)[0].children;
    const dims = parts.variableDeclaratorId?.[0].children.dims?.[0];
    return typeKey(text(parts.unannType[0]) + (variableArityParameter ? '[]' : dims ? text(dims) : ''));
  }).join(',');
}

function accessorNames(name, type) {
  const primitive = type === 'boolean';
  const stem = primitive && /^is[A-Z]/.test(name) ? name.slice(2) : name;
  const suffix = /^[a-z][A-Z]/.test(stem) ? stem : stem[0].toUpperCase() + stem.slice(1);
  return { getter: (primitive ? 'is' : 'get') + suffix, setter: 'set' + suffix };
}

export function inspectJavaMembers(source, tree, offset, defaultIndent, selection) {
  const text = node => source.slice(node.location.startOffset, node.location.endOffset + 1);
  const declaration = classAtCursor(tree, offset, text);
  const type = declaration.normalClassDeclaration[0].children;
  const className = type.typeIdentifier[0].children.Identifier[0].image;
  const body = type.classBody[0].children;
  const members = body.classBodyDeclaration || [];
  const fields = [];
  const methods = new Set(['getClass()']);
  const constructors = [];
  const visibility = declaration.classModifier?.map(text).find(token => ['public', 'protected', 'private'].includes(token));
  const lineStart = at => Math.max(source.lastIndexOf('\n', at - 1), source.lastIndexOf('\r', at - 1)) + 1;
  const indentAt = at => source.slice(lineStart(at), at).match(/^[ \t]*/)[0];
  const base = indentAt(type.Class[0].startOffset);
  const existing = members.length ? indentAt(members[0].location.startOffset) : '';
  const unit = existing.startsWith(base) && existing.length > base.length ? existing.slice(base.length) : defaultIndent;
  const brace = body.RCurly[0].startOffset;
  const standalone = !source.slice(lineStart(brace), brace).trim();
  const insertAt = standalone ? lineStart(brace) : brace;
  const eol = source.match(/\r\n?|\n/)?.[0] || '\n';
  let staticCount = 0;
  for (const member of members) {
    const ctor = member.children.constructorDeclaration?.[0];
    if (ctor) constructors.push(parameterKey(ctor.children.constructorDeclarator[0], text));
    const item = member.children.classMemberDeclaration?.[0].children;
    if (!item) continue;
    const method = item.methodDeclaration?.[0].children.methodHeader[0].children.methodDeclarator[0];
    if (method) methods.add(method.children.Identifier[0].image + '(' + parameterKey(method, text) + ')');
    const field = item.fieldDeclaration?.[0].children;
    if (!field) continue;
    const modifiers = field.fieldModifier || [];
    const isFinal = modifiers.some(modifier => modifier.children.Final);
    for (const variable of field.variableDeclaratorList[0].children.variableDeclarator) {
      if (modifiers.some(modifier => modifier.children.Static)) {
        staticCount++;
        continue;
      }
      const id = variable.children.variableDeclaratorId[0].children;
      const token = id.Identifier[0];
      const name = token.image;
      const selected = selection && selection.start <= token.endOffset && selection.end > token.startOffset;
      const fieldType = text(field.unannType[0]) + (id.dims ? text(id.dims[0]) : '');
      const initialized = Boolean(variable.children.variableInitializer);
      fields.push({ name, type: fieldType, key: typeKey(fieldType), isFinal, initialized, selected,
        sensitive: SENSITIVE_NAME.test(name),
        ...accessorNames(name, fieldType) });
    }
  }
  for (const field of fields) {
    field.hasGetter = methods.has(field.getter + '()') ||
      (field.type === 'boolean' && methods.has('get' + field.setter.slice(3) + '()'));
    field.hasSetter = methods.has(field.setter + '(' + field.key + ')');
  }
  const parameters = type.typeParameters?.[0].children.typeParameterList[0].children.typeParameter || [];
  const castType = className + (parameters.length ? '<' + parameters.map(() => '?').join(', ') + '>' : '');
  return { fields, staticCount, className, castType, constructors, base, unit, insertAt, eol,
    hasToString: methods.has('toString()'),
    hasEquality: methods.has('equals(Object)') || methods.has('hashCode()'),
    prefix: standalone && !members.length ? '' : standalone ? eol : eol + eol,
    suffix: eol + (standalone ? '' : base), visibility: visibility ? visibility + ' ' : '',
    hasInitializer: members.some(member => member.children.instanceInitializer),
    extendsClass: Boolean(type.classExtends) };
}

export function memberOptions(field, mode) {
  if (mode === 'equality' || mode === 'toString') return { disabled: false };
  if (mode === 'constructor') {
    return { disabled: field.isFinal && field.initialized, required: field.isFinal && !field.initialized };
  }
  const getter = mode !== 'setter' && !field.hasGetter;
  const setter = mode !== 'getter' && !field.hasSetter && !field.isFinal;
  return { getter, setter, disabled: !getter && !setter };
}

// 每个数组字段的比较、哈希和输出使用相同的深度，避免多维数组按引用比较。
function objectFieldExpressions({ name, key }) {
  const value = 'this.' + name;
  const other = 'that.' + name;
  if (key.endsWith('[]')) {
    const primitiveArray = /^(boolean|byte|short|int|long|char|float|double)\[\]$/.test(key);
    const method = operation => 'java.util.Arrays.' + (primitiveArray ? operation :
      'deep' + operation[0].toUpperCase() + operation.slice(1));
    return {
      equal: method('equals') + '(' + value + ', ' + other + ')',
      hash: method('hashCode') + '(' + value + ')',
      display: method('toString') + '(' + value + ')'
    };
  }
  let equal = 'java.util.Objects.equals(' + value + ', ' + other + ')';
  if (/^(boolean|byte|short|int|long|char)$/.test(key)) equal = value + ' == ' + other;
  if (key === 'float' || key === 'double') {
    equal = (key === 'float' ? 'java.lang.Float' : 'java.lang.Double') + '.compare(' + value + ', ' + other + ') == 0';
  }
  return { equal, hash: 'java.util.Objects.hashCode(' + value + ')', display: value };
}

function addObjectMethods(info, fields, mode, add, notes) {
  const { unit, className, castType } = info;
  if (mode === 'toString' && info.hasToString) throw new Error('当前类已有 toString()');
  if (mode === 'equality' && info.hasEquality) throw new Error('当前类已有 equals(Object) 或 hashCode()，请手动核对这两个方法');
  if (!fields.length) throw new Error('请至少选择一个字段');
  if (info.extendsClass) notes.push('仅使用当前类字段，未包含父类状态');
  const expressions = fields.map(objectFieldExpressions);
  const continuation = unit + unit;
  if (mode === 'toString') {
    if (fields.some(field => field.sensitive)) notes.push('已选疑似敏感字段，输出可能泄露信息');
    add('toString()', [
      '/** @return 所选字段的文本表示 */', '@Override', 'public java.lang.String toString() {',
      unit + 'return "' + className + '{"',
      ...expressions.map(({ display }, index) => continuation + '+ "' + (index ? ', ' : '') + fields[index].name + '=" + ' + display),
      continuation + '+ "}";', '}'
    ]);
    return;
  }
  add('equals(Object)', [
    '/** {@inheritDoc} */', '@Override', 'public boolean equals(java.lang.Object other) {',
    unit + 'if (this == other) return true;',
    unit + 'if (other == null || getClass() != other.getClass()) return false;',
    unit + castType + ' that = (' + castType + ') other;',
    ...expressions.map(({ equal }, index) => (index ? continuation + '&& ' : unit + 'return ') +
      equal + (index === expressions.length - 1 ? ';' : '')), '}'
  ]);
  add('hashCode()', [
    '/** {@inheritDoc} */', '@Override', 'public int hashCode() {',
    unit + 'int result = 1;',
    ...expressions.map(({ hash }) => unit + 'result = 31 * result + ' + hash + ';'),
    unit + 'return result;', '}'
  ]);
}

export function generateJavaMembers(info, mode, selected) {
  const { base, unit, className, eol } = info;
  const indent = base + unit;
  const blocks = [];
  const signatures = new Set();
  const notes = [];
  function add(signature, lines) {
    if (signatures.has(signature)) throw new Error('所选字段会重复生成 ' + signature + '，请调整选择');
    signatures.add(signature);
    blocks.push(lines.map(line => indent + line).join(eol));
  }
  const fields = info.fields.filter(field => {
    const options = memberOptions(field, mode);
    return options.required || (!options.disabled && selected.has(field.name));
  });
  if (mode === 'equality' || mode === 'toString') {
    addObjectMethods(info, fields, mode, add, notes);
  } else if (mode === 'constructor') {
    const key = fields.map(field => field.key).join(',');
    if (info.constructors.includes(key)) throw new Error('当前类已有相同参数类型的构造器');
    if (info.hasInitializer && fields.some(field => field.isFinal)) {
      throw new Error('类中存在实例初始化块，无法确定 final 字段的赋值位置，请手动核对');
    }
    if (fields.length && !info.constructors.length && !fields.some(field => field.isFinal)) {
      add('()', ['/** 创建 ' + className + ' 实例。 */', info.visibility + className + '() {', '}']);
      notes.push('同步保留原有无参构造能力');
    }
    const args = fields.map(field => field.type + ' ' + field.name);
    const docs = fields.map(field => ' * @param ' + field.name + ' 字段初始值');
    const assignments = fields.map(field => unit + 'this.' + field.name + ' = ' + field.name + ';');
    const access = !args.length && !info.constructors.length ? info.visibility : 'public ';
    const head = access + className + '(';
    const single = head + args.join(', ') + ') {';
    const signature = args.length > 1 && indent.length + single.length > SIGNATURE_WIDTH
      ? [head, ...args.map((arg, i) => unit + unit + arg + (i === args.length - 1 ? ') {' : ','))]
      : [single];
    add('(' + key + ')', ['/**', ' * 创建 ' + className + ' 实例。', ...docs, ' */',
      ...signature, ...assignments, '}']);
    if (info.extendsClass) notes.push('请确认父类有可用的无参构造器');
  } else {
    for (const field of fields) {
      const { getter, setter } = memberOptions(field, mode);
      const { type, name } = field;
      if (getter) add(field.getter + '()', [
        '/** @return ' + name + ' 的当前值 */',
        'public ' + type + ' ' + field.getter + '() {', unit + 'return this.' + name + ';', '}'
      ]);
      if (setter) add(field.setter + '(' + field.key + ')', [
        '/** @param ' + name + ' 要设置的新值 */',
        'public void ' + field.setter + '(' + type + ' ' + name + ') {', unit + 'this.' + name + ' = ' + name + ';', '}'
      ]);
    }
  }
  if (!blocks.length) throw new Error('请选择至少一个可生成的字段');
  const code = blocks.join(eol + eol);
  return { code, count: blocks.length, notes, insertion: info.prefix + code + info.suffix };
}
