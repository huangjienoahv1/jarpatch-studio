package com.jarpatch.service;

import org.springframework.stereotype.Service;

/**
 * Java 中文 Unicode 转义还原服务。
 * <p>
 * CFR 反编译默认会把非 ASCII 字符输出为“反斜杠 u 加四位十六进制”形式。本服务严格遵循
 * Java 语言规范（JLS §3.3）的连续反斜杠奇偶性与多 u 前缀规则，仅还原安全可打印的中文、
 * 中文标点和全角字符，不触碰控制字符、换行符、孤立代理字符或字面量双反斜杠，避免破坏语法语义。
 * 核心调用方包括 {@link CfrBatchDecompiler}（反编译落盘）、{@link SearchService}（项目搜索）
 * 以及 {@link DecompiledSourceRecovery}（新旧基线行比对兼容）。
 * </p>
 *
 * @author 黄杰
 */
@Service
public class JavaUnicodeEscapeService {

    private static final String UNICODE_ESCAPE_MARKER = "\\u";
    private static final char BACKSLASH_CHAR = '\\';
    private static final char UNICODE_PREFIX_CHAR = 'u';
    private static final int BACKSLASH_PAIR_MODULO = 2;
    private static final int SINGLE_BACKSLASH_LENGTH = 1;
    private static final int UNICODE_HEX_LENGTH = 4;
    private static final int HEX_RADIX = 16;
    private static final char CJK_EXTENSION_A_START = '\u3400';
    private static final char CJK_EXTENSION_A_END = '\u4dbf';
    private static final char CJK_UNIFIED_START = '\u4e00';
    private static final char CJK_UNIFIED_END = '\u9fff';
    private static final char CJK_COMPATIBILITY_START = '\uf900';
    private static final char CJK_COMPATIBILITY_END = '\ufaff';
    private static final char CJK_PUNCTUATION_START = '\u3000';
    private static final char CJK_PUNCTUATION_END = '\u303f';
    private static final char FULLWIDTH_FORMS_START = '\uff00';
    private static final char FULLWIDTH_FORMS_END = '\uffef';
    private static final char CHINESE_MIDDLE_DOT = '\u00b7';
    private static final char CHINESE_EM_DASH = '\u2014';
    private static final char CHINESE_LEFT_SINGLE_QUOTE = '\u2018';
    private static final char CHINESE_RIGHT_SINGLE_QUOTE = '\u2019';
    private static final char CHINESE_LEFT_DOUBLE_QUOTE = '\u201c';
    private static final char CHINESE_RIGHT_DOUBLE_QUOTE = '\u201d';
    private static final char CHINESE_ELLIPSIS = '\u2026';

    /**
     * 按 Java 反斜杠奇偶规则还原文本中的安全中文 Unicode 转义。
     * <p>
     * 连续偶数个反斜杠代表转义后的字面量反斜杠，不会参与 Unicode 解码；
     * 仅当反斜杠数量为奇数且后续合法十六进制对应安全中文可读字符时，才替换为对应 UTF-8 字符。
     * </p>
     *
     * @param content 原始文本
     * @return 已还原安全中文的文本；入参为空或不含转义前缀时原样返回
     */
    public String decodeChineseEscapes(String content) {
        if (content == null || content.indexOf(UNICODE_ESCAPE_MARKER) < 0) {
            return content;
        }
        StringBuilder result = new StringBuilder(content.length());
        int index = 0;
        int length = content.length();
        while (index < length) {
            char current = content.charAt(index);
            if (current != BACKSLASH_CHAR) {
                result.append(current);
                index++;
                continue;
            }
            // 先统计连续反斜杠总数：偶数个反斜杠在 Java 词法中不构成 Unicode 转义起始。
            int slashEnd = countConsecutiveBackslashesEnd(content, index);
            int slashCount = slashEnd - index;
            if (slashCount % BACKSLASH_PAIR_MODULO == 0) {
                result.append(content, index, slashEnd);
                index = slashEnd;
                continue;
            }
            // 奇数个反斜杠中，前面的偶数个作为字面量原样保留，仅最后一个参与 Unicode 转义判定。
            int prefixSlashCount = slashCount - SINGLE_BACKSLASH_LENGTH;
            if (prefixSlashCount > 0) {
                result.append(content, index, slashEnd - SINGLE_BACKSLASH_LENGTH);
            }
            int unicodeEnd = countConsecutiveUnicodePrefixesEnd(content, slashEnd);
            if (isValidHexSequence(content, unicodeEnd, slashEnd)) {
                String hex = content.substring(unicodeEnd, unicodeEnd + UNICODE_HEX_LENGTH);
                char decoded = (char) Integer.parseInt(hex, HEX_RADIX);
                if (isChineseReadableCharacter(decoded)) {
                    result.append(decoded);
                    index = unicodeEnd + UNICODE_HEX_LENGTH;
                    continue;
                }
            }
            // 非中文可读字符或非合法 Unicode 转义时，保留最后一个反斜杠并继续向后扫描。
            result.append(BACKSLASH_CHAR);
            index = slashEnd;
        }
        return result.toString();
    }

    /**
     * 将搜索预览中的 UTF-16 偏移映射回原文。仅已解码的中文转义会使两段文本产生差异。
     *
     * @param original 原始行
     * @param decoded 该行经过 {@link #decodeChineseEscapes(String)} 得到的文本
     * @param offset 解码后首次命中的起始偏移
     * @return 原文中对应字符或转义起始反斜杠的偏移
     */
    int originalOffset(String original, String decoded, int offset) {
        if (original == decoded) {
            return offset;
        }
        int source = 0;
        for (int index = 0; index < offset; index++) {
            if (original.charAt(source) == decoded.charAt(index)) {
                source++;
            } else {
                source = countConsecutiveUnicodePrefixesEnd(original, source + SINGLE_BACKSLASH_LENGTH) + UNICODE_HEX_LENGTH;
            }
        }
        return source;
    }

    /**
     * 扫描从指定位置开始的连续反斜杠结束下标。
     *
     * @param content 文本内容
     * @param start   起始下标
     * @return 连续反斜杠之后首个非反斜杠字符的下标
     */
    private int countConsecutiveBackslashesEnd(String content, int start) {
        int end = start;
        while (end < content.length() && content.charAt(end) == BACKSLASH_CHAR) {
            end++;
        }
        return end;
    }

    /**
     * 扫描紧跟反斜杠之后的连续字母 u 结束下标（兼容 JLS §3.3 多 u 转义形式）。
     *
     * @param content 文本内容
     * @param start   起始下标
     * @return 连续字母 u 之后首个非 u 字符的下标
     */
    private int countConsecutiveUnicodePrefixesEnd(String content, int start) {
        int end = start;
        while (end < content.length() && content.charAt(end) == UNICODE_PREFIX_CHAR) {
            end++;
        }
        return end;
    }

    /**
     * 校验当前位置是否存在至少一个 u 前缀且紧随四位合法十六进制数字。
     *
     * @param content    文本内容
     * @param unicodeEnd 连续字母 u 的结束下标
     * @param slashEnd   连续反斜杠的结束下标
     * @return 构成合法四位十六进制 Unicode 转义时返回 true
     */
    private boolean isValidHexSequence(String content, int unicodeEnd, int slashEnd) {
        if (unicodeEnd <= slashEnd || unicodeEnd + UNICODE_HEX_LENGTH > content.length()) {
            return false;
        }
        for (int i = unicodeEnd; i < unicodeEnd + UNICODE_HEX_LENGTH; i++) {
            if (!isHex(content.charAt(i))) {
                return false;
            }
        }
        return true;
    }

    /**
     * 判断字符是否为十六进制字符。
     *
     * @param value 待判断字符
     * @return 是十六进制字符时返回 true
     */
    private boolean isHex(char value) {
        return (value >= '0' && value <= '9')
                || (value >= 'a' && value <= 'f')
                || (value >= 'A' && value <= 'F');
    }

    /**
     * 判断字符是否属于安全可打印的中文、常用中文标点或全角字符范围。
     *
     * @param value 待判断字符
     * @return 是中文、常用中文标点或全角字符时返回 true
     */
    private boolean isChineseReadableCharacter(char value) {
        return (value >= CJK_EXTENSION_A_START && value <= CJK_EXTENSION_A_END)
                || (value >= CJK_UNIFIED_START && value <= CJK_UNIFIED_END)
                || (value >= CJK_COMPATIBILITY_START && value <= CJK_COMPATIBILITY_END)
                || (value >= CJK_PUNCTUATION_START && value <= CJK_PUNCTUATION_END)
                || (value >= FULLWIDTH_FORMS_START && value <= FULLWIDTH_FORMS_END)
                || value == CHINESE_MIDDLE_DOT
                || value == CHINESE_EM_DASH
                || value == CHINESE_LEFT_SINGLE_QUOTE
                || value == CHINESE_RIGHT_SINGLE_QUOTE
                || value == CHINESE_LEFT_DOUBLE_QUOTE
                || value == CHINESE_RIGHT_DOUBLE_QUOTE
                || value == CHINESE_ELLIPSIS;
    }
}
