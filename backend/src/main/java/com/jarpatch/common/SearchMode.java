package com.jarpatch.common;

/**
 * 项目搜索面板传入的匹配范围，供搜索服务决定是否读取文件正文。
 *
 * @author 黄杰
 */
public enum SearchMode {
    ALL,
    FILE_NAME,
    CONTENT
}
