package com.jarpatch.service;

import com.jarpatch.common.JarPatchConstants;
import com.jarpatch.model.ProjectRecord;
import org.springframework.stereotype.Component;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;
import java.util.zip.ZipFile;

/**
 * 为已有项目准备反编译源码的编译副本。编译失败后，使用原始 class 与归档依赖让 CFR
 * 重新确认报错行的 Object 强转或方法引用泛型，修复范围由导入基线和用户保存的版本共同限定。
 *
 * @author 黄杰
 */
@Component
final class DecompiledSourceRecovery {

    private static final String IDENTIFIER = "\\p{javaJavaIdentifierStart}\\p{javaJavaIdentifierPart}*";
    private static final Pattern CAST_CALL = Pattern.compile(
            "\\A((?:" + IDENTIFIER + "\\.)*" + IDENTIFIER + "\\(\\h*)"
                    + "\\(\\h*(?:java\\.lang\\.)?Object\\h*\\)\\h*(" + IDENTIFIER + "\\h*\\)\\h*;)\\z");
    private static final Pattern JAVAC_LOCATION = Pattern.compile("(.+\\.java):(\\d{1,9}):(.*)");
    private static final String INVALID_METHOD_REFERENCE = "invalid method reference";
    private static final String INVALID_METHOD_REFERENCE_ZH = "方法引用无效";
    private static final String SOURCE_LINE_BOUNDARY = "(?<=\\n)|(?<=\\r)(?!\\n)";

    private final WorkspaceService workspaceService;
    private final CfrBatchDecompiler decompiler;
    private final JavaUnicodeEscapeService javaUnicodeEscapeService;
    private final NestedArchiveReplacementService nestedArchives;

    /**
     * 复用项目的基线路径校验、CFR 源码输出与中文 Unicode 等价规整能力。
     *
     * @param workspaceService         项目工作区服务
     * @param decompiler               CFR 反编译组件
     * @param javaUnicodeEscapeService Java 中文 Unicode 转义还原服务
     * @param nestedArchives 子包替换基线
     */
    DecompiledSourceRecovery(WorkspaceService workspaceService,
                             CfrBatchDecompiler decompiler,
                             JavaUnicodeEscapeService javaUnicodeEscapeService,
                             NestedArchiveReplacementService nestedArchives) {
        this.workspaceService = workspaceService;
        this.decompiler = decompiler;
        this.javaUnicodeEscapeService = javaUnicodeEscapeService;
        this.nestedArchives = nestedArchives;
    }

    /**
     * 在本次编译的 staging 中准备修复副本，每个候选语句必须与基线相同，并由带依赖的
     * 重新反编译结果确认。未改动的 Java 输入继续使用工作区文件。
     *
     * @param project 当前项目
     * @param target 主包标识或嵌套 Jar 条目
     * @param mainPrefix 主包类条目目录前缀
     * @param sources 源码树路径与已校验的源码文件
     * @param diagnostics 首次 javac 的原始错误
     * @param classpath 本次编译使用的原包依赖
     * @param staging 本目标修复目录
     * @param ensureActive 任务取消检查
     * @return 以工作区源码为键的修复副本和所改行号
     * @throws IOException 原包、基线或临时源码无法读写
     */
    Map<Path, RecoveredSource> prepare(ProjectRecord project, String target, String mainPrefix,
                                      Map<String, Path> sources, String diagnostics, String classpath,
                                      Path staging, Runnable ensureActive) throws IOException {
        if (!diagnostics.contains("Object") && !isInvalidMethodReference(diagnostics)) {
            return Map.of();
        }
        Map<String, Map<Integer, LineRepair>> candidatesBySource = new LinkedHashMap<>();
        for (Map.Entry<String, Path> source : sources.entrySet()) {
            ensureActive.run();
            Map<Integer, LineRepair> candidates = findCandidates(
                    workspaceService.resolveBaseline(project, source.getKey()), source.getValue(), diagnostics);
            if (!candidates.isEmpty()) {
                candidatesBySource.put(source.getKey(), candidates);
            }
        }
        if (candidatesBySource.isEmpty()) {
            return Map.of();
        }

        Path original = workspaceService.projectRoot(project).resolve(JarPatchConstants.WORKSPACE_ORIGINAL_DIR)
                .resolve(Path.of(project.getOriginalPath()).getFileName());
        if (!Files.isRegularFile(original)) {
            return Map.of();
        }

        Files.createDirectories(staging);
        if (!JarPatchConstants.COMPILE_TARGET_MAIN.equals(target)) {
            Path approved = nestedArchives.approvedSnapshot(project, target);
            if (approved != null) {
                try (ZipFile nested = new ZipFile(approved.toFile())) {
                    return recover(nested, "", target, sources, candidatesBySource,
                            approved + File.pathSeparator + classpath, staging, ensureActive);
                }
            }
        }
        try (ZipFile outer = new ZipFile(original.toFile())) {
            if (JarPatchConstants.COMPILE_TARGET_MAIN.equals(target)) {
                return recover(outer, mainPrefix, target, sources, candidatesBySource, classpath, staging, ensureActive);
            }
            Path nestedFile = staging.resolve("original.jar");
            if (!copyEntry(outer, target, nestedFile)) {
                return Map.of();
            }
            try (ZipFile nested = new ZipFile(nestedFile.toFile())) {
                return recover(nested, "", target, sources, candidatesBySource,
                        nestedFile + File.pathSeparator + classpath, staging, ensureActive);
            }
        }
    }

    /**
     * 从 javac 报错行选出基线中唯一且原样保留的类型修复候选。
     * 比对时按中文 Unicode 转义等价规整，兼容历史项目基线保留转义而源码或复编已还原为中文的场景。
     *
     * @param baseline    导入基线文件
     * @param source      当前工作区源码文件
     * @param diagnostics 首次 javac 诊断信息
     * @return 以 1-based 行号为键的候选语句及修复类型
     * @throws IOException 基线或源码读取失败时抛出
     */
    private Map<Integer, LineRepair> findCandidates(Path baseline, Path source, String diagnostics) throws IOException {
        String sourceName = source.toString().replace('\\', '/');
        List<CompilerLine> reportedLines = diagnostics.lines().map(JAVAC_LOCATION::matcher)
                .filter(location -> location.matches() && location.group(1).replace('\\', '/').equals(sourceName))
                .map(location -> new CompilerLine(Integer.parseInt(location.group(2)), location.group(3)))
                .distinct().toList();
        if (reportedLines.isEmpty() || !Files.isRegularFile(baseline)) {
            return Map.of();
        }

        // 基线、当前源码均按中文 Unicode 规整后比对唯一性，保证新旧导入项目一致命中，同时保留原行写法用于替换副本。
        List<String> normalizedOriginalLines = Files.readString(baseline).lines()
                .map(this::normalizeLineForComparison)
                .toList();
        List<String> editedLines = Files.readString(source).lines().map(String::strip).toList();
        List<String> normalizedEditedLines = editedLines.stream()
                .map(javaUnicodeEscapeService::decodeChineseEscapes)
                .toList();
        Map<Integer, LineRepair> candidates = new LinkedHashMap<>();
        for (CompilerLine reported : reportedLines) {
            int line = reported.number();
            if (line < 1 || line > editedLines.size()) {
                continue;
            }
            String current = editedLines.get(line - 1);
            String normalizedCurrent = normalizedEditedLines.get(line - 1);
            if (!appearsOnce(normalizedOriginalLines, normalizedCurrent)
                    || !appearsOnce(normalizedEditedLines, normalizedCurrent)) {
                continue;
            }
            var call = CAST_CALL.matcher(current);
            if (call.matches()) {
                candidates.put(line, new LineRepair(call.group(1) + call.group(2), false));
            } else if (isInvalidMethodReference(reported.message()) && RawMethodReferenceRecovery.isCandidate(current)) {
                candidates.put(line, new LineRepair(current, true));
            }
        }
        return candidates;
    }

    /** 识别中文和英文 javac 诊断中不兼容的方法引用。 */
    private boolean isInvalidMethodReference(String diagnostic) {
        return diagnostic.contains(INVALID_METHOD_REFERENCE) || diagnostic.contains(INVALID_METHOD_REFERENCE_ZH);
    }

    /**
     * 逐个反编译原始 class，仅将 CFR 确认的候选语句写入保留用户编辑和原换行的编译副本。
     *
     * @param archive      原始归档文件
     * @param prefix       归档类目录前缀
     * @param target       编译目标标识
     * @param sources      源码路径映射
     * @param candidates   候选修复行映射
     * @param classpath    反编译依赖路径
     * @param staging      临时修复目录
     * @param ensureActive 任务取消检查
     * @return 修复副本映射
     * @throws IOException 读取归档或写入副本失败时抛出
     */
    private Map<Path, RecoveredSource> recover(ZipFile archive, String prefix, String target,
                                               Map<String, Path> sources, Map<String, Map<Integer, LineRepair>> candidates,
                                               String classpath, Path staging, Runnable ensureActive) throws IOException {
        Map<Path, RecoveredSource> recovered = new HashMap<>();
        for (Map.Entry<String, Map<Integer, LineRepair>> candidate : candidates.entrySet()) {
            ensureActive.run();
            String javaPath = candidate.getKey();
            String classEntry = JavaVersionService.resolveClassEntry(target, javaPath);
            Path classFile = staging.resolve("classes").resolve(classEntry);
            if (!copyEntry(archive, prefix + classEntry, classFile)) {
                continue;
            }
            Path rereadDir = staging.resolve("decompiled");
            decompiler.decompile(List.of(classFile), rereadDir, classpath, () -> {
                ensureActive.run();
                return false;
            });
            String packagePath = classEntry.substring(0, classEntry.lastIndexOf('/') + 1);
            Path source = sources.get(javaPath);
            Path relativeSource = Path.of(packagePath).resolve(source.getFileName());
            Path reread = rereadDir.resolve(relativeSource);
            if (!Files.isRegularFile(reread)) {
                continue;
            }
            List<String> rereadLines = Files.readAllLines(reread);
            List<String> confirmed = rereadLines.stream().map(this::normalizeLineForComparison).toList();
            Map<Integer, String> edits = confirmEdits(candidate.getValue(), confirmed, rereadLines,
                    source, packagePath, classpath);
            if (!edits.isEmpty()) {
                Path copy = staging.resolve("sources").resolve(relativeSource);
                writeSourceCopy(source, copy, edits);
                recovered.put(source, new RecoveredSource(copy, List.copyOf(edits.keySet())));
            }
        }
        return recovered;
    }

    /** 对强转沿用重新反编译证据，对原始泛型再核验 classpath 的类型签名和方法。 */
    private Map<Integer, String> confirmEdits(Map<Integer, LineRepair> candidates, List<String> confirmed,
                                              List<String> rereadLines, Path source, String packagePath,
                                              String classpath) throws IOException {
        Map<Integer, String> edits = new LinkedHashMap<>();
        RawMethodReferenceRecovery rawRecovery = null;
        for (var candidate : candidates.entrySet()) {
            LineRepair repair = candidate.getValue();
            if (!appearsOnce(confirmed, normalizeLineForComparison(repair.text()))) {
                continue;
            }
            String repaired = repair.text();
            if (repair.rawReference()) {
                if (rawRecovery == null) {
                    rawRecovery = new RawMethodReferenceRecovery(rereadLines, Files.readAllLines(source),
                            packagePath, classpath);
                }
                repaired = rawRecovery.recover(repaired);
            }
            if (repaired != null) {
                edits.put(candidate.getKey(), repaired);
            }
        }
        return edits;
    }

    /**
     * 对单行源码执行去首尾空白与安全中文 Unicode 等价规整，仅用于新旧基线与复编结果的等价比对。
     *
     * @param line 原始源码行
     * @return 规整后的比对文本
     */
    private String normalizeLineForComparison(String line) {
        return javaUnicodeEscapeService.decodeChineseEscapes(line).strip();
    }

    /** 将原包中的已定位条目写入 staging，缺少条目时跳过自动修复。 */
    private boolean copyEntry(ZipFile archive, String name, Path destination) throws IOException {
        var entry = archive.getEntry(name);
        if (entry == null || entry.isDirectory()) {
            return false;
        }
        Files.createDirectories(destination.getParent());
        try (var contents = archive.getInputStream(entry)) {
            Files.copy(contents, destination);
        }
        return true;
    }

    /** 确认语句定位唯一，避免把另一处同名调用误当成反编译证据。 */
    private boolean appearsOnce(List<String> lines, String line) {
        int index = lines.indexOf(line);
        return index >= 0 && index == lines.lastIndexOf(line);
    }

    /** 仅替换确认的语句文本，保留缩进、换行和其余用户源码。 */
    private void writeSourceCopy(Path source, Path copy, Map<Integer, String> edits) throws IOException {
        String[] lines = Files.readString(source).split(SOURCE_LINE_BOUNDARY, -1);
        edits.forEach((line, replacement) -> {
            int index = line - 1;
            lines[index] = lines[index].replace(lines[index].strip(), replacement);
        });
        Files.createDirectories(copy.getParent());
        Files.writeString(copy, String.join("", lines));
    }

    /** 供第二次 javac 使用的副本和执行日志中可定位的原始行号。 */
    record RecoveredSource(Path path, List<Integer> lines) {
    }

    /** javac 的源码位置及当行诊断。 */
    private record CompilerLine(int number, String message) {
    }

    /** 待确认的强转替换行或保留原样的泛型方法引用行。 */
    private record LineRepair(String text, boolean rawReference) {
    }
}
