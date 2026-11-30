package com.jarpatch.service;

import org.springframework.asm.ClassReader;
import org.springframework.asm.ClassVisitor;
import org.springframework.asm.MethodVisitor;
import org.springframework.asm.Opcodes;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.ZipFile;

/**
 * 为原样保留的反编译语句恢复方法引用所需的单一泛型参数。
 * 依赖及方法的证据来自本次编译 classpath 的字节码，处理时不加载目标类。
 *
 * @author 黄杰
 */
final class RawMethodReferenceRecovery {

    private static final String IDENTIFIER = "\\p{javaJavaIdentifierStart}\\p{javaJavaIdentifierPart}*";
    private static final Pattern IMPORT = Pattern.compile("import\\s+((?:" + IDENTIFIER + "\\.)+" + IDENTIFIER + ");");
    private static final Pattern REFERENCE = Pattern.compile("\\b(" + IDENTIFIER + ")\\h*::\\h*(" + IDENTIFIER + ")");
    private static final Pattern CONSTRUCTOR = Pattern.compile("\\bnew\\h+(" + IDENTIFIER + ")\\h*\\(\\h*\\)");
    private static final Pattern CAST = Pattern.compile("\\(\\h*(" + IDENTIFIER + ")\\h*\\)");
    private static final Pattern PREFIX_CASTS = Pattern.compile("(?:" + CAST.pattern() + "\\h*\\(*\\h*)+\\z");
    private static final Pattern UNBOUNDED_PARAMETER = Pattern.compile("\\A<" + IDENTIFIER + ":Ljava/lang/Object;>");

    private final Map<String, String> originalImports;
    private final Map<String, String> editedImports;
    private final String packagePrefix;
    private final List<Path> classpath;
    private final Map<String, Optional<ClassReader>> classes = new HashMap<>();

    /** 绑定重新反编译结果、编辑版本的 import 和本次离线依赖。 */
    RawMethodReferenceRecovery(List<String> original, List<String> edited, String packagePrefix, String classpath) {
        this.originalImports = imports(original);
        this.editedImports = imports(edited);
        this.packagePrefix = packagePrefix;
        this.classpath = List.of(classpath.split(Pattern.quote(File.pathSeparator))).stream().map(Path::of).toList();
    }

    /** 标记存在单构造器和成员方法引用的返回行，详细类型证据在复编前再校验。 */
    static boolean isCandidate(String line) {
        return line.startsWith("return ") && line.endsWith(";") && line.contains("::")
                && line.indexOf('"') < 0 && line.indexOf('\'') < 0 && CONSTRUCTOR.matcher(line).find();
    }

    /** 校验接收类型与原始方法，然后只补充构造表达式及相连泛型强转的类型参数。 */
    String recover(String line) throws IOException {
        Matcher constructor = CONSTRUCTOR.matcher(line);
        if (!constructor.find()) {
            return null;
        }
        int start = constructor.start();
        int typeEnd = constructor.end(1);
        int callEnd = constructor.end();
        String constructorType = constructor.group(1);
        if (constructor.find() || !hasSingleParameter(constructorType)) {
            return null;
        }
        String receiver = resolveReceiver(line, callEnd);
        if (receiver == null) {
            return null;
        }
        String parameter = "<" + receiver + ">";
        String prefix = recoverPrefixCasts(line.substring(0, start), parameter);
        return prefix + line.substring(start, typeEnd) + parameter + line.substring(typeEnd);
    }

    /** 整条方法链中的引用必须同属一个由字节码证实的实例接收类型。 */
    private String resolveReceiver(String line, int constructorEnd) throws IOException {
        Matcher reference = REFERENCE.matcher(line);
        String receiver = null;
        int matched = 0;
        int offset = 0;
        while (reference.find()) {
            String type = reference.group(1);
            if (reference.start() < constructorEnd || receiver != null && !receiver.equals(type)
                    || !hasInstanceMethod(type, reference.group(2))) {
                return null;
            }
            receiver = type;
            matched++;
        }
        while ((offset = line.indexOf("::", offset)) >= 0) {
            matched--;
            offset += 2;
        }
        return matched == 0 ? receiver : null;
    }

    /** 只修复紧邻该构造调用的泛型类型强转，其余表达式原样保留。 */
    private String recoverPrefixCasts(String prefix, String parameter) throws IOException {
        Matcher sequence = PREFIX_CASTS.matcher(prefix);
        if (!sequence.find()) {
            return prefix;
        }
        String casts = sequence.group();
        Matcher cast = CAST.matcher(casts);
        StringBuilder changed = new StringBuilder(prefix.substring(0, sequence.start()));
        int copied = 0;
        while (cast.find()) {
            changed.append(casts, copied, cast.end(1));
            if (hasSingleParameter(cast.group(1))) {
                changed.append(parameter);
            }
            copied = cast.end(1);
        }
        return changed.append(casts, copied, casts.length()).toString();
    }

    /** 从类签名确认原始类型恰好接受一个无上界类型参数。 */
    private boolean hasSingleParameter(String type) throws IOException {
        ClassReader reader = resolve(type);
        if (reader == null) {
            return false;
        }
        TypeEvidence evidence = new TypeEvidence("");
        reader.accept(evidence, ClassReader.SKIP_CODE | ClassReader.SKIP_DEBUG | ClassReader.SKIP_FRAMES);
        return evidence.singleUnboundedParameter;
    }

    /** 检查接收类及其父类有同名实例方法并排除同名静态重载。 */
    private boolean hasInstanceMethod(String type, String method) throws IOException {
        ClassReader reader = resolve(type);
        while (reader != null) {
            TypeEvidence evidence = new TypeEvidence(method);
            reader.accept(evidence, ClassReader.SKIP_CODE | ClassReader.SKIP_DEBUG | ClassReader.SKIP_FRAMES);
            if (evidence.staticMethod || evidence.instanceMethod) {
                return evidence.instanceMethod && !evidence.staticMethod;
            }
            reader = reader.getSuperName() == null ? null : lookup(reader.getSuperName());
        }
        return false;
    }

    /** import 被用户改写时保留当前编辑，避免在另一个类型上套用反编译修复。 */
    private ClassReader resolve(String simpleName) throws IOException {
        String entry = originalImports.getOrDefault(simpleName, packagePrefix + simpleName);
        if (!entry.equals(editedImports.getOrDefault(simpleName, packagePrefix + simpleName))) {
            return null;
        }
        return lookup(entry);
    }

    /** 按已验证的编译路径顺序读取 class 元数据。 */
    private ClassReader lookup(String name) throws IOException {
        Optional<ClassReader> cached = classes.get(name);
        if (cached != null) {
            return cached.orElse(null);
        }
        String entry = name + PatchDirectoryPlanner.CLASS_SUFFIX;
        for (Path path : classpath) {
            if (Files.isDirectory(path)) {
                Path file = path.resolve(entry);
                if (Files.isRegularFile(file)) {
                    return remember(name, PatchDirectoryPlanner.readBounded(file));
                }
            } else if (Files.isRegularFile(path) && path.getFileName().toString().endsWith(".jar")) {
                try (ZipFile zip = new ZipFile(path.toFile())) {
                    var file = zip.getEntry(entry);
                    if (file != null) {
                        return remember(name, PatchDirectoryPlanner.readBounded(zip.getInputStream(file)));
                    }
                }
            }
        }
        classes.put(name, Optional.empty());
        return null;
    }

    /** 记录有效 class 名称并复用后续对同一依赖类型的查询。 */
    private ClassReader remember(String expected, byte[] bytes) {
        ClassReader reader = new ClassReader(bytes);
        if (!expected.equals(reader.getClassName())) {
            return null;
        }
        classes.put(expected, Optional.of(reader));
        return reader;
    }

    /** CFR 生成的显式 import 提供简单类名的完整归属。 */
    private Map<String, String> imports(List<String> lines) {
        Map<String, String> values = new HashMap<>();
        for (String line : lines) {
            Matcher matcher = IMPORT.matcher(line.strip());
            if (matcher.matches()) {
                String type = matcher.group(1).replace('.', '/');
                values.put(type.substring(type.lastIndexOf('/') + 1), type);
            }
        }
        return values;
    }

    /** 收集形式类型参数数量和指定名称方法的访问属性。 */
    private static final class TypeEvidence extends ClassVisitor {
        private final String method;
        private boolean singleUnboundedParameter;
        private boolean staticMethod;
        private boolean instanceMethod;

        /** 指定本次需要核验的方法名，空名称仅收集类签名。 */
        private TypeEvidence(String method) {
            super(Opcodes.ASM9);
            this.method = method;
        }

        /** 从类签名的形式类型参数区间确认单个无上界参数。 */
        @Override
        public void visit(int version, int access, String name, String signature, String superName, String[] interfaces) {
            singleUnboundedParameter = signature != null && UNBOUNDED_PARAMETER.matcher(signature).lookingAt();
        }

        /** 采集同名方法是否包含静态重载。 */
        @Override
        public MethodVisitor visitMethod(int access, String name, String descriptor, String signature, String[] exceptions) {
            if (method.equals(name)) {
                staticMethod |= (access & Opcodes.ACC_STATIC) != 0;
                instanceMethod |= (access & Opcodes.ACC_STATIC) == 0;
            }
            return null;
        }
    }
}
