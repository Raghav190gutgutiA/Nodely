package com.nodely.aiService.exception;

/** Thrown when the LLM / embedding provider is not configured or not reachable. */
public class AiUnavailableException extends RuntimeException {
    public AiUnavailableException(String message) {
        super(message);
    }

    public AiUnavailableException(String message, Throwable cause) {
        super(message, cause);
    }
}
