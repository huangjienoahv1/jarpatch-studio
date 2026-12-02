package com.jarpatch.controller;

import com.jarpatch.common.ApiResponse;
import com.jarpatch.common.JarPatchConstants;
import com.jarpatch.service.SourceCompilationException;
import com.jarpatch.service.FileContentService.FileVersionConflictException;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ResponseStatus;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/**
 * 全局异常处理器。
 * <p>
 * 后端所有控制器异常统一在这里转换为 ApiResponse，前端无需解析 Spring 默认错误页，
 * 可以直接展示 message 字段。
 * </p>
 *
 * @author 黄杰
 */
@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger LOGGER = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    /**
     * 处理业务参数异常。
     *
     * @param exception 业务异常
     * @return 统一失败响应
     */
    @ExceptionHandler(IllegalArgumentException.class)
    public ApiResponse<Void> handleIllegalArgument(IllegalArgumentException exception) {
        return ApiResponse.failed(exception.getMessage());
    }

    /**
     * 将文件保存的版本冲突与项目锁等其他业务错误区分。
     * @param exception 编辑器的预期版本已过期
     * @return 沿用统一格式的错误响应
     */
    @ExceptionHandler(FileVersionConflictException.class)
    @ResponseStatus(HttpStatus.CONFLICT)
    public ApiResponse<Void> handleFileVersionConflict(FileVersionConflictException exception) {
        return ApiResponse.failed(exception.getMessage());
    }

    /** 在失败响应中附上可回到反编译源码的 javac 位置。 */
    @ExceptionHandler(SourceCompilationException.class)
    public ApiResponse<List<Map<String, Object>>> handleCompile(SourceCompilationException exception) {
        return new ApiResponse<>(false, exception.getMessage(), exception.getDiagnostics());
    }

    /**
     * 处理非法状态异常。
     *
     * @param exception 非法状态异常
     * @return 统一失败响应
     */
    @ExceptionHandler(IllegalStateException.class)
    public ApiResponse<Void> handleIllegalState(IllegalStateException exception) {
        return ApiResponse.failed(exception.getMessage());
    }

    /**
     * 处理未预期异常。
     *
     * @param exception 未预期异常
     * @return 统一失败响应
     */
    @ExceptionHandler(Exception.class)
    public ApiResponse<Void> handleException(Exception exception) {
        LOGGER.error(JarPatchConstants.LOG_UNEXPECTED_EXCEPTION, exception);
        return ApiResponse.failed(JarPatchConstants.MESSAGE_FAILED + JarPatchConstants.MESSAGE_DETAIL_SEPARATOR
                + exception.getMessage());
    }
}
