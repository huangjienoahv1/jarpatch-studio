import * as monaco from 'monaco-editor/esm/vs/editor/editor.api.js';
import { isMacintosh } from 'monaco-editor/esm/vs/base/common/platform.js';
import { language as java } from 'monaco-editor/esm/vs/basic-languages/java/java.js';
import { getStandardTokenTypeAtPosition } from 'monaco-editor/esm/vs/editor/common/tokens/lineTokens.js';
import { SnippetController2 } from 'monaco-editor/esm/vs/editor/contrib/snippet/browser/snippetController2.js';
import { SnippetParser } from 'monaco-editor/esm/vs/editor/contrib/snippet/browser/snippetParser.js';
import { MessageController } from 'monaco-editor/esm/vs/editor/contrib/message/browser/messageController.js';
import { ClickLinkGesture } from 'monaco-editor/esm/vs/editor/contrib/gotoSymbol/browser/link/clickLinkGesture.js';
import { SuggestController } from 'monaco-editor/esm/vs/editor/contrib/suggest/browser/suggestController.js';
import 'monaco-editor/esm/vs/editor/contrib/bracketMatching/browser/bracketMatching.js';
import 'monaco-editor/esm/vs/editor/contrib/clipboard/browser/clipboard.js';
import 'monaco-editor/esm/vs/editor/contrib/codeAction/browser/codeActionContributions.js';
import 'monaco-editor/esm/vs/editor/contrib/comment/browser/comment.js';
import 'monaco-editor/esm/vs/editor/contrib/contextmenu/browser/contextmenu.js';
import 'monaco-editor/esm/vs/editor/contrib/cursorUndo/browser/cursorUndo.js';
import 'monaco-editor/esm/vs/editor/contrib/folding/browser/folding.js';
import 'monaco-editor/esm/vs/editor/contrib/gotoError/browser/gotoError.js';
import 'monaco-editor/esm/vs/editor/contrib/inlineCompletions/browser/inlineCompletions.contribution.js';
import 'monaco-editor/esm/vs/editor/contrib/linesOperations/browser/linesOperations.js';
import 'monaco-editor/esm/vs/editor/contrib/multicursor/browser/multicursor.js';
import 'monaco-editor/esm/vs/editor/contrib/parameterHints/browser/parameterHints.js';
import 'monaco-editor/esm/vs/editor/contrib/smartSelect/browser/smartSelect.js';
import 'monaco-editor/esm/vs/editor/contrib/stickyScroll/browser/stickyScrollContribution.js';
import 'monaco-editor/esm/vs/editor/contrib/wordOperations/browser/wordOperations.js';
import 'monaco-editor/esm/vs/editor/standalone/browser/quickAccess/standaloneCommandsQuickAccess.js';
import 'monaco-editor/esm/vs/editor/standalone/browser/quickAccess/standaloneGotoLineQuickAccess.js';

const { CtrlCmd: mod, Shift: shift, Alt: alt, WinCtrl: ctrl } = monaco.KeyMod;
const key = monaco.KeyCode;
const IDEA_CONTEXT = 'jarpatchIdea';
const TEMPLATE_CONTEXT = 'jarpatchJavaTemplate';
const POSTFIX_CONTEXT = 'jarpatchJavaPostfix';
const TOKEN_CODE = 0; // Monaco StandardTokenType.Other
const TOKEN_STRING = 2; // Monaco StandardTokenType.String
const JAVA_IDENTIFIER = /^[$_\p{ID_Start}][$\p{ID_Continue}]*$/u;

export function validLocalName(name) {
  return JAVA_IDENTIFIER.test(name) && name !== '_' && name !== 'null' && !java.keywords.includes(name);
}

const POSTFIX_TEMPLATES = new Map([
  ['sout', ['打印到标准输出', value => 'System.out.println(' + value + ');$0']],
  ['serr', ['打印到标准错误', value => 'System.err.println(' + value + ');$0']],
  ['if', ['条件成立时执行', value => 'if (' + value + ') {\n\t$0\n}']],
  ['else', ['条件不成立时执行', value => 'if (!(' + value + ')) {\n\t$0\n}']],
  ['null', ['判断为空', (_, operand) => 'if (' + operand + ' == null) {\n\t$0\n}']],
  ['nn', ['判断非空', (_, operand) => 'if (' + operand + ' != null) {\n\t$0\n}']],
  ['while', ['条件循环', value => 'while (' + value + ') {\n\t$0\n}']],
  ['for', ['增强 for 循环', value => 'for (${1:Type} ${2:item} : ' + value + ') {\n\t$0\n}']],
  ['var', ['声明局部变量', value => '${1:Type} ${2:name} = ' + value + ';$0']],
  ['return', ['返回结果', value => 'return ' + value + ';$0']],
  ['throw', ['抛出异常', value => 'throw ' + value + ';$0']],
  ['soutv', ['打印表达式名称和值', (value, operand, source) => {
    // 表达式作为标签和代码分别转义，标签内的引号及反斜线不能结束 Java 字符串。
    const label = SnippetParser.escape(source.replace(/["\\]/g, '\\$&'));
    return 'System.out.println("' + label + ' = " + (' + value + '));$0';
  }]],
  ['assert', ['断言条件成立', value => 'assert ' + value + ';$0']],
  ['sync', ['同步代码块 synchronized', value => 'synchronized (' + value + ') {\n\t$0\n}']],
  ['switch', ['按值分支', value => 'switch (' + value + ') {\n\tcase ${1:0}:\n\t\t$0\n\t\tbreak;\n\tdefault:\n\t\tbreak;\n}']],
  ['twr', ['自动关闭资源 try with resources', value => 'try (${1:AutoCloseable} ${2:resource} = ' + value + ') {\n\t$0\n}']],
  ['castvar', ['强制转换并声明变量', value => '${1:Type} ${2:name} = ($1) (' + value + ');$0']],
  ['opt', ['包装为 Optional（Java 8+）', value => 'java.util.Optional<${1:Type}> ${2:optional} = java.util.Optional.ofNullable(' + value + ');$0']],
  ['require', ['校验非空 requireNonNull', value => 'java.util.Objects.requireNonNull(' + value + ');$0']],
  ['field', ['赋值给实例字段', value => 'this.${1:field} = ' + value + ';$0']],
  ['fori', ['按次数循环，起始时计算一次上限', value => 'for (int ${1:i} = 0, ${2:limit} = ' + value + '; $1 < $2; $1++) {\n\t$0\n}']]
]);
const SURROUND_TEMPLATES = new Map([
  ['if', 'if (${1:condition}) {\n\t$TM_SELECTED_TEXT\n}$0'],
  ['if / else', 'if (${1:condition}) {\n\t$TM_SELECTED_TEXT\n} else {\n\t$0\n}'],
  ['while', 'while (${1:condition}) {\n\t$TM_SELECTED_TEXT\n}$0'],
  ['for', 'for (int ${1:i} = 0; $1 < ${2:limit}; $1++) {\n\t$TM_SELECTED_TEXT\n}$0'],
  ['try / catch', 'try {\n\t$TM_SELECTED_TEXT\n} catch (${1:Exception} ${2:e}) {\n\t${3:throw new RuntimeException($2);}\n}$0'],
  ['try / finally', 'try {\n\t$TM_SELECTED_TEXT\n} finally {\n\t$0\n}'],
  ['synchronized', 'synchronized (${1:lock}) {\n\t$TM_SELECTED_TEXT\n}$0']
]);
const TEMPLATES = new Map([
  ['sout', ['打印到标准输出', 'System.out.println($0);']],
  ['serr', ['打印到标准错误', 'System.err.println($0);']],
  ['soutv', ['打印变量名和值', 'System.out.println("${1:value} = " + $1);$0']],
  ['psvm', ['main 方法', 'public static void main(String[] args) {\n\t$0\n}']],
  ['main', ['main 方法', 'public static void main(String[] args) {\n\t$0\n}']],
  ['fori', ['按下标循环', 'for (int ${1:i} = 0; $1 < ${2:limit}; $1++) {\n\t$0\n}']],
  ['iter', ['增强 for 循环', 'for (${1:Type} ${2:item} : ${3:items}) {\n\t$0\n}']],
  ['ifn', ['判断为空', 'if (${1:value} == null) {\n\t$0\n}']],
  ['inn', ['判断非空', 'if (${1:value} != null) {\n\t$0\n}']],
  ['psf', ['静态常量', 'public static final ${1:Type} ${2:NAME} = $0;']],
  ['psfs', ['字符串常量', 'public static final String ${1:NAME} = "$0";']],
  ['psfi', ['整型常量', 'public static final int ${1:NAME} = $0;']]
]);

// 只在主编辑器的文本区覆盖快捷键，查找输入框、预览和差异编辑器沿用各自的绑定。
function registerIdeaKeys(editor) {
  const enabled = editor.createContextKey(IDEA_CONTEXT, false);
  const focus = IDEA_CONTEXT + ' && editorTextFocus';
  const writable = focus + ' && !editorReadonly';
  const bindings = [
    [mod | key.KeyD, 'editor.action.duplicateSelection', writable],
    [isMacintosh ? mod | key.Backspace : mod | key.KeyY, 'editor.action.deleteLines', writable],
    [mod | shift | key.KeyZ, 'redo', writable],
    [shift | key.Enter, 'editor.action.insertLineAfter', writable],
    [mod | alt | key.Enter, 'editor.action.insertLineBefore', writable],
    [(isMacintosh ? ctrl : mod) | shift | key.KeyJ, 'editor.action.joinLines', writable],
    [alt | shift | key.UpArrow, 'editor.action.moveLinesUpAction', writable],
    [alt | shift | key.DownArrow, 'editor.action.moveLinesDownAction', writable],
    [mod | key.Slash, 'editor.action.commentLine', writable],
    [mod | (isMacintosh ? alt : shift) | key.Slash, 'editor.action.blockComment', writable],
    [mod | key.KeyR, 'editor.action.startFindReplaceAction', writable],
    [isMacintosh ? alt | key.UpArrow : mod | key.KeyW, 'editor.action.smartSelect.expand'],
    [isMacintosh ? alt | key.DownArrow : mod | shift | key.KeyW, 'editor.action.smartSelect.shrink'],
    [isMacintosh ? ctrl | key.KeyG : alt | key.KeyJ, 'editor.action.addSelectionToNextFindMatch'],
    [isMacintosh ? ctrl | shift | key.KeyG : alt | shift | key.KeyJ, 'cursorUndo', focus + ' && editorHasMultipleSelections'],
    [isMacintosh ? mod | ctrl | key.KeyG : mod | alt | shift | key.KeyJ, 'editor.action.selectHighlights'],
    [isMacintosh ? ctrl | key.KeyM : mod | shift | key.KeyM, 'editor.action.jumpToBracket'],
    [mod | shift | key.KeyA, 'editor.action.quickCommand'],
    [mod | (isMacintosh ? key.KeyL : key.KeyG), 'editor.action.gotoLine'],
    [mod | key.KeyB, 'editor.action.revealDefinition', focus + ' && editorHasDefinitionProvider'],
    [shift | key.F6, 'editor.action.rename', writable + ' && editorHasRenameProvider'],
    [key.F2, 'editor.action.marker.next'],
    [shift | key.F2, 'editor.action.marker.prev'],
    [isMacintosh ? key.F1 : mod | key.KeyQ, 'editor.action.showHover'],
    [mod | key.KeyP, 'editor.action.triggerParameterHints', focus + ' && editorHasSignatureHelpProvider'],
    [alt | key.Enter, 'editor.action.quickFix', writable + ' && editorHasCodeActionsProvider']
  ];
  const rules = monaco.editor.addKeybindingRules(bindings.map(([keybinding, command, when = focus]) =>
    ({ keybinding, command, when })));
  editor.addAction({
    id: 'jarpatch.toggleCase',
    label: '切换大小写',
    precondition: IDEA_CONTEXT + ' && !editorReadonly',
    keybindingContext: 'editorTextFocus',
    keybindings: [mod | shift | key.KeyU],
    run: () => {
      const model = editor.getModel();
      if (!model) return;
      const uppercase = editor.getSelections().some(selection => {
        const text = selection.isEmpty() ? editor.getConfiguredWordAtPosition(selection.getPosition())?.word
          : model.getValueInRange(selection);
        return text && text !== text.toLocaleUpperCase();
      });
      return editor.getAction(uppercase ? 'editor.action.transformToUppercase' : 'editor.action.transformToLowercase').run();
    }
  });
  editor.onDidDispose(() => rules.dispose());
  return enabled;
}

export function registerMethodNavigation(editor, navigate) {
  const modifier = isMacintosh ? ctrl | shift : alt;
  for (const previous of [true, false]) {
    editor.addAction({
      id: previous ? 'jarpatch.previousMethod' : 'jarpatch.nextMethod',
      label: previous ? '上一个 Java 方法' : '下一个 Java 方法',
      precondition: IDEA_CONTEXT + ' && editorLangId == java',
      keybindings: [modifier | (previous ? key.UpArrow : key.DownArrow)],
      keybindingContext: 'editorTextFocus && !suggestWidgetVisible && !parameterHintsVisible',
      run: () => navigate(previous)
    });
  }
}

// 只在明确触发跳转时检索项目。悬停只做当前行的标识符和词法检查。
function javaDeclarationTarget(model, position) {
  if (!model || model.getLanguageId() !== 'java' || !position) return null;
  const word = model.getWordAtPosition(position);
  if (!word) return null;
  const name = word.word.replace(/^@/, '');
  if (!validLocalName(name)) return null;
  const lineNumber = position.lineNumber;
  const column = word.endColumn - name.length;
  const range = new monaco.Range(lineNumber, column, lineNumber, word.endColumn);
  if (getStandardTokenTypeAtPosition(model, range.getStartPosition()) !== TOKEN_CODE) return null;
  const text = model.getLineContent(lineNumber);
  const before = text.slice(0, column - 1);
  const construction = /\bnew\s+(?:[$\w.]+\.)?$/u.test(before);
  const call = !construction && (/^\s*\(/.test(text.slice(word.endColumn - 1)) || /::\s*$/.test(before));
  return { name, range, call, construction };
}

export function registerDeclarationNavigation(facade, lookup) {
  const { editor } = facade;
  const action = editor.addAction({
    id: 'jarpatch.findDeclaration',
    label: '查找 Java 声明（本地）',
    precondition: 'editorLangId == java',
    keybindings: [mod | key.KeyB],
    keybindingContext: IDEA_CONTEXT + ' && editorTextFocus && !editorHasDefinitionProvider',
    contextMenuGroupId: 'navigation',
    contextMenuOrder: 1.2,
    run: () => {
      const target = javaDeclarationTarget(editor.getModel(), editor.getPosition());
      if (target) lookup(target);
      else MessageController.get(editor).showMessage('请把光标放在 Java 标识符上', editor.getPosition());
    }
  });
  const gesture = new ClickLinkGesture(editor);
  const underline = editor.createDecorationsCollection();
  const clear = () => underline.clear();
  function targetAt(mouse, keyboard) {
    if (!facade.ideaKeymap.get() || facade.hidden) return null;
    if (facade.languageClient.serverCapabilities?.definitionProvider &&
        facade.languageClient.isManagedDocumentModel(facade.model)) return null;
    if (!(mouse.hasTriggerModifier || keyboard?.keyCodeIsTriggerKey) || mouse.hasSideBySideModifier ||
        !mouse.isNoneOrSingleMouseDown || mouse.target.type !== monaco.editor.MouseTargetType.CONTENT_TEXT ||
        mouse.target.detail?.injectedText) return null;
    return javaDeclarationTarget(editor.getModel(), mouse.target.position);
  }
  gesture.onMouseMoveOrRelevantKeyDown(([mouse, keyboard]) => {
    const target = targetAt(mouse, keyboard);
    if (!target) return clear();
    if (underline.getRange(0)?.equalsRange(target.range)) return;
    underline.set([{ range: target.range, options: { inlineClassName: 'java-declaration-link' } }]);
  });
  gesture.onCancel(clear);
  editor.onMouseLeave(clear);
  editor.onDidBlurEditorText(clear);
  gesture.onExecute(mouse => {
    clear();
    const target = mouse.isLeftClick && targetAt(mouse);
    if (target) lookup(target);
  });
  editor.onDidDispose(() => {
    action.dispose();
    gesture.dispose();
  });
}

// 让 Monaco 展开选区变量，保留原代码中的 $、反斜线、嵌套缩进和模型换行。
export function prepareJavaSurround(facade) {
  const { editor, model } = facade;
  if (!model || model.getLanguageId() !== 'java' || facade.readOnly) throw new Error('请先打开可编辑的 Java 文件');
  if (editor.getSelections().length !== 1) throw new Error('包围代码需要单个连续选区');
  const selection = editor.getSelection();
  const version = model.getVersionId();
  const start = selection.startLineNumber;
  const end = !selection.isEmpty() && selection.endColumn === 1 && selection.endLineNumber > start
    ? selection.endLineNumber - 1 : selection.endLineNumber;
  const startColumn = model.getLineFirstNonWhitespaceColumn(start);
  const endColumn = model.getLineMaxColumn(end);
  if (!startColumn || (!selection.isEmpty() && (selection.startColumn > startColumn ||
      (selection.endLineNumber === end && selection.endColumn < model.getLineLastNonWhitespaceColumn(end))))) {
    throw new Error('请选择完整的 Java 语句行，或将光标放在需要包围的非空行');
  }
  const range = new monaco.Range(start, startColumn, end, endColumn);
  return {
    files: Array.from(SURROUND_TEMPLATES.keys(), label => ({ label, searchText: label, path: label })),
    hint: start === end ? '包围第 ' + start + ' 行' : '包围第 ' + start + ' 至 ' + end + ' 行',
    apply(label) {
      if (facade.readOnly || facade.model !== model || model.isDisposed() || model.getVersionId() !== version) {
        throw new Error('文档已变化，未包围代码');
      }
      editor.focus();
      editor.setSelection(range);
      SnippetController2.get(editor).insert(SURROUND_TEMPLATES.get(label));
    }
  };
}

// 不替换已有标识符的前半段，也不在成员访问、注释和字符串中展开模板。
function javaPrefix(model, position) {
  const word = model.getWordAtPosition(position);
  if (!word || word.endColumn !== position.column || !/^[a-z]+$/.test(word.word)) return null;
  const before = model.getLineContent(position.lineNumber).slice(0, word.startColumn - 1);
  if (/\.\s*$/.test(before) ||
      getStandardTokenTypeAtPosition(model, position.delta(0, -1)) !== TOKEN_CODE) return null;
  return { ...word, statement: !before.trim() || /[;{}:]\s*$/.test(before) };
}

// 只处理光标所在的独立表达式行，保留行首缩进、尾部注释和空白。
function postfixTarget(editor, typed) {
  const model = editor.getModel();
  if (!model || model.getLanguageId() !== 'java' || editor.getSelections().length !== 1 ||
      !editor.getSelection().isEmpty()) return null;
  const position = editor.getPosition();
  const { lineNumber, column } = position;
  const line = model.getLineContent(lineNumber);
  const start = model.getLineFirstNonWhitespaceColumn(lineNumber);
  if (!start || column <= start) return null;
  const left = line.slice(start - 1, column - 1);
  const suffix = typed ? left.match(/\.([a-z]+)$/) : null;
  if (typed && (!suffix || !POSTFIX_TEMPLATES.has(suffix[1]))) return null;
  const right = line.slice(column - 1).match(/^(\s*;)?\s*(?:\/\/.*)?$/);
  if (!right) return null;
  const token = getStandardTokenTypeAtPosition(model, position.delta(0, -1));
  if (token !== TOKEN_CODE && (typed || token !== TOKEN_STRING || !/["']$/.test(left))) return null;
  const expression = (typed ? left.slice(0, -suffix[0].length) : left.replace(/\.$/, '')).trimEnd();
  if (!expression) return null;
  return { model, position, version: model.getVersionId(), expression, key: suffix?.[1],
    range: new monaco.Range(lineNumber, start, lineNumber, column + (right[1]?.length || 0)) };
}

function postfixSnippet(expression, key, syntax) {
  const value = SnippetParser.escape(expression);
  return POSTFIX_TEMPLATES.get(key)[1](value, syntax.group ? '(' + value + ')' : value, expression);
}

function insertPostfix(facade, target, key, syntax) {
  const { editor } = facade;
  const { model, version, position, expression, range } = target;
  if (model !== facade.model || model.isDisposed() || version !== model.getVersionId() ||
      facade.readOnly || facade.hidden || !editor.getPosition().equals(position) ||
      editor.getSelections().length !== 1 || !editor.getSelection().isEmpty()) {
    throw new Error('代码或光标已变化，未展开后缀');
  }
  // Java 字符串中的反斜杠、美元符号和花括号不能作为 Monaco 模板指令解释。
  const snippet = postfixSnippet(expression, key, syntax);
  editor.focus();
  editor.setSelection(range);
  SnippetController2.get(editor).insert(snippet);
}

export async function introduceJavaVariable(facade, analyze, active) {
  const { editor, model } = facade;
  if (!model || model.getLanguageId() !== 'java' || facade.readOnly || facade.hidden) throw new Error('请打开可编辑的 Java 文件');
  if (editor.getSelections().length !== 1) throw new Error('提取变量只支持单个选区');
  const selection = editor.getSelection();
  const version = model.getVersionId();
  const plan = await analyze({
    operation: 'extractJavaVariable', source: model.getValue(), keywords: java.keywords,
    start: model.getOffsetAt(selection.getStartPosition()), end: model.getOffsetAt(selection.getEndPosition())
  });
  if (!active() || model !== facade.model || model.isDisposed() || version !== model.getVersionId() ||
      facade.readOnly || facade.hidden || editor.getSelections().length !== 1 ||
      !editor.getSelection().equalsRange(selection)) throw new Error('代码或选区已变化，未提取变量');
  const escape = SnippetParser.escape;
  const snippet = escape(plan.type) + ' ${1:' + plan.name + '}' + escape(plan.between) + '$1$0';
  editor.focus();
  editor.setSelection(monaco.Range.fromPositions(model.getPositionAt(plan.at), model.getPositionAt(plan.to)));
  // 原始续行已有完整缩进，禁止模板引擎再次追加当前行的缩进。
  SnippetController2.get(editor).insert(snippet, { adjustWhitespace: false });
}

function templateRow(key, description, build) {
  const label = key + ' · ' + description;
  return { path: key, label, searchText: label, previewTemplate: () => new SnippetParser().parse(build()).toString() };
}

export function prepareJavaTemplate(facade) {
  const { editor, model } = facade;
  if (!model || model.getLanguageId() !== 'java' || facade.readOnly || facade.hidden) throw new Error('请打开可编辑的 Java 文件');
  if (editor.getSelections().length !== 1 || !editor.getSelection().isEmpty()) throw new Error('插入模板前请只保留一个光标，选中的代码可用「包围代码」');
  const position = editor.getPosition();
  const version = model.getVersionId();
  const line = model.getLineContent(position.lineNumber);
  const before = line.slice(0, position.column - 1);
  const word = javaPrefix(model, position);
  const prefix = word?.statement ? word.word : '';
  if ((!prefix && (before.trim() || getStandardTokenTypeAtPosition(model, position) !== TOKEN_CODE)) ||
      line.slice(position.column - 1).trim()) throw new Error('请在空白代码行或模板缩写末尾插入模板');
  const files = Array.from(TEMPLATES, ([key, [description, snippet]]) => templateRow(key, description, () => snippet))
    .filter(row => row.path.startsWith(prefix));
  if (!files.length) throw new Error('没有匹配该缩写的模板，请在空白行查看全部模板');
  return {
    files, hint: '回车插入 · Tab 切换占位符 · Shift+Tab 返回',
    apply(key) {
      if (model !== facade.model || model.isDisposed() || model.getVersionId() !== version || facade.readOnly ||
          facade.hidden || editor.getSelections().length !== 1 || !editor.getSelection().isEmpty() ||
          !editor.getPosition().equals(position)) throw new Error('代码或光标已变化，未插入模板');
      editor.focus();
      SnippetController2.get(editor).insert(TEMPLATES.get(key)[1], { overwriteBefore: prefix.length });
    }
  };
}

export async function prepareJavaPostfix(facade) {
  const target = postfixTarget(facade.editor, false);
  if (!target || facade.readOnly || facade.hidden) throw new Error('请将光标放在单行 Java 表达式末尾');
  const syntax = await facade.checkExpression(target.expression);
  return {
    files: Array.from(POSTFIX_TEMPLATES, ([key, [description]]) => ({
      ...templateRow('.' + key, description, () => postfixSnippet(target.expression, key, syntax)), path: key
    })),
    hint: '第 ' + target.position.lineNumber + ' 行 · 回车展开，Tab 填写占位符',
    apply: key => insertPostfix(facade, target, key, syntax)
  };
}

function registerJavaTemplates(facade) {
  const { editor } = facade;
  const available = editor.createContextKey(TEMPLATE_CONTEXT, false);
  const postfix = editor.createContextKey(POSTFIX_CONTEXT, false);
  const currentWord = () => {
    const model = editor.getModel();
    if (!model || model.getLanguageId() !== 'java' || !editor.getSelection()?.isEmpty()) return null;
    return model.getWordUntilPosition(editor.getPosition()).word;
  };
  let pendingPostfix;
  editor.onDidBlurEditorText(() => { pendingPostfix = null; });
  editor.onDidChangeCursorSelection(() => {
    pendingPostfix = null;
    const word = currentWord();
    available.set(TEMPLATES.has(word) && Boolean(javaPrefix(editor.getModel(), editor.getPosition())?.statement));
    postfix.set(POSTFIX_TEMPLATES.has(word) && Boolean(postfixTarget(editor, true)));
  });
  editor.addCommand(key.Tab, async () => {
    if (pendingPostfix) return;
    const target = postfixTarget(editor, true);
    if (!target || facade.readOnly || facade.hidden) return;
    pendingPostfix = target;
    SuggestController.get(editor)?.cancelSuggestWidget();
    try {
      const syntax = await facade.checkExpression(target.expression);
      if (pendingPostfix === target && editor.hasTextFocus()) insertPostfix(facade, target, target.key, syntax);
    } catch (error) {
      if (pendingPostfix === target && editor.hasTextFocus() && facade.model === target.model) {
        MessageController.get(editor).showMessage(error.message, editor.getPosition());
      }
    } finally {
      if (pendingPostfix === target) pendingPostfix = null;
    }
  }, IDEA_CONTEXT + ' && ' + POSTFIX_CONTEXT + ' && editorTextFocus && !editorReadonly && !editorHasSelection' +
    ' && !editorHasMultipleSelections && !inSnippetMode && !inlineSuggestionVisible && !editorTabMovesFocus');
  // 快速输入后立即按 Tab 时，候选列表可能尚未返回。已有候选、占位符和 AI 建议优先。
  editor.addCommand(key.Tab, () => {
    const word = currentWord();
    if (TEMPLATES.has(word) && !facade.readOnly && javaPrefix(editor.getModel(), editor.getPosition())?.statement) {
      SnippetController2.get(editor).insert(TEMPLATES.get(word)[1], { overwriteBefore: word.length });
    } else {
      editor.trigger('keyboard', 'tab');
    }
  }, TEMPLATE_CONTEXT + ' && editorTextFocus && !editorReadonly && !editorHasMultipleSelections' +
    ' && !suggestWidgetVisible && !inSnippetMode && !inlineSuggestionVisible && !editorTabMovesFocus');

  // 离线时和 Monaco 的单词补全同优先级，避免输入一个字母后把文件中的标识符全部遮掉。
  const providers = ['*', 'java'].map(selector => monaco.languages.registerCompletionItemProvider(selector, {
    provideCompletionItems(model, position) {
      if (model !== facade.model || facade.readOnly || model.getLanguageId() !== 'java') return null;
      const connected = facade.languageClient.isManagedDocumentModel(model);
      if (connected !== (selector === 'java')) return null;
      const prefix = javaPrefix(model, position);
      if (!prefix) return null;
      const range = new monaco.Range(position.lineNumber, prefix.startColumn, position.lineNumber, position.column);
      const suggestions = [];
      if (prefix.statement) {
        for (const [label, [detail, insertText]] of TEMPLATES) {
          if (!label.startsWith(prefix.word)) continue;
          suggestions.push({
            label, detail, insertText, range, kind: monaco.languages.CompletionItemKind.Snippet,
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            sortText: '0' + label, preselect: label === prefix.word
          });
        }
      }
      if (!connected) {
        for (const label of java.keywords) {
          if (label.startsWith(prefix.word) && label !== prefix.word) {
            suggestions.push({ label, insertText: label, range, kind: monaco.languages.CompletionItemKind.Keyword });
          }
        }
      }
      return { suggestions };
    }
  }));
  editor.onDidDispose(() => providers.forEach(provider => provider.dispose()));
}

export function installIdeaEditing(facade) {
  const { None, IndentOutdent } = monaco.languages.IndentAction;
  const docStart = /^\s*\/\*\*(?!\/)(?:(?!\*\/).)*$/;
  const javaConfig = monaco.languages.setLanguageConfiguration('java', {
    onEnterRules: [
      { beforeText: docStart, afterText: /^\s*\*\//, action: { indentAction: IndentOutdent, appendText: ' * ' } },
      { beforeText: docStart, action: { indentAction: None, appendText: ' * ' } },
      { beforeText: /^\s* \*(?: (?!.*\*\/).*)?$/, previousLineText: /^\s*(?:\/\*\*|\*)/,
        action: { indentAction: None, appendText: '* ' } },
      { beforeText: /^\s* \*\/\s*$/, action: { indentAction: None, removeText: 1 } }
    ]
  });
  facade.editor.onDidDispose(() => javaConfig.dispose());
  registerJavaTemplates(facade);
  return registerIdeaKeys(facade.editor);
}
