package com.nodely.aiService.service;

import com.nodely.aiService.dto.AiDtos.ReindexResult;
import com.nodely.aiService.graph.KnowledgeGraphRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;

/**
 * GraphRAG ingestion pipeline: post -> graph node -> embedding -> LLM topic extraction -> topic edges.
 * The post node is always stored, so the graph stays complete even if the LLM is unavailable;
 * {@link #reindexMissing()} backfills embeddings and topics later.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class PostIndexingService {

    private final KnowledgeGraphRepository graph;
    private final AiGateway ai;

    public void index(Long postId, Long ownerUserId, String content, String imageUrl) {
        graph.upsertPost(postId, ownerUserId, content, imageUrl);
        if (!ai.isConfigured()) {
            log.warn("Post {} stored without embedding/topics (AI provider not configured)", postId);
            return;
        }
        try {
            enrich(postId, content);
        } catch (Exception e) {
            // Keep the post node; POST /core/admin/reindex backfills it later
            log.error("Post {} stored but enrichment failed: {}", postId, e.getMessage());
        }
    }

    public void recordLike(Long postId, Long likedByUserId) {
        graph.addLike(postId, likedByUserId);
    }

    public ReindexResult reindexMissing() {
        List<Map<String, Object>> posts = graph.findPostsWithoutEmbedding(200);
        int ok = 0, failed = 0;
        for (Map<String, Object> p : posts) {
            try {
                enrich(((Number) p.get("postId")).longValue(), (String) p.get("content"));
                ok++;
            } catch (Exception e) {
                log.error("Re-index failed for post {}", p.get("postId"), e);
                failed++;
            }
        }
        return new ReindexResult(ok, failed);
    }

    private void enrich(Long postId, String content) {
        graph.setPostEmbedding(postId, ai.embed(content));
        List<String> topics = ai.extractTopics(content);
        graph.replacePostTopics(postId, topics);
        log.info("Indexed post {} with topics {}", postId, topics);
    }
}
