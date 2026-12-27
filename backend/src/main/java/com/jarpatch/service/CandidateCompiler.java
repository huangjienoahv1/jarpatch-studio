package com.jarpatch.service;

import javassist.ClassClassPath;
import javassist.ClassPool;
import javassist.CannotCompileException;
import javassist.NotFoundException;
import javassist.CtClass;
import javassist.Modifier;
import org.jetbrains.java.decompiler.main.decompiler.BaseDecompiler;
import org.jetbrains.java.decompiler.main.decompiler.DirectoryResultSaver;
import org.jetbrains.java.decompiler.main.extern.IFernflowerLogger;
import org.objectweb.asm.ClassReader;
import org.objectweb.asm.ClassWriter;
import org.objectweb.asm.Opcodes;
import org.objectweb.asm.Type;
import org.objectweb.asm.tree.ClassNode;
import org.objectweb.asm.tree.FieldInsnNode;
import org.objectweb.asm.tree.MethodInsnNode;
import org.objectweb.asm.tree.MethodNode;
import org.objectweb.asm.tree.TypeInsnNode;
import org.springframework.stereotype.Component;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import java.util.regex.Pattern;

/**
 * 工作台的隔离反编译、方法体替换和辅助编译。所有输出均为临时候选，禁止直接写回工作区。
 * @author 黄杰
 */
@Component
record CandidateCompiler(CfrBatchDecompiler cfr, CompileProcessRunner runner, JdkService jdk) {
    private static final long TIMEOUT = TimeUnit.SECONDS.toNanos(90);

    /** 从临时 class 生成源码，限定读取唯一的 Java 结果。 */
    String decompile(Path temp, String name, byte[] data, String cp, boolean vine) throws IOException {
        Path input = Files.write(temp.resolve(name.substring(name.lastIndexOf('/') + 1) + ".class"), data);
        Path out = Files.createDirectory(temp.resolve("source"));
        if (vine) {
            var engine = new BaseDecompiler(new DirectoryResultSaver(out.toFile()),
                    Map.of("thread-count", "1"), IFernflowerLogger.NO_OP);
            engine.addSource(input.toFile());
            engine.decompileContext();
        } else {
            cfr.decompile(List.of(input), out, cp, () -> Thread.currentThread().isInterrupted());
        }
        try (var files = Files.walk(out)) {
            var results = files.filter(f -> f.toString().endsWith(".java")).toList();
            if (results.size() != 1) throw new IOException("未得到唯一源码，请切换反编译器");
            return Files.readString(results.get(0));
        }
    }

    /** 按 JVM 描述符选取普通方法，保持原类版本及成员结构。 */
    byte[] method(byte[] data, String cp, String signature, String body) throws IOException {
        if (!body.strip().startsWith("{") || !body.strip().endsWith("}")) {
            throw new IllegalArgumentException("请输入带大括号的完整方法体");
        }
        try {
            ClassPool pool = new ClassPool(false);
            pool.appendPathList(cp);
            pool.appendClassPath(new ClassClassPath(Object.class));
            CtClass type = pool.makeClass(new ByteArrayInputStream(data));
            for (var method : type.getDeclaredMethods()) {
                if (!(method.getName() + method.getSignature()).equals(signature)) continue;
                int flags = method.getModifiers();
                if (Modifier.isAbstract(flags) || Modifier.isNative(flags) || (flags & Opcodes.ACC_SYNTHETIC) != 0) {
                    throw new IllegalArgumentException("仅支持有实现的普通方法");
                }
                method.setBody(body);
                byte[] candidate = type.toBytecode();
                if (!BytecodeCatalog.members(BytecodeCatalog.parse(data)).equals(
                        BytecodeCatalog.members(BytecodeCatalog.parse(candidate)))) {
                    throw new IllegalArgumentException("方法替换产生额外成员，已停止");
                }
                return candidate;
            }
            throw new IllegalArgumentException("不存在指定方法，请核对描述符");
        } catch (CannotCompileException | NotFoundException e) {
            throw new IllegalArgumentException("方法编译失败：" + e.getMessage(), e);
        }
    }

    /** 按原字段、方法签名、私有访问和可变参数生成编译外壳，用 javac 编译后只移植目标指令。 */
    byte[] javaBody(Path temp, ClassNode node, String cp, String signature, String body) throws IOException, InterruptedException {
        MethodNode selected = ordinary(node, signature);
        if (!body.strip().startsWith("{") || !body.strip().endsWith("}")) throw new IllegalArgumentException("需要完整方法体");
        if ((node.access & Opcodes.ACC_INTERFACE) != 0) throw new IllegalArgumentException("接口请使用整类编译");
        int slash = node.name.lastIndexOf('/');
        StringBuilder src = new StringBuilder();
        if (slash >= 0) src.append("package ").append(node.name.substring(0, slash).replace('/', '.')).append(";\n");
        src.append("class ").append(node.name.substring(slash + 1)).append(" {\n");
        for (var field : node.fields) {
            if (Modifier.isStatic(field.access)) src.append("static ");
            src.append(Type.getType(field.desc).getClassName()).append(' ').append(field.name).append(";\n");
        }
        for (var m : node.methods) {
            if (m.name.startsWith("<") || (m.access & (Opcodes.ACC_BRIDGE | Opcodes.ACC_SYNTHETIC)) != 0) continue;
            src.append(Modifier.isPrivate(m.access) ? "private " : "public ");
            if (Modifier.isStatic(m.access)) src.append("static ");
            if (m != selected) src.append("native ");
            src.append(Type.getReturnType(m.desc).getClassName()).append(' ').append(m.name).append('(');
            Type[] args = Type.getArgumentTypes(m.desc);
            for (int i = 0; i < args.length; i++) {
                if (i > 0) src.append(',');
                String type = args[i].getClassName();
                if (i == args.length - 1 && (m.access & Opcodes.ACC_VARARGS) != 0 && type.endsWith("[]")) {
                    type = type.substring(0, type.length() - 2) + "...";
                }
                src.append(type).append(" $").append(i + 1);
            }
            src.append(')');
            if (!m.exceptions.isEmpty()) src.append(" throws ").append(String.join(",", m.exceptions).replace('/', '.'));
            src.append(m == selected ? body : ";").append('\n');
        }
        byte[] output = compile(temp, node, cp, src.append('}').toString(), false, new ArrayList<>());
        ClassNode compiled = complete(output);
        if (compiled.methods.stream().anyMatch(m -> (m.access & Opcodes.ACC_SYNTHETIC) != 0)
                || compiled.fields.size() != node.fields.size()) {
            throw new IllegalArgumentException("方法产生额外成员，请使用整类编译");
        }
        return transplant(node, compiled, signature);
    }

    /** 解析时保留栈映射帧，其他方法不重新计算。 */
    static ClassNode complete(byte[] bytes) {
        var node = new ClassNode();
        new ClassReader(bytes).accept(node, 0);
        return node;
    }

    /** 解析精确重载并排除无独立方法体的成员。 */
    private MethodNode ordinary(ClassNode node, String signature) {
        return node.methods.stream().filter(m -> (m.name + m.desc).equals(signature) && !m.name.startsWith("<")
                && (m.access & (Opcodes.ACC_NATIVE | Opcodes.ACC_ABSTRACT | Opcodes.ACC_SYNTHETIC)) == 0)
                .findFirst().orElseThrow(() -> new IllegalArgumentException("请选择存在的普通方法"));
    }

    /** 只替换 Code 属性及关联的调试信息，保留当前声明与注解。 */
    byte[] transplant(ClassNode node, ClassNode donor, String signature) {
        MethodNode target = ordinary(node, signature);
        MethodNode source = ordinary(donor, signature);
        if (!node.name.equals(donor.name) || node.version != donor.version
                || Modifier.isStatic(target.access) != Modifier.isStatic(source.access)) {
            throw new IllegalArgumentException("方法上下文不兼容");
        }
        target.instructions = source.instructions;
        target.tryCatchBlocks = source.tryCatchBlocks;
        target.maxLocals = source.maxLocals;
        target.maxStack = source.maxStack;
        target.localVariables = source.localVariables;
        target.visibleLocalVariableAnnotations = source.visibleLocalVariableAnnotations;
        target.invisibleLocalVariableAnnotations = source.invisibleLocalVariableAnnotations;
        ClassWriter writer = new ClassWriter(0);
        node.accept(writer);
        return writer.toByteArray();
    }

    /** 两个引擎分别在独立目录编译，失败保留诊断，避免一个引擎失败阻断另一侧。 */
    String grade(Path parent, ClassNode node, byte[] data, String cp, boolean vine) throws InterruptedException {
        String engine = vine ? "Vineflower" : "CFR";
        try {
            Path temp = Files.createDirectory(parent.resolve(engine));
            String source = decompile(temp, node.name, data, cp, vine);
            compile(temp, node, cp, source, false, new ArrayList<>());
            return engine + " · 通过，0 个错误";
        } catch (CompileProcessRunner.CompilationFailedException ex) {
            long count = ex.getMessage().lines().filter(line -> line.matches(".*:\\d+:\\s*(错误|error)[:：].*")).count();
            return engine + " · " + (count > 0 ? count + " 个错误" : "编译失败") + "\n" + ex.getMessage();
        } catch (IOException | RuntimeException ex) {
            return engine + " · 无法完成试编译 " + ex.getMessage();
        }
    }

    /** 先试编译真实依赖，只有明确选择辅助模式才在失败后追加临时占位类重试一次。 */
    byte[] compile(Path temp, ClassNode node, String cp, String source, boolean assist, List<String> evidence)
            throws IOException, InterruptedException {
        Path input = Files.writeString(temp.resolve(node.name.substring(node.name.lastIndexOf('/') + 1) + ".java"), source);
        int release = (node.version & 0xffff) - 44;
        Path output = Files.createDirectory(temp.resolve("output"));
        try {
            run(input, output, cp, release);
        } catch (CompileProcessRunner.CompilationFailedException ex) {
            if (!assist) throw ex;
            Path stubs = Files.createDirectory(temp.resolve("stubs"));
            generate(node, cp, stubs, evidence);
            if (evidence.isEmpty()) throw ex;
            output = Files.createDirectory(temp.resolve("retry"));
            try {
                run(input, output, cp + File.pathSeparator + stubs, release);
            } catch (CompileProcessRunner.CompilationFailedException failed) {
                throw new IllegalArgumentException(ex.getMessage() + "\n辅助编译失败 " + evidence + "\n" + failed.getMessage(), failed);
            }
        }
        try (var files = Files.walk(output)) {
            if (files.filter(f -> f.toString().endsWith(".class")).count() != 1) {
                throw new IllegalArgumentException("产生多个 class，请使用原有整类编译流程");
            }
        }
        return PatchDirectoryPlanner.readBounded(output.resolve(node.name + ".class"));
    }

    /** 复用外部 javac 与参数文件，超时终止进程。 */
    private void run(Path input, Path output, String cp, int release) throws IOException, InterruptedException {
        var command = runner.prepareCommand(jdk.findCompiler().getJavacPath(), output, release, cp, List.of(input));
        long start = System.nanoTime();
        try {
            runner.run(command, output, () -> System.nanoTime() - start > TIMEOUT);
        } catch (IllegalStateException ex) {
            if (System.nanoTime() - start > TIMEOUT) throw new IOException("javac 编译超时", ex);
            throw ex;
        }
    }

    /** 仅扫描引用，不生成占位文件，用于用户编译前核对缺失依赖。 */
    List<String> missing(ClassNode node, String cp) throws IOException {
        var evidence = new ArrayList<String>();
        generate(node, cp, null, evidence);
        return evidence;
    }

    /** 仅从原始成员描述符、方法调用与字段访问恢复缺失类型，真实依赖优先。 */
    private void generate(ClassNode node, String cp, Path dir, List<String> evidence) throws IOException {
        ClassPool pool = new ClassPool(false);
        try {
            for (String path : cp.split(Pattern.quote(File.pathSeparator))) pool.appendClassPath(path);
            pool.appendClassPath(new ClassClassPath(Object.class));
        } catch (NotFoundException ex) {
            throw new IOException("无法读取依赖路径", ex);
        }
        Map<String, Map<String, Integer>> types = new LinkedHashMap<>();
        Map<String, Boolean> interfaces = new HashMap<>();
        if (node.superName != null) collect(types, Type.getObjectType(node.superName));
        for (String itf : node.interfaces) {
            interfaces.put(itf, true);
            collect(types, Type.getObjectType(itf));
        }
        for (var field : node.fields) collect(types, Type.getType(field.desc));
        for (var method : node.methods) {
            collect(types, Type.getMethodType(method.desc));
            for (var insn : method.instructions) {
                if (insn instanceof TypeInsnNode t) collect(types, Type.getObjectType(t.desc));
                if (insn instanceof MethodInsnNode m) {
                    interfaces.put(m.owner, m.itf);
                    types.computeIfAbsent(m.owner, k -> new LinkedHashMap<>()).put(m.name + m.desc, m.getOpcode());
                    collect(types, Type.getMethodType(m.desc));
                } else if (insn instanceof FieldInsnNode f) {
                    types.computeIfAbsent(f.owner, k -> new LinkedHashMap<>()).put(f.name + ":" + f.desc, f.getOpcode());
                    collect(types, Type.getType(f.desc));
                }
            }
        }
        for (var entry : types.entrySet()) {
            String name = entry.getKey();
            if (name.equals(node.name) || name.startsWith("java/") || name.startsWith("jdk/")
                    || !name.matches("[\\p{L}\\p{N}_$]+(?:/[\\p{L}\\p{N}_$]+)*")
                    || pool.find(name.replace('/', '.')) != null) continue;
            evidence.add(name + " " + entry.getValue().keySet());
            if (dir == null) continue;
            boolean itf = interfaces.getOrDefault(name, false);
            ClassWriter writer = new ClassWriter(0);
            writer.visit(node.version, Opcodes.ACC_PUBLIC | (itf ? Opcodes.ACC_INTERFACE | Opcodes.ACC_ABSTRACT : 0),
                    name, null, "java/lang/Object", null);
            for (var member : entry.getValue().entrySet()) {
                String id = member.getKey();
                int op = member.getValue();
                int sep = id.indexOf(':');
                boolean stat = op == Opcodes.GETSTATIC || op == Opcodes.PUTSTATIC || op == Opcodes.INVOKESTATIC;
                int flags = Opcodes.ACC_PUBLIC | (stat ? Opcodes.ACC_STATIC : 0);
                if (sep > 0) {
                    writer.visitField(flags | (itf ? Opcodes.ACC_FINAL | Opcodes.ACC_STATIC : 0),
                            id.substring(0, sep), id.substring(sep + 1), null, null).visitEnd();
                } else {
                    int pos = id.indexOf('(');
                    boolean abstractMethod = itf && !stat;
                    var mv = writer.visitMethod(flags | (abstractMethod ? Opcodes.ACC_ABSTRACT : 0),
                            id.substring(0, pos), id.substring(pos), null, null);
                    if (!abstractMethod) {
                        mv.visitCode();
                        mv.visitInsn(Opcodes.ACONST_NULL);
                        mv.visitInsn(Opcodes.ATHROW);
                        mv.visitMaxs(1, Type.getArgumentsAndReturnSizes(id.substring(pos)) >> 2);
                    }
                    mv.visitEnd();
                }
            }
            writer.visitEnd();
            Path path = dir.resolve(name + ".class");
            Files.createDirectories(path.getParent());
            Files.write(path, writer.toByteArray());
        }
    }

    /** 展开方法参数、返回值与数组中的对象类型。 */
    private void collect(Map<String, Map<String, Integer>> types, Type type) {
        switch (type.getSort()) {
            case Type.ARRAY -> collect(types, type.getElementType());
            case Type.METHOD -> {
                collect(types, type.getReturnType());
                for (Type arg : type.getArgumentTypes()) collect(types, arg);
            }
            case Type.OBJECT -> types.computeIfAbsent(type.getInternalName(), key -> new LinkedHashMap<>());
            default -> { /* 基本类型无需外部依赖。 */ }
        }
    }
}
