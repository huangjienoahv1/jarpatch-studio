package com.jarpatch.service;

import com.jarpatch.common.JarPatchConstants;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.security.DigestInputStream;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.jar.Attributes;
import java.util.jar.JarFile;
import java.util.regex.Pattern;

/**
 * 读取补丁源码使用的 Lombok 配置及显式编译依赖，并在写回前提供隔离的编译输入。
 *
 * @author 黄杰
 */
record PatchCompilationInputs(Path sourceBase, Map<Path, byte[]> lombokConfigs, List<Dependency> dependencies) {

    static final String LOMBOK_CONFIG_FILE = "lombok.config";
    private static final String LIBRARY_DIRECTORY = "compile-libs";
    private static final String JAR_SUFFIX = "." + JarPatchConstants.JAR_EXTENSION;
    private static final String CONFIG_FINGERPRINT_FIELD = "lombok-config";
    private static final String DEPENDENCY_FINGERPRINT_FIELD = "compile-library";
    private static final Pattern CONFIG_IMPORT = Pattern.compile("import\\s+.*", Pattern.CASE_INSENSITIVE);
    private static final Pattern STOP_BUBBLING = Pattern.compile(
            "config\\.stopBubbling\\s*=\\s*(true|false)|clear\\s+config\\.stopBubbling", Pattern.CASE_INSENSITIVE);

    /**
     * 收集参与编译的配置和依赖。将路径和内容绑定到预览确认标识，纯字节码补丁不需要编译输入。
     */
    static PatchCompilationInputs inspect(Path root, Set<PatchDirectoryPlanner.Input> inputs,
                                          MessageDigest confirmation, Runnable checkCancelled) throws IOException {
        Map<Path, byte[]> configs = new LinkedHashMap<>();
        Set<Path> visited = new HashSet<>();
        Path sourceBase = root;
        for (var input : inputs) {
            if (input.lombok()) {
                Path highest = collectLombokConfigs(input.path().getParent(), configs, visited, checkCancelled);
                if (highest != null && !highest.startsWith(sourceBase)) {
                    sourceBase = highest;
                }
            }
        }
        for (var config : configs.entrySet()) {
            PatchDirectoryPlanner.update(confirmation, CONFIG_FINGERPRINT_FIELD);
            PatchDirectoryPlanner.update(confirmation, config.getKey().toString());
            PatchDirectoryPlanner.update(confirmation, PatchDirectoryPlanner.digest(config.getValue()));
        }
        List<Dependency> dependencies = inputs.stream().anyMatch(PatchDirectoryPlanner.Input::source)
                ? collectDependencies(root.resolve(LIBRARY_DIRECTORY), confirmation, checkCancelled) : List.of();
        return new PatchCompilationInputs(sourceBase, configs, dependencies);
    }

    /** 从源码所在目录向上收集配置，遇到 Lombok 的停止继承设置即结束。 */
    private static Path collectLombokConfigs(Path directory, Map<Path, byte[]> configs, Set<Path> visited,
                                            Runnable checkCancelled) throws IOException {
        Path highest = null;
        for (Path current = directory; current != null && visited.add(current); current = current.getParent()) {
            checkCancelled.run();
            Path config = current.resolve(LOMBOK_CONFIG_FILE);
            if (Files.exists(config, LinkOption.NOFOLLOW_LINKS)) {
                if (!Files.isRegularFile(config, LinkOption.NOFOLLOW_LINKS)) {
                    throw new IllegalArgumentException("Lombok 配置必须是本机普通文件：" + config);
                }
                byte[] bytes = PatchDirectoryPlanner.readBounded(config);
                configs.put(config, bytes);
                highest = current;
                if (stopsBubbling(config, bytes)) {
                    break;
                }
            }
        }
        return highest;
    }

    /** 识别停止继承的最后一条设置，避免将含外部引用的配置移入不同的目录后编译。 */
    private static boolean stopsBubbling(Path config, byte[] bytes) throws IOException {
        boolean stop = false;
        for (String line : PatchDirectoryPlanner.sourceText(bytes).lines().toList()) {
            String setting = line.strip();
            if (CONFIG_IMPORT.matcher(setting).matches()) {
                throw new IllegalArgumentException("补丁编译暂不支持 Lombok 配置中的 import，请合并配置后重试：" + config);
            }
            var match = STOP_BUBBLING.matcher(setting);
            if (match.matches()) {
                stop = Boolean.parseBoolean(match.group(1));
            }
        }
        return stop;
    }

    /** 只读取补丁目录下显式提供的 JAR，按稳定顺序为每个依赖生成内容摘要。 */
    private static List<Dependency> collectDependencies(Path directory, MessageDigest confirmation,
                                                        Runnable checkCancelled) throws IOException {
        if (!Files.exists(directory, LinkOption.NOFOLLOW_LINKS)) {
            return List.of();
        }
        if (!Files.isDirectory(directory, LinkOption.NOFOLLOW_LINKS)) {
            throw new IllegalArgumentException("编译依赖目录必须是本机普通目录：" + directory);
        }
        List<Path> files;
        try (var paths = Files.list(directory)) {
            files = paths.filter(path -> path.getFileName().toString().toLowerCase(Locale.ROOT).endsWith(JAR_SUFFIX))
                    .sorted().toList();
        }
        List<Dependency> dependencies = new ArrayList<>();
        for (Path file : files) {
            checkCancelled.run();
            if (!Files.isRegularFile(file, LinkOption.NOFOLLOW_LINKS)) {
                throw new IllegalArgumentException("编译依赖必须是本机普通 JAR 文件：" + file);
            }
            validateDependency(file);
            MessageDigest digest = PatchDirectoryPlanner.sha256();
            try (var input = new DigestInputStream(Files.newInputStream(file, LinkOption.NOFOLLOW_LINKS), digest)) {
                input.transferTo(OutputStream.nullOutputStream());
            }
            String hash = HexFormat.of().formatHex(digest.digest());
            PatchDirectoryPlanner.update(confirmation, DEPENDENCY_FINGERPRINT_FIELD);
            PatchDirectoryPlanner.update(confirmation, file.getFileName().toString());
            PatchDirectoryPlanner.update(confirmation, hash);
            dependencies.add(new Dependency(file, hash));
        }
        return List.copyOf(dependencies);
    }

    /** 保持选中的编译路径封闭，不让 JAR Manifest 再引入目录外的依赖。 */
    private static void validateDependency(Path file) throws IOException {
        try (JarFile jar = new JarFile(file.toFile(), false)) {
            var manifest = jar.getManifest();
            String classPath = manifest == null ? null : manifest.getMainAttributes().getValue(Attributes.Name.CLASS_PATH);
            if (classPath != null && !classPath.isBlank()) {
                throw new IllegalArgumentException("编译依赖的 Manifest 含 Class-Path，请提供独立依赖 JAR：" + file);
            }
        }
    }

    /** 在暂存源码树中还原配置的相对位置，让 Lombok 自行处理继承和覆盖。 */
    void stageLombokConfigs(Path sources) throws IOException {
        for (var config : lombokConfigs.entrySet()) {
            Path target = sources.resolve(sourceBase.relativize(config.getKey()));
            Files.createDirectories(target.getParent());
            Files.write(target, config.getValue());
        }
    }

    /** 复制所确认的依赖，核对副本摘要后才交给 javac；这些 JAR 不会写回包。 */
    List<Path> stageDependencies(Path staging, Runnable checkCancelled) throws IOException {
        if (dependencies.isEmpty()) {
            return List.of();
        }
        Path directory = Files.createDirectory(staging.resolve(LIBRARY_DIRECTORY));
        List<Path> staged = new ArrayList<>();
        for (Dependency dependency : dependencies) {
            checkCancelled.run();
            Path copy = directory.resolve(dependency.file().getFileName());
            MessageDigest digest = PatchDirectoryPlanner.sha256();
            try (var input = new DigestInputStream(
                    Files.newInputStream(dependency.file(), LinkOption.NOFOLLOW_LINKS), digest)) {
                Files.copy(input, copy);
            }
            if (!dependency.hash().equals(HexFormat.of().formatHex(digest.digest()))) {
                throw new IllegalArgumentException(PatchDirectoryPlanner.MESSAGE_STALE);
            }
            validateDependency(copy);
            staged.add(copy);
        }
        return staged;
    }

    /** 预览中已绑定的依赖路径和 SHA-256 摘要。 */
    record Dependency(Path file, String hash) {
    }
}
