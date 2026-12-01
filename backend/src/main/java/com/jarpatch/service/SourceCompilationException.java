package com.jarpatch.service;

import com.jarpatch.common.JarPatchConstants;
import com.jarpatch.model.ProjectRecord;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * 保留 javac 原始输出，并将实际编译输入（含 CFR 修复副本）映射回可打开的源码和导入基线。
 *
 * @author 黄杰
 */
public final class SourceCompilationException extends IllegalStateException {
    private static final Pattern LOCATION = Pattern.compile("(.+\\.java):(\\d{1,9}):\\s*(.*)");
    private final List<Map<String, Object>> diagnostics;

    /** 创建前端可导航、任务日志仍可按原文显示的编译异常。 */
    private SourceCompilationException(String message, Throwable cause, List<Map<String, Object>> diagnostics) {
        super(message, cause);
        this.diagnostics = diagnostics;
    }

    /** 返回可序列化的路径、行号、归档及错误信息。 */
    public List<Map<String, Object>> getDiagnostics() {
        return diagnostics;
    }

    /** 只接纳实际参与编译的输入，无法映射的 javac 消息继续保留在原始输出。 */
    static SourceCompilationException from(Throwable cause, String message, ProjectRecord project,
                                           WorkspaceService workspace, Map<String, Path> inputs) throws IOException {
        Map<String, String> paths = new HashMap<>();
        inputs.forEach((source, file) -> paths.put(file.toString().replace('\\', '/'), source));
        Map<String, List<String>> edited = new HashMap<>();
        Map<String, Set<String>> baseline = new HashMap<>();
        var locations = new LinkedHashSet<Map<String, Object>>();
        for (String line : cause.getMessage().lines().toList()) {
            var match = LOCATION.matcher(line);
            if (!match.matches()) continue;
            String source = paths.get(match.group(1).replace('\\', '/'));
            if (source == null) continue;
            int number = Integer.parseInt(match.group(2));
            if (!edited.containsKey(source)) {
                edited.put(source, Files.readAllLines(workspace.resolveSource(project,
                        source.substring(JarPatchConstants.TREE_SOURCE_PREFIX.length()))));
                Path file = workspace.resolveBaseline(project, source);
                if (Files.isRegularFile(file)) {
                    baseline.put(source, new LinkedHashSet<>(Files.readAllLines(file)));
                }
            }
            List<String> lines = edited.get(source);
            if (number < 1 || number > lines.size()) continue;
            String target = CompileService.resolveCompileTarget(source);
            String label = JarPatchConstants.COMPILE_TARGET_MAIN.equals(target) ? project.getName() : target;
            String origin = !baseline.containsKey(source) ? "无导入基线"
                    : baseline.get(source).contains(lines.get(number - 1)) ? "基线中有相同代码" : "已编辑行";
            locations.add(Map.of("path", source, "line", number, "archive", label, "origin", origin,
                    "message", match.group(3)));
        }
        return new SourceCompilationException(message, cause, new ArrayList<>(locations));
    }
}
