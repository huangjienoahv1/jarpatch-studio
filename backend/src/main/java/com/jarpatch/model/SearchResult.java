package com.jarpatch.model;

/**
 * 文件搜索结果。
 * <p>
 * 搜索接口返回该模型给 Electron 前端，用户点击结果后会用 path 字段打开对应文件，
 * 文件名命中单独标记，正文命中使用原文的行列定位，预览可包含解码后的中文。
 * </p>
 *
 * @author 黄杰
 */
public class SearchResult {

    private String path;
    private int lineNumber;
    private int columnNumber = 1;
    private boolean fileNameMatch;
    private String preview;

    /**
     * 创建空搜索结果，供 JSON 序列化框架使用。
     */
    public SearchResult() {
    }

    /**
     * 创建按行定位的正文结果。
     *
     * @param path       文件树路径
     * @param lineNumber 命中行号
     * @param preview    命中行预览
     */
    public SearchResult(String path, int lineNumber, String preview) {
        this.path = path;
        this.lineNumber = lineNumber;
        this.preview = preview;
    }

    /**
     * 创建可区分文件名和正文的搜索结果。
     *
     * @param path 工作区相对路径
     * @param lineNumber 原文行号，从 1 开始
     * @param columnNumber 首次命中的原文列号，从 1 开始
     * @param preview 文件名或包含关键词的预览
     * @param fileNameMatch 是否命中文件名
     */
    public SearchResult(String path, int lineNumber, int columnNumber, String preview, boolean fileNameMatch) {
        this(path, lineNumber, preview);
        this.columnNumber = columnNumber;
        this.fileNameMatch = fileNameMatch;
    }

    /** @return 编辑器定位使用的原文列号 */
    public int getColumnNumber() {
        return columnNumber;
    }

    /** @return 是否只需打开该文件并保留原有阅读位置 */
    public boolean isFileNameMatch() {
        return fileNameMatch;
    }

    public String getPath() {
        return path;
    }

    public void setPath(String path) {
        this.path = path;
    }

    public int getLineNumber() {
        return lineNumber;
    }

    public void setLineNumber(int lineNumber) {
        this.lineNumber = lineNumber;
    }

    public String getPreview() {
        return preview;
    }

    public void setPreview(String preview) {
        this.preview = preview;
    }
}
