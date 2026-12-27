package com.jarpatch.service;

import javassist.ClassClassPath;
import javassist.ClassPool;
import javassist.NotFoundException;
import org.objectweb.asm.ClassReader;
import org.objectweb.asm.ConstantDynamic;
import org.objectweb.asm.Handle;
import org.objectweb.asm.Opcodes;
import org.objectweb.asm.Type;
import org.objectweb.asm.tree.ClassNode;
import org.objectweb.asm.tree.FieldInsnNode;
import org.objectweb.asm.tree.InvokeDynamicInsnNode;
import org.objectweb.asm.tree.LdcInsnNode;
import org.objectweb.asm.tree.MethodInsnNode;
import org.objectweb.asm.tree.MultiANewArrayInsnNode;
import org.objectweb.asm.tree.TypeInsnNode;

import java.io.IOException;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.Map;
import java.util.Set;

/**
 * 对工作台候选按 JVM 描述符查找依赖，不加载业务类。整批候选优先于磁盘类路径。
 * @author 黄杰
 */
final class ReferenceCheck {
    private final ClassPool pool = new ClassPool(false);
    private final Map<String, ClassNode> classes = new HashMap<>();
    private String caller;
    private String nest;
    private final Set<String> issues = new LinkedHashSet<>();

    /** 建立当前项目和本机运行库的只读索引。 */
    ReferenceCheck(String cp) throws IOException {
        try {
            pool.appendPathList(cp);
            pool.appendClassPath(new ClassClassPath(Object.class));
        } catch (NotFoundException ex) {
            throw new IOException("无法读取项目类路径", ex);
        }
    }

    /** 批量覆盖定义，避免用待替换的旧签名校验新调用。 */
    void overlay(ClassNode node) {
        classes.put(node.name, node);
    }

    /** 模拟逆向补丁移除新增类后的解析环境。 */
    void remove(String name) {
        classes.put(name, null);
    }

    /** 按需读入成员声明，未找到的依赖也在本次分析内缓存。 */
    private ClassNode resolve(String name) throws IOException {
        if (!classes.containsKey(name)) {
            var url = pool.find(name.replace('/', '.'));
            ClassNode node = null;
            if (url != null) {
                var connection = url.openConnection();
                connection.setUseCaches(false);
                try (var stream = connection.getInputStream()) {
                    node = new ClassNode();
                    new ClassReader(BytecodeCatalog.bytes(stream)).accept(node,
                            ClassReader.SKIP_CODE | ClassReader.SKIP_DEBUG | ClassReader.SKIP_FRAMES);
                }
            }
            classes.put(name, node);
        }
        return classes.get(name);
    }

    /** 保留成员的真实声明者，用于检查继承成员的可见性和 final 字段写入。 */
    private record Declaration(ClassNode owner, int access) {}

    /** 沿继承关系查找签名，构造器不继承，接口静态及私有方法不参与继承查找。 */
    private Declaration find(String owner, String name, String desc, Set<String> seen) throws IOException {
        if (owner == null || !seen.add(owner)) return null;
        ClassNode node = resolve(owner);
        if (node == null) return null;
        boolean method = desc.startsWith("(");
        if (method) {
            for (var m : node.methods) {
                if (!name.equals(m.name)) continue;
                if (desc.equals(m.desc) || ((owner.equals("java/lang/invoke/MethodHandle")
                        || owner.equals("java/lang/invoke/VarHandle"))
                        && (m.access & (Opcodes.ACC_NATIVE | Opcodes.ACC_VARARGS)) == (Opcodes.ACC_NATIVE | Opcodes.ACC_VARARGS))) {
                    return new Declaration(node, m.access);
                }
            }
            if (name.equals("<init>")) return null;
            var parent = find(node.superName, name, desc, seen);
            if (parent != null) return parent;
        } else {
            for (var field : node.fields) {
                if (field.name.equals(name) && field.desc.equals(desc)) return new Declaration(node, field.access);
            }
        }
        for (String iface : node.interfaces) {
            var inherited = find(iface, name, desc, seen);
            if (inherited != null && (!method || (inherited.access & (Opcodes.ACC_STATIC | Opcodes.ACC_PRIVATE)) == 0)) {
                return inherited;
            }
        }
        return method ? null : find(node.superName, name, desc, seen);
    }

    /** 按 JVM 内部名区分默认包与命名包。 */
    private boolean samePackage(String owner) {
        int slash = owner.lastIndexOf('/');
        return slash == caller.lastIndexOf('/') && caller.regionMatches(0, owner, 0, slash + 1);
    }

    /** 核实跨包 protected 访问所需的继承关系，缺少父类时留给依赖诊断。 */
    private boolean subclassOf(String parent) throws IOException {
        var seen = new HashSet<String>();
        for (String name = caller; name != null && seen.add(name); ) {
            if (name.equals(parent)) return true;
            ClassNode node = resolve(name);
            if (node == null) return true;
            name = node.superName;
        }
        return false;
    }

    /** 记录符号引用及写字段所在方法，区分直接调用和方法句柄。 */
    private record Member(String owner, String name, String desc, boolean isStatic, boolean itf, String writer) {
        /** 使用与工作台相同的成员签名格式。 */
        private String signature() {
            return name + (desc.startsWith("(") ? "" : ":") + desc;
        }
    }

    /** 核对符号目标、声明者可见性及指令种类，避免把编译外壳的宽松修饰符带回原类。 */
    private void member(Member ref) throws IOException {
        if (ref.owner.startsWith("[")) return;
        ClassNode owner = resolve(ref.owner);
        String label = ref.owner + "." + ref.signature();
        if (owner == null) {
            issues.add("所属类型缺失，无法解析成员 " + label);
            return;
        }
        boolean method = ref.desc.startsWith("(");
        if ((owner.access & Opcodes.ACC_PUBLIC) == 0 && !samePackage(ref.owner)) issues.add("所属类不可访问 " + label);
        if (method && ref.itf != ((owner.access & Opcodes.ACC_INTERFACE) != 0)) issues.add("类与接口调用方式不符 " + label);
        var found = find(ref.owner, ref.name, ref.desc, new HashSet<>());
        if (found == null) {
            issues.add((method ? "找不到方法 " : "找不到字段 ") + label);
            return;
        }
        int access = found.access;
        String declaring = found.owner.name;
        if (((access & Opcodes.ACC_STATIC) != 0) != ref.isStatic) issues.add("静态属性不符 " + label);
        if ((access & Opcodes.ACC_PRIVATE) != 0 && !declaring.equals(caller)) {
            String host = found.owner.nestHostClass == null ? declaring : found.owner.nestHostClass;
            if (!host.equals(nest)) issues.add("私有成员不可访问 " + label);
        } else if ((access & (Opcodes.ACC_PUBLIC | Opcodes.ACC_PRIVATE)) == 0 && !samePackage(declaring)
                && ((access & Opcodes.ACC_PROTECTED) == 0 || !subclassOf(declaring))) {
            issues.add("跨包成员不可访问 " + label);
        }
        if (ref.writer != null && (access & Opcodes.ACC_FINAL) != 0
                && (!declaring.equals(caller) || !ref.writer.equals(ref.isStatic ? "<clinit>" : "<init>"))) {
            issues.add("不能在此处写入 final 字段 " + label);
        }
    }

    /** 一次收集类的链接信息，影响筛选和实际校验使用同一份类型、成员集合。
     * @author 黄杰
     */
    static final class Links {
        private final Set<String> types = new LinkedHashSet<>();
        private final Set<String> instantiated = new LinkedHashSet<>();
        private final Set<String> virtualMethods = new HashSet<>();
        private final Set<Member> members = new LinkedHashSet<>();

        /** 展开数组元素、参数与返回类型。 */
        private void type(Type value) {
            switch (value.getSort()) {
                case Type.ARRAY -> type(value.getElementType());
                case Type.METHOD -> {
                    for (var arg : value.getArgumentTypes()) type(arg);
                    type(value.getReturnType());
                }
                case Type.OBJECT -> types.add(value.getInternalName());
                default -> { /* 基本类型无需解析。 */ }
            }
        }

        /** 记录成员所属类型和签名中依赖的业务类型。 */
        private void add(Member ref) {
            type(Type.getObjectType(ref.owner));
            type(Type.getType(ref.desc));
            members.add(ref);
        }

        /** 展开引导方法及其常量参数，包括嵌套动态常量。 */
        private void constant(Object value) {
            if (value instanceof Type t) type(t);
            if (value instanceof Handle h) {
                int tag = h.getTag();
                if (tag == Opcodes.H_NEWINVOKESPECIAL) instantiated.add(h.getOwner());
                add(new Member(h.getOwner(), h.getName(), h.getDesc(),
                        tag == Opcodes.H_INVOKESTATIC || tag == Opcodes.H_GETSTATIC || tag == Opcodes.H_PUTSTATIC,
                        h.isInterface(), tag == Opcodes.H_PUTSTATIC || tag == Opcodes.H_PUTFIELD ? "handle" : null));
            }
            if (value instanceof ConstantDynamic d) {
                type(Type.getType(d.getDescriptor()));
                constant(d.getBootstrapMethod());
                for (int i = 0; i < d.getBootstrapMethodArgumentCount(); i++) constant(d.getBootstrapMethodArgument(i));
            }
        }

        /** 读取类层次、声明、异常表和指令，不解析依赖文件。 */
        Links(ClassNode node) {
            if (node.superName != null) types.add(node.superName);
            types.addAll(node.interfaces);
            for (var field : node.fields) type(Type.getType(field.desc));
            for (var method : node.methods) {
                if (!method.name.startsWith("<") && (method.access & (Opcodes.ACC_STATIC | Opcodes.ACC_PRIVATE)) == 0) {
                    virtualMethods.add(method.name + method.desc);
                }
                type(Type.getMethodType(method.desc));
                types.addAll(method.exceptions);
                for (var block : method.tryCatchBlocks) if (block.type != null) types.add(block.type);
                for (var insn : method.instructions) {
                    if (insn instanceof MethodInsnNode m) add(new Member(m.owner, m.name, m.desc,
                            m.getOpcode() == Opcodes.INVOKESTATIC, m.itf, null));
                    if (insn instanceof FieldInsnNode f) add(new Member(f.owner, f.name, f.desc,
                            f.getOpcode() == Opcodes.GETSTATIC || f.getOpcode() == Opcodes.PUTSTATIC, false,
                            f.getOpcode() == Opcodes.PUTSTATIC || f.getOpcode() == Opcodes.PUTFIELD ? method.name : null));
                    if (insn instanceof TypeInsnNode t) {
                        type(Type.getObjectType(t.desc));
                        if (t.getOpcode() == Opcodes.NEW) instantiated.add(t.desc);
                    }
                    if (insn instanceof MultiANewArrayInsnNode a) type(Type.getType(a.desc));
                    if (insn instanceof LdcInsnNode l) constant(l.cst);
                    if (insn instanceof InvokeDynamicInsnNode d) {
                        type(Type.getMethodType(d.desc));
                        constant(d.bsm);
                        for (Object arg : d.bsmArgs) constant(arg);
                    }
                }
            }
        }

        /** 间接子类可能只声明同签名方法，并无指向变更父类的调用指令。 */
        boolean affected(Set<String> changedTypes, Set<String> signatures, Set<String> finalMethods) {
            for (String name : types) if (changedTypes.contains(name)) return true;
            for (Member member : members) if (signatures.contains(member.signature())) return true;
            if (!finalMethods.isEmpty()) {
                for (String signature : virtualMethods) if (finalMethods.contains(signature)) return true;
            }
            return false;
        }
    }

    /** 沿父类链核对同签名实例方法，排除不可继承的私有方法和跨包的包级方法。 */
    private void checkOverrides(String parent, Set<String> virtualMethods) throws IOException {
        if (virtualMethods.isEmpty()) return;
        var seen = new HashSet<String>();
        while (parent != null && seen.add(parent)) {
            var base = resolve(parent);
            if (base == null) return;
            for (var method : base.methods) {
                if ((method.access & (Opcodes.ACC_FINAL | Opcodes.ACC_STATIC | Opcodes.ACC_PRIVATE)) != Opcodes.ACC_FINAL
                        || ((method.access & (Opcodes.ACC_PUBLIC | Opcodes.ACC_PROTECTED)) == 0 && !samePackage(parent))) {
                    continue;
                }
                String signature = method.name + method.desc;
                if (virtualMethods.contains(signature)) issues.add("不能重写 final 方法 " + parent + "." + signature);
            }
            parent = base.superName;
        }
    }

    /** 对比候选前后的链接问题，校验期间不加载业务类。 */
    Set<String> inspect(ClassNode node) throws IOException {
        return inspect(node, new Links(node));
    }

    /** 复用已收集的调用方链接，避免同一调用方重复遍历指令。 */
    Set<String> inspect(ClassNode node, Links links) throws IOException {
        issues.clear();
        caller = node.name;
        nest = node.nestHostClass == null ? caller : node.nestHostClass;
        for (String name : links.types) if (resolve(name) == null) issues.add("缺少类型 " + name);
        // 仅对创建实例的指令和构造器句柄检查，子类的 super() 允许调用抽象父类构造器。
        for (String name : links.instantiated) {
            var type = resolve(name);
            if (type != null && (type.access & (Opcodes.ACC_ABSTRACT | Opcodes.ACC_INTERFACE)) != 0) {
                issues.add("不能实例化抽象类或接口 " + name);
            }
        }
        if (node.superName != null) {
            var parent = resolve(node.superName);
            if (parent != null && (parent.access & (Opcodes.ACC_FINAL | Opcodes.ACC_INTERFACE)) != 0) {
                issues.add("不可继承的父类 " + node.superName);
            }
            checkOverrides(node.superName, links.virtualMethods);
        }
        for (String iface : node.interfaces) {
            var target = resolve(iface);
            if (target != null && (target.access & Opcodes.ACC_INTERFACE) == 0) issues.add("目标不是接口 " + iface);
        }
        for (Member ref : links.members) member(ref);
        return new LinkedHashSet<>(issues);
    }
}
