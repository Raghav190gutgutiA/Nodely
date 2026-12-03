package com.nodely.aiService.service;

import com.nodely.aiService.exception.AiUnavailableException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.embedding.EmbeddingModel;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * Single entry point to the LLM provider (Google Gemini through Spring AI).
 * Keeps provider-specific concerns (missing key, failures) out of the business services.
 */
@Slf4j
@Component
public class AiGateway {

    private static final String TOPIC_EXTRACTION_PROMPT = """
            You extract knowledge-graph entities from posts on a professional social network.
            Return the 1-5 most important topics of the post: technologies, skills, industries,
            companies or professional themes. Use short canonical lowercase names
            (e.g. "spring boot", "kafka", "system design", "hiring", "machine learning").
            Do not return generic words like "post", "update" or "today".
            """;

    private final ChatClient chatClient;
    private final EmbeddingModel embeddingModel;
    private final boolean configured;

    public AiGateway(ChatClient.Builder chatClientBuilder,
                     EmbeddingModel embeddingModel,
                     @Value("${spring.ai.google.genai.api-key:}") String apiKey) {
        this.chatClient = chatClientBuilder.build();
        this.embeddingModel = embeddingModel;
        this.configured = apiKey != null && !apiKey.isBlank() && !"not-configured".equals(apiKey);
        if (!configured) {
            log.warn("GEMINI_API_KEY is not set - AI features will return 503 until it is configured");
        }
    }

    public boolean isConfigured() {
        return configured;
    }

    public List<Double> embed(String text) {
        ensureConfigured();
        try {
            float[] vector = embeddingModel.embed(text);
            List<Double> result = new ArrayList<>(vector.length);
            for (float v : vector) result.add((double) v);
            return result;
        } catch (Exception e) {
            throw new AiUnavailableException("Embedding request failed: " + e.getMessage(), e);
        }
    }

    record TopicExtraction(List<String> topics) {
    }

    public List<String> extractTopics(String content) {
        ensureConfigured();
        try {
            TopicExtraction extraction = chatClient.prompt()
                    .system(TOPIC_EXTRACTION_PROMPT)
                    .user(content)
                    .call()
                    .entity(TopicExtraction.class);
            return normalize(extraction == null ? List.of() : extraction.topics());
        } catch (Exception e) {
            throw new AiUnavailableException("Topic extraction failed: " + e.getMessage(), e);
        }
    }

    public String generate(String systemPrompt, String userPrompt) {
        ensureConfigured();
        try {
            return chatClient.prompt()
                    .system(systemPrompt)
                    .user(userPrompt)
                    .call()
                    .content();
        } catch (Exception e) {
            throw new AiUnavailableException("Answer generation failed: " + e.getMessage(), e);
        }
    }

    private void ensureConfigured() {
        if (!configured) {
            throw new AiUnavailableException(
                    "AI provider is not configured. Set GEMINI_API_KEY (free at https://aistudio.google.com/apikey).");
        }
    }

    static List<String> normalize(List<String> topics) {
        if (topics == null) return List.of();
        Set<String> result = new LinkedHashSet<>();
        for (String topic : topics) {
            if (topic == null) continue;
            String t = topic.trim().toLowerCase(Locale.ROOT).replaceAll("\\s+", " ");
            if (!t.isEmpty() && t.length() <= 40) result.add(t);
            if (result.size() == 5) break;
        }
        return List.copyOf(result);
    }
}
