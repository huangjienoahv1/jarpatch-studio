package com.jarpatch.service;

import org.objectweb.asm.ClassReader;
import org.objectweb.asm.Opcodes;
import org.objectweb.asm.tree.ClassNode;

import java.io.IOException;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * 在目录补丁和工作台共用的写回流程中对比新旧链接。先收集声明，再按整批最终状态检查引用。
 * @author 黄杰
 */
final class PatchLinkValidator {
    private final ReferenceCheck prior;
    private final ReferenceCheck next;
    private final Set<String> touched = new HashSet<>();
    private final Set<String> changedTypes = new HashSet<>();
    private final Set<String> signatures = new HashSet<>();
    private final Set<String> finalMethods = new HashSet<>();
    private final List<Candidate> candidates = new ArrayList<>();

    /** 候选只保留声明及去重的符号引用，避免目录补丁在内存中保留所有方法指令。 */
    private record Candidate(ClassNode declaration, ReferenceCheck.Links links, Set<String> existing) {}

    /** 两个独立解析环境共享相同的项目类路径及已确认的外部编译依赖。 */
    PatchLinkValidator(String cp) throws IOException {
        prior = new ReferenceCheck(cp);
        next = new ReferenceCheck(cp);
    }

    /** 登记新增、替换或撤回。撤回时 after 为空，新增时 before 为空。 */
    void add(BytecodeCatalog.Key key, byte[] before, byte[] after) throws IOException {
        if (!touched.add(key.name())) throw new IOException("批内同名类无法确定引用目标 " + key.name());
        ClassNode old = before == null ? null : declaration(before);
        if (old != null) prior.overlay(old);
        if (after == null) {
            next.remove(key.name());
            changedTypes.add(key.name());
            return;
        }
        ClassNode updated = declaration(after);
        if (!key.name().equals(updated.name)) throw new IOException("class 路径和内部名不一致 " + key.name());
        next.overlay(updated);
        if (old != null) {
            var previous = BytecodeCatalog.members(old);
            var current = BytecodeCatalog.members(updated);
            if (!previous.equals(current)) changedTypes.add(key.name());
            // 新增的 final 方法也可能与旧子类已有的同签名方法冲突。
            for (var method : updated.methods) {
                if ((method.access & Opcodes.ACC_FINAL) == 0) continue;
                String signature = method.name + method.desc;
                if (!current.get(signature).equals(previous.get(signature))) finalMethods.add(signature);
            }
            previous.forEach((signature, access) -> {
                if (!signature.startsWith("class ") && !access.equals(current.get(signature))) signatures.add(signature);
            });
        }
        var existing = before == null ? Set.<String>of() : prior.inspect(BytecodeCatalog.parse(before));
        candidates.add(new Candidate(updated, new ReferenceCheck.Links(BytecodeCatalog.parse(after)), existing));
    }

    /** 为批内其他类保留轻量成员表，用于解析继承与访问权限。 */
    private ClassNode declaration(byte[] bytes) {
        var node = new ClassNode();
        new ClassReader(bytes).accept(node, ClassReader.SKIP_CODE | ClassReader.SKIP_DEBUG | ClassReader.SKIP_FRAMES);
        return node;
    }

    /** 预览返回全部问题，写回时遇到新增链接错误即停止。扫描外部调用方时响应目录任务取消。 */
    List<String> verify(BytecodeCatalog catalog, boolean enforce, Runnable checkCancelled) throws IOException {
        var notes = new ArrayList<String>();
        for (var item : candidates) {
            checkCancelled.run();
            for (String issue : next.inspect(item.declaration, item.links)) {
                boolean added = !item.existing.contains(issue);
                String note = item.declaration.name + " · " + (added ? "新增 " : "原有 ") + issue;
                if (added && enforce) throw new IOException("补丁引用校验未通过 " + note);
                notes.add(note);
            }
        }
        if (!changedTypes.isEmpty()) {
            catalog.walk(true, (archive, name, data) -> {
                checkCancelled.run();
                if (touched.contains(name)) return true;
                var caller = BytecodeCatalog.parse(data);
                var links = new ReferenceCheck.Links(caller);
                if (!links.affected(changedTypes, signatures, finalMethods)) return true;
                var failures = next.inspect(caller, links);
                failures.removeAll(prior.inspect(caller, links));
                for (String issue : failures) {
                    String note = "现有调用方 " + archive + "!" + name + " · " + issue;
                    if (enforce) throw new IOException("补丁将破坏调用关系 " + note);
                    notes.add(note);
                }
                return true;
            });
        }
        return notes;
    }
}
