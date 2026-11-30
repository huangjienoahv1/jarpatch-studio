package com.jarpatch.service;

import com.jarpatch.common.JarPatchConstants;

import java.io.IOException;
import java.io.StringReader;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Properties;
import java.util.Set;

/**
 * 读取分模块补丁的目标声明。每个一级目录明确指向主包或导入时已加载的嵌套 JAR。
 *
 * @author 黄杰
 */
record PatchDirectoryTargets(Map<String, String> mappings) {

    static final String FILE_NAME = "patch-targets.properties";
    static final String MAIN_ALIAS = "@main";

    /**
     * 加载并确认目标映射。未提供声明时沿用自动匹配原 class 的流程。
     */
    static PatchDirectoryTargets read(Path root, Set<String> nestedJars, MessageDigest fingerprint) throws IOException {
        Path file = root.resolve(FILE_NAME);
        if (!Files.exists(file, LinkOption.NOFOLLOW_LINKS)) {
            return new PatchDirectoryTargets(Map.of());
        }
        if (!Files.isRegularFile(file, LinkOption.NOFOLLOW_LINKS)) {
            throw new IllegalArgumentException(FILE_NAME + " 必须是普通文件");
        }
        byte[] content = PatchDirectoryPlanner.readBounded(file);
        Properties properties = new Properties();
        properties.load(new StringReader(PatchDirectoryPlanner.sourceText(content)));
        if (properties.isEmpty()) {
            throw new IllegalArgumentException(FILE_NAME + " 未声明任何补丁目标");
        }
        Map<String, String> mappings = new LinkedHashMap<>();
        for (String folder : properties.stringPropertyNames().stream().sorted().toList()) {
            String target = properties.getProperty(folder).strip();
            Path child = root.resolve(folder).normalize();
            if (!root.equals(child.getParent()) || !child.getFileName().toString().equals(folder)
                    || !Files.isDirectory(child, LinkOption.NOFOLLOW_LINKS)) {
                throw new IllegalArgumentException("补丁目标声明必须使用存在的一级目录：" + folder);
            }
            if (target.contains(JarPatchConstants.ARCHIVE_ENTRY_SEPARATOR)) {
                throw new IllegalArgumentException("补丁目标包含包内定位分隔符：" + target);
            }
            if (!MAIN_ALIAS.equals(target) && !nestedJars.contains(target)) {
                throw new IllegalArgumentException("补丁目标不在当前可写入的嵌套 JAR 中：" + target);
            }
            mappings.put(folder, MAIN_ALIAS.equals(target) ? PatchDirectoryPlanner.MAIN : target);
        }
        PatchDirectoryPlanner.update(fingerprint, FILE_NAME);
        PatchDirectoryPlanner.update(fingerprint, PatchDirectoryPlanner.digest(content));
        return new PatchDirectoryTargets(mappings);
    }

    /** 取得输入文件所在一级目录的声明目标；未声明时由预览提示。 */
    String targetFor(String relative) {
        int separator = relative.indexOf('/');
        return separator < 0 ? null : mappings.get(relative.substring(0, separator));
    }
}
