package com.nodely.aiService.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * @param embeddingDimensions size of the embedding vectors (must match the Neo4j vector index)
 * @param topK                number of posts fetched by vector search before graph expansion
 * @param minScore            minimum cosine similarity for a post to be used as context
 */
@ConfigurationProperties(prefix = "nodely.ai")
public record GraphRagProperties(int embeddingDimensions, int topK, double minScore) {
}
