package com.jarpatch.service;

import org.objectweb.asm.ClassReader;
import org.objectweb.asm.Handle;
import org.objectweb.asm.Opcodes;
import org.objectweb.asm.tree.ClassNode;
import org.objectweb.asm.tree.FieldInsnNode;
import org.objectweb.asm.tree.IntInsnNode;
import org.objectweb.asm.tree.InvokeDynamicInsnNode;
import org.objectweb.asm.tree.LdcInsnNode;
import org.objectweb.asm.tree.LineNumberNode;
import org.objectweb.asm.tree.MethodInsnNode;
import org.objectweb.asm.util.TraceClassVisitor;

import java.io.IOException;
import java.io.InputStream;
import java.io.PrintWriter;
import java.io.StringWriter;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.zip.ZipEntry;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Predicate;
import java.util.zip.ZipFile;
import java.util.zip.ZipInputStream;

/**
 * 按归档和内部类名查询工作区字节码，不加载应用类。分析结果只包含静态证据。
 * @author 黄杰
 */
final class BytecodeCatalog {
    static final int MAX_CLASS = 8 * 1024 * 1024;
    static final String MAIN = PatchDirectoryTargets.MAIN_ALIAS;
    private static final int RESULT_LIMIT = 500;
    private static final int API_FLAGS = Opcodes.ACC_STATIC | Opcodes.ACC_PUBLIC | Opcodes.ACC_PROTECTED
            | Opcodes.ACC_PRIVATE | Opcodes.ACC_FINAL | Opcodes.ACC_ABSTRACT | Opcodes.ACC_INTERFACE;
    private final Path root;
    private final Path classes;
    private final Path original;

    /** 使用解包目录、业务类目录与导入时留存的归档建立只读视图。 */
    BytecodeCatalog(Path root, Path classes, Path original) {
        this.root = root;
        this.classes = classes;
        this.original = original;
    }

    /** 唯一定位一个基础版本的业务类。 */
    record Key(String archive, String name) {
        Key {
            if (name == null || !name.matches("(?:[\\p{javaJavaIdentifierPart}]+/)*(?:[\\p{javaJavaIdentifierPart}]+|package-info)")
                    || archive == null || (!MAIN.equals(archive) && (!archive.toLowerCase(Locale.ROOT).endsWith(".jar")
                    || archive.contains("..") || archive.matches(".*[\\\\:\\r\n].*") || archive.startsWith("/")))) {
                throw new IllegalArgumentException("归档或类名无效");
            }
        }
    }

    /** 限制单条解压大小，避免超大 class 占用堆。 */
    static byte[] bytes(InputStream in) throws IOException {
        byte[] result = in.readNBytes(MAX_CLASS + 1);
        if (result.length > MAX_CLASS) throw new IOException("class 超过 8 MB");
        return result;
    }

    /** 区分确实不存在的条目与读取错误，新增类仍需通过目录规划器校验。 */
    byte[] optional(Key key, boolean baseline) throws IOException {
        String entry = key.name + ".class";
        if (baseline) {
            try (ZipFile zip = new ZipFile(original.toFile())) {
                if (MAIN.equals(key.archive)) {
                    String path = PatchDirectoryPlanner.entryPath(root, classes.resolve(entry));
                    if (zip.getEntry(path) == null) return null;
                } else {
                    ZipEntry jar = zip.getEntry(key.archive);
                    if (jar == null) throw new IOException("基线没有该子包 " + key.archive);
                    try (var nested = new ZipInputStream(zip.getInputStream(jar))) {
                        for (var e = nested.getNextEntry(); e != null; e = nested.getNextEntry()) {
                            if (entry.equals(e.getName())) return bytes(nested);
                        }
                        return null;
                    }
                }
            }
        } else if (MAIN.equals(key.archive)) {
            if (Files.notExists(classes.resolve(entry))) return null;
        } else {
            Path jar = root.resolve(key.archive).toRealPath();
            if (!jar.startsWith(root.toRealPath())) throw new IOException("工作区路径越界");
            try (ZipFile zip = new ZipFile(jar.toFile())) {
                if (zip.getEntry(entry) == null) return null;
            }
        }
        return read(key, baseline);
    }

    /** 读取指定归档当前内容，原始基线只从导入备份读取。 */
    byte[] read(Key key, boolean baseline) throws IOException {
        String entry = key.name + ".class";
        boolean main = MAIN.equals(key.archive);
        Path path = main ? classes.resolve(entry) : root.resolve(key.archive);
        if (!path.toRealPath().startsWith(root.toRealPath())) throw new IOException("路径越界");
        if (!baseline && main) return PatchDirectoryPlanner.readBounded(path);
        try (ZipFile zip = new ZipFile((baseline ? original : path).toFile())) {
            String target = !baseline ? entry : main ? root.relativize(path).toString().replace('\\', '/') : key.archive;
            var item = zip.getEntry(target);
            if (item == null) throw new IOException("归档中不存在 " + target);
            try (var in = zip.getInputStream(item)) {
                if (main || !baseline) return bytes(in);
                try (var nested = new ZipInputStream(in)) {
                    for (var e = nested.getNextEntry(); e != null; e = nested.getNextEntry()) {
                        if (e.getName().equals(entry)) return bytes(nested);
                    }
                }
            }
        }
        throw new IOException("导入基线缺少 " + entry);
    }

    /** 解析成员和指令供检索与兼容性分析复用。 */
    static ClassNode parse(byte[] data) {
        ClassNode node = new ClassNode();
        new ClassReader(data).accept(node, ClassReader.SKIP_FRAMES);
        return node;
    }

    /** 输出可逐行比较的 ASM 文本。 */
    static String trace(byte[] data) {
        StringWriter text = new StringWriter();
        new ClassReader(data).accept(new TraceClassVisitor(new PrintWriter(text)), 0);
        return text.toString();
    }

    /** 保留重载描述符、继承和访问标志。 */
    static Map<String, Integer> members(ClassNode node) {
        Map<String, Integer> result = new LinkedHashMap<>();
        result.put("class " + node.name + " extends " + node.superName + " implements " + node.interfaces, node.access);
        node.fields.forEach(f -> result.put(f.name + ":" + f.desc, f.access));
        node.methods.forEach(m -> result.put(m.name + m.desc, m.access));
        result.replaceAll((k, v) -> v & API_FLAGS);
        return result;
    }

    /** 提取调用、字段读写、常量和动态调用的目标句柄。 */
    static List<String> references(ClassNode node) {
        List<String> rows = new ArrayList<>();
        for (var method : node.methods) {
            String from = method.name + method.desc + " → ";
            for (var insn : method.instructions) {
                if (insn instanceof MethodInsnNode m) rows.add(from + m.owner + "." + m.name + m.desc);
                if (insn instanceof FieldInsnNode f) {
                    boolean write = f.getOpcode() == Opcodes.PUTFIELD || f.getOpcode() == Opcodes.PUTSTATIC;
                    rows.add(from + (write ? "写 " : "读 ") + f.owner + "." + f.name + ":" + f.desc);
                }
                int opcode = insn.getOpcode();
                if (opcode >= Opcodes.ICONST_M1 && opcode <= Opcodes.ICONST_5) {
                    rows.add(from + "常量 " + (opcode - Opcodes.ICONST_0));
                }
                if (insn instanceof IntInsnNode n && (opcode == Opcodes.BIPUSH || opcode == Opcodes.SIPUSH)) {
                    rows.add(from + "常量 " + n.operand);
                }
                if (insn instanceof LdcInsnNode l) rows.add(from + "常量 " + l.cst);
                if (insn instanceof InvokeDynamicInsnNode d) {
                    for (Object arg : d.bsmArgs) {
                        if (arg instanceof Handle h) rows.add(from + h.getOwner() + "." + h.getName() + h.getDesc());
                    }
                }
            }
        }
        return rows;
    }

    /** 逐个扫描主目录与嵌套包，类名搜索不读取指令。 */
    List<String> search(String query, boolean deep) throws IOException {
        String term = query.replace('.', '/').toLowerCase(Locale.ROOT);
        return scan(deep, row -> row.replace('.', '/').toLowerCase(Locale.ROOT).contains(term));
    }

    /** 去掉字段读写方向，匹配精确的成员签名。 */
    private boolean affected(String row, Set<String> changed) {
        int arrow = row.indexOf(" → ");
        if (arrow < 0) return false;
        String target = row.substring(arrow + 3);
        if (target.startsWith("读 ") || target.startsWith("写 ")) target = target.substring(2);
        return changed.contains(target);
    }

    /** 仅列出指向已改变成员的调用或字段访问，精确区分大小写及重载签名。 */
    List<String> impact(Set<String> changed) throws IOException {
        if (changed.isEmpty()) return List.of();
        return scan(true, row -> affected(row, changed));
    }

    /** 在选中方法上下游按签名展开，重复调用按指令次序分别定位，首层下游限定所选归档。 */
    List<Call> calls(Key key, String method, boolean upstream) throws IOException {
        String start = key.name + "." + method;
        var visited = new HashSet<String>();
        Set<String> frontier = Set.of(start);
        var rows = new ArrayList<Call>();
        for (int depth = 1; depth <= MAX_DEPTH && !frontier.isEmpty(); depth++) {
            visited.addAll(frontier);
            var next = new LinkedHashSet<String>();
            Set<String> level = frontier;
            int current = depth;
            walk(true, (archive, name, data) -> {
                if (!upstream && current == 1 && (!key.archive.equals(archive) || !key.name.equals(name))) return true;
                for (var m : parse(data).methods) {
                    String from = name + "." + m.name + m.desc;
                    if (!upstream && !level.contains(from)) continue;
                    int line = 0;
                    var occurrences = new LinkedHashMap<String, Integer>();
                    for (var insn : m.instructions) {
                        if (insn instanceof LineNumberNode location) line = location.line;
                        if (insn instanceof MethodInsnNode call) {
                            String to = call.owner + "." + call.name + call.desc;
                            if (!upstream || level.contains(to)) {
                                rows.add(new Call(current, from, to, new Key(archive, name), line,
                                        occurrences.merge(to, 1, Integer::sum), false));
                            }
                        } else if (insn instanceof InvokeDynamicInsnNode dynamic) {
                            for (Object arg : dynamic.bsmArgs) {
                                if (!(arg instanceof Handle h) || !h.getDesc().startsWith("(")) continue;
                                String to = h.getOwner() + "." + h.getName() + h.getDesc();
                                if (!upstream || level.contains(to)) {
                                    rows.add(new Call(current, from, to, new Key(archive, name), line,
                                            occurrences.merge(to, 1, Integer::sum), true));
                                    if (rows.size() >= RESULT_LIMIT) return false;
                                }
                            }
                        }
                        if (rows.size() >= RESULT_LIMIT) return false;
                    }
                }
                return true;
            });
            if (rows.size() >= RESULT_LIMIT) break;
            for (var row : rows) {
                if (row.depth != current) continue;
                String target = upstream ? row.from : row.to;
                if (!visited.contains(target)) next.add(target);
            }
            frontier = next;
        }
        return rows;
    }

    private static final int MAX_DEPTH = 3;
    /** 调用点包含原始行号、同一方法内同目标的出现次序，以及是否来自动态调用句柄。 */
    record Call(int depth, String from, String to, Key caller, int line, int occurrence, boolean dynamic) {}

    /** 供工作台和写回检查按归档访问单个 class。
     * @author 黄杰
     */
    interface ClassVisitor {
        /** 返回 false 时结束扫描，按名称检索时 data 为空。 */
        boolean visit(String archive, String name, byte[] data) throws IOException;
    }

    /** 检索列表允许截断，补丁影响检查直接使用 walk 完整遍历。 */
    private List<String> scan(boolean deep, Predicate<String> matches) throws IOException {
        List<String> rows = new ArrayList<>();
        walk(deep, (archive, name, data) -> {
            String prefix = archive + "!" + name;
            if (data == null) {
                if (matches.test(name)) rows.add(prefix);
            } else {
                ClassNode node = parse(data);
                List<String> details = references(node);
                details.addAll(members(node).keySet());
                for (String row : details) {
                    if (matches.test(row)) rows.add(prefix + "  " + row);
                    if (rows.size() >= RESULT_LIMIT) break;
                }
            }
            return rows.size() < RESULT_LIMIT;
        });
        if (rows.size() >= RESULT_LIMIT) rows.add("结果达到 500 条，请缩小搜索范围");
        return rows;
    }

    /** 按归档及内部名遍历，避免从显示文本反向解析路径和签名。 */
    void walk(boolean deep, ClassVisitor visitor) throws IOException {
        Path realRoot = root.toRealPath();
        try (var paths = Files.walk(root)) {
            var files = paths.filter(Files::isRegularFile).iterator();
            while (files.hasNext()) {
                Path file = files.next();
                if (!file.toRealPath().startsWith(realRoot)) throw new IOException("工作区路径越界");
                if (file.toString().toLowerCase(Locale.ROOT).endsWith(".jar")) {
                    String archive = root.relativize(file).toString().replace('\\', '/');
                    try (var zip = new ZipFile(file.toFile())) {
                        var entries = zip.entries();
                        while (entries.hasMoreElements()) {
                            var e = entries.nextElement();
                            if (!eligible(e.getName())) continue;
                            try (var in = zip.getInputStream(e)) {
                                if (!visitor.visit(archive, e.getName().substring(0, e.getName().length() - 6),
                                        deep ? bytes(in) : null)) return;
                            }
                        }
                    }
                } else if (file.startsWith(classes)) {
                    String name = classes.relativize(file).toString().replace('\\', '/');
                    if (eligible(name) && !visitor.visit(MAIN, name.substring(0, name.length() - 6),
                            deep ? PatchDirectoryPlanner.readBounded(file) : null)) return;
                }
            }
        }
    }

    /** 多版本覆盖条目不与基础类混合。 */
    private boolean eligible(String name) {
        return name.endsWith(".class") && !name.startsWith("META-INF/") && !name.endsWith("-info.class");
    }
}
