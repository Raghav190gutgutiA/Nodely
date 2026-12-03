package com.nodely.aiService.controller;

import com.nodely.aiService.dto.AiDtos.*;
import com.nodely.aiService.graph.KnowledgeGraphRepository;
import com.nodely.aiService.service.GraphRagService;
import com.nodely.aiService.service.PostIndexingService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Exposed through the API Gateway at /api/v1/ai/core/**.
 * X-User-Id is injected by the gateway after JWT validation.
 */
@RestController
@RequestMapping("/core")
@RequiredArgsConstructor
public class AiController {

    private static final String USER = "X-User-Id";

    private final GraphRagService graphRagService;
    private final PostIndexingService indexingService;
    private final KnowledgeGraphRepository graph;

    /** Natural-language question answered with GraphRAG, personalised to the user's network. */
    @PostMapping("/ask")
    public ResponseEntity<AskResponse> ask(@RequestHeader(USER) Long userId, @Valid @RequestBody AskRequest request) {
        return ResponseEntity.ok(graphRagService.ask(userId, request.question()));
    }

    /** Semantic post search (vector similarity + graph context), no LLM generation. */
    @GetMapping("/search")
    public ResponseEntity<List<GraphSource>> search(@RequestHeader(USER) Long userId, @RequestParam("q") String query) {
        return ResponseEntity.ok(graphRagService.retrieve(userId, query));
    }

    /** People who write about a subject, ranked by relevance and network proximity. */
    @GetMapping("/experts")
    public ResponseEntity<List<Expert>> experts(@RequestHeader(USER) Long userId, @RequestParam("q") String query) {
        return ResponseEntity.ok(graphRagService.findExperts(userId, query));
    }

    /** Graph-based "people you may know" (mutual connections + shared topics). */
    @GetMapping("/recommendations/people")
    public ResponseEntity<List<PersonRecommendation>> recommendPeople(@RequestHeader(USER) Long userId,
                                                                      @RequestParam(defaultValue = "10") int limit) {
        return ResponseEntity.ok(graph.recommendPeople(userId, Math.min(limit, 50)));
    }

    /** Topics trending among the user's direct connections. */
    @GetMapping("/insights/trending-topics")
    public ResponseEntity<List<TopicInsight>> trendingTopics(@RequestHeader(USER) Long userId,
                                                             @RequestParam(defaultValue = "10") int limit) {
        return ResponseEntity.ok(graph.trendingInNetwork(userId, Math.min(limit, 50)));
    }

    /** Topics the current user engages with most. */
    @GetMapping("/insights/my-interests")
    public ResponseEntity<List<String>> myInterests(@RequestHeader(USER) Long userId) {
        return ResponseEntity.ok(graph.interestsOf(userId));
    }

    /** Backfills embeddings/topics for posts stored while the AI provider was unavailable. */
    @PostMapping("/admin/reindex")
    public ResponseEntity<ReindexResult> reindex() {
        return ResponseEntity.ok(indexingService.reindexMissing());
    }
}
