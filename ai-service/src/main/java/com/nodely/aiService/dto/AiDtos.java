package com.nodely.aiService.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.List;

/** Request / response payloads of the AI service. */
public final class AiDtos {

    private AiDtos() {
    }

    public record AskRequest(@NotBlank @Size(max = 1000) String question) {
    }

    /**
     * A post retrieved by vector search and enriched with graph context.
     *
     * @param degree      connection degree between the asking user and the author
     *                    (0 = self, 1 = direct connection, 2 = friend-of-friend, null = outside network)
     * @param introducers mutual connections who could introduce the user to a 2nd-degree author
     */
    public record GraphSource(Long postId, String content, double score,
                              Long authorUserId, String authorName, Integer degree,
                              List<String> topics, List<String> authorTopics,
                              List<String> introducers, long likes) {
    }

    public record AskResponse(String answer, List<GraphSource> sources) {
    }

    public record Expert(Long userId, String name, Integer degree, double relevance,
                         List<String> topics, List<String> introducers, List<Long> postIds) {
    }

    public record PersonRecommendation(Long userId, String name, long mutualConnections,
                                       List<String> sharedTopics, double score, String reason) {
    }

    public record TopicInsight(String topic, long posts, List<String> people) {
    }

    public record ReindexResult(int indexed, int failed) {
    }
}
