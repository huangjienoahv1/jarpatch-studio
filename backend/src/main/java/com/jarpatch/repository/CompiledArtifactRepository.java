package com.jarpatch.repository;

import com.jarpatch.model.FileDiff.CompiledEntry;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * 已提交编译产物清单仓储。
 * <p>
 * CompileService 在全部 class 成功写回后按项目替换清单；差异视图和导出校验读取该表，
 * 确认主 classes 与嵌套 Jar 内实际需要验证的 class 条目。外部目录补丁由
 * PatchDirectoryService 单独记录，以便手工编辑源码失效时仍可追踪。
 * </p>
 *
 * @author 黄杰
 */
@Repository
public class CompiledArtifactRepository {

    private final JdbcTemplate jdbcTemplate;

    /**
     * 创建编译产物仓储。
     *
     * @param jdbcTemplate Spring JDBC 操作入口
     */
    public CompiledArtifactRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    /**
     * 在单个数据库事务内替换项目编译产物清单。
     *
     * @param projectId     项目 ID
     * @param artifactPaths 已提交产物路径
     * @param createdAt     提交时间
     */
    @Transactional
    public void replaceProjectArtifacts(String projectId, List<String> artifactPaths, String createdAt) {
        jdbcTemplate.update("DELETE FROM compiled_artifacts WHERE project_id = ?", projectId);
        for (String artifactPath : artifactPaths) {
            jdbcTemplate.update("INSERT INTO compiled_artifacts (id, project_id, artifact_path, created_at) VALUES (?, ?, ?, ?)",
                    UUID.randomUUID().toString(), projectId, artifactPath, createdAt);
        }
    }

    /**
     * 查询项目当前已提交编译产物路径。
     *
     * @param projectId 项目 ID
     * @return 按路径排序的产物清单
     */
    public List<String> findPaths(String projectId) {
        return jdbcTemplate.queryForList(
                "SELECT artifact_path FROM compiled_artifacts WHERE project_id = ? ORDER BY artifact_path",
                String.class,
                projectId);
    }

    /**
     * 记录目录补丁已经写回的条目。由补丁服务在任务完成事务中调用。
     *
     * @param projectId 项目 ID
     * @param artifactPaths 已写回的路径
     * @param createdAt 写回时间
     */
    @Transactional
    public void addPatchArtifacts(String projectId, List<String> artifactPaths, String createdAt) {
        for (String path : artifactPaths) {
            // 独立补丁覆盖任一内部类后，旧编译已无法证明整组产物仍对应原源码。
            jdbcTemplate.update("""
                    UPDATE source_artifacts SET source_hash = NULL WHERE project_id = ? AND source_path IN
                    (SELECT source_path FROM source_artifacts WHERE project_id = ? AND artifact_path = ?)
                    """, projectId, projectId, path);
            jdbcTemplate.update("DELETE FROM source_artifacts WHERE project_id = ? AND artifact_path = ?", projectId, path);
            jdbcTemplate.update("""
                    INSERT INTO patch_artifacts (project_id, artifact_path, created_at) VALUES (?, ?, ?)
                    ON CONFLICT(project_id, artifact_path) DO UPDATE SET created_at = excluded.created_at
                    """, projectId, path, createdAt);
        }
    }

    /** 编辑器产物对应的原始字节和已提交摘要，供撤回和导出校验。 */
    public record SourceArtifact(String path, String source, byte[] original, String hash) { }

    /** 读取项目保留的源码产物，源码再次保存时仍保留其归属。 */
    public Map<String, SourceArtifact> sourceArtifacts(String projectId) {
        Map<String, SourceArtifact> rows = new LinkedHashMap<>();
        jdbcTemplate.query("SELECT * FROM source_artifacts WHERE project_id = ?", rs -> {
            String path = rs.getString("artifact_path");
            rows.put(path, new SourceArtifact(path, rs.getString("source_path"),
                    rs.getBytes("original_bytes"), rs.getString("output_hash")));
        }, projectId);
        return rows;
    }

    /**
     * 读取差异面板所需的产物元数据，不加载 class 备份。
     * @param projectId 项目 ID
     * @return 按源码路径分组、按归档条目排序的编译记录
     */
    public Map<String, List<CompiledEntry>> entriesBySource(String projectId) {
        Map<String, List<CompiledEntry>> entries = new LinkedHashMap<>();
        jdbcTemplate.query("""
                SELECT source_path, artifact_path, output_hash, source_hash FROM source_artifacts
                WHERE project_id = ? ORDER BY source_path, artifact_path
                """, rs -> {
            entries.computeIfAbsent(rs.getString("source_path"), key -> new ArrayList<>())
                    .add(new CompiledEntry(rs.getString("artifact_path"), rs.getString("output_hash") == null,
                            rs.getString("source_hash")));
        }, projectId);
        return entries;
    }

    /**
     * 在编译成功提交事务中关联暂存输入的精确摘要。
     * @param projectId 项目 ID
     * @param hashes 本轮编译的源码路径与输入摘要
     */
    public void recordInputHashes(String projectId, Map<String, String> hashes) {
        hashes.forEach((source, hash) -> jdbcTemplate.update("""
                UPDATE source_artifacts SET source_hash = ? WHERE project_id = ? AND source_path = ?
                """, hash, projectId, source));
    }

    /** 导出校验只需摘要，空摘要表示导出包应缺少该条目。 */
    public Map<String, String> outputHashes(String projectId) {
        Map<String, String> hashes = new LinkedHashMap<>();
        jdbcTemplate.query("SELECT artifact_path, output_hash FROM source_artifacts WHERE project_id = ?", rs -> {
            hashes.put(rs.getString(1), rs.getString(2));
        }, projectId);
        return hashes;
    }

    /** 在调用方的提交事务中只替换本次涉及的源码归属。 */
    public void updateSourceArtifacts(String projectId, List<String> sources, List<SourceArtifact> changes) {
        for (String source : sources) {
            jdbcTemplate.update("DELETE FROM source_artifacts WHERE project_id = ? AND source_path = ?", projectId, source);
        }
        for (SourceArtifact change : changes) {
            jdbcTemplate.update("""
                    INSERT INTO source_artifacts (project_id, artifact_path, source_path, original_bytes, output_hash)
                    VALUES (?, ?, ?, ?, ?)
                    """, projectId,
                    change.path(), change.source(), change.original(), change.hash());
        }
    }

    /** 逆向撤回新增类时移除导出清单，避免后续导出引用已撤回的文件。 */
    public void removeAddition(String projectId, String path) {
        jdbcTemplate.update("DELETE FROM patch_artifacts WHERE project_id = ? AND artifact_path = ?", projectId, path);
        jdbcTemplate.update("DELETE FROM compiled_artifacts WHERE project_id = ? AND artifact_path = ?", projectId, path);
    }

    /** 只对仍由独立补丁控制的产物请求覆盖确认。源码已接管的记录保留给基线恢复流程。 */
    public List<String> activePatchPaths(String projectId) {
        return jdbcTemplate.queryForList("""
                SELECT p.artifact_path FROM patch_artifacts p
                WHERE p.project_id = ? AND NOT EXISTS (
                    SELECT 1 FROM source_artifacts s
                    WHERE s.project_id = p.project_id AND s.artifact_path = p.artifact_path)
                ORDER BY p.artifact_path
                """, String.class, projectId);
    }

    /** 查询已写回的独立目录补丁，作为后续编辑的恢复基线。 */
    public List<String> patchPaths(String projectId) {
        return jdbcTemplate.queryForList("SELECT artifact_path FROM patch_artifacts WHERE project_id = ?",
                String.class, projectId);
    }

    /**
     * 查询差异和导出校验所需的全部已提交 class，合并重复包内路径。
     *
     * @param projectId 项目 ID
     * @return 排序后的编译和补丁产物路径
     */
    public List<String> findCommittedPaths(String projectId) {
        return jdbcTemplate.queryForList("""
                SELECT artifact_path FROM compiled_artifacts WHERE project_id = ?
                UNION SELECT artifact_path FROM patch_artifacts WHERE project_id = ?
                    AND artifact_path NOT IN (SELECT artifact_path FROM source_artifacts
                        WHERE project_id = ? AND output_hash IS NULL)
                ORDER BY artifact_path
                """, String.class, projectId, projectId, projectId);
    }

    /**
     * 清除被整包替换覆盖的 class 记录，在替换工作区文件后的同一事务内调用。
     *
     * @param projectId 项目 ID
     * @param archivePrefix 含包内分隔符的子包路径
     */
    public void clearArchive(String projectId, String archivePrefix) {
        int length = archivePrefix.codePointCount(0, archivePrefix.length());
        jdbcTemplate.update("DELETE FROM compiled_artifacts WHERE project_id = ? AND substr(artifact_path, 1, ?) = ?",
                projectId, length, archivePrefix);
        jdbcTemplate.update("DELETE FROM patch_artifacts WHERE project_id = ? AND substr(artifact_path, 1, ?) = ?",
                projectId, length, archivePrefix);
        jdbcTemplate.update("DELETE FROM source_artifacts WHERE project_id = ? AND substr(artifact_path, 1, ?) = ?",
                projectId, length, archivePrefix);
    }

    /**
     * Java 源码再次修改后清空已过期编译产物清单。
     *
     * @param projectId 项目 ID
     */
    public void clear(String projectId) {
        jdbcTemplate.update("DELETE FROM compiled_artifacts WHERE project_id = ?", projectId);
    }
}
