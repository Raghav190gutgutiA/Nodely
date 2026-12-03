package com.nodely.aiService.service;

import com.nodely.aiService.dto.AiDtos.GraphSource;
import org.junit.jupiter.api.Test;

import java.util.Arrays;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class GraphRagLogicTest {

    @Test
    void normalizesTopics() {
        List<String> topics = AiGateway.normalize(Arrays.asList(
                "  Spring   Boot ", "KAFKA", "kafka", null, "", "a".repeat(41), "neo4j", "graphs", "ai", "extra"));

        assertThat(topics).containsExactly("spring boot", "kafka", "neo4j", "graphs", "ai");
    }

    @Test
    void promptContainsGraphContextAndCitations() {
        GraphSource source = new GraphSource(42L, "We migrated our \"monolith\" to Kafka", 0.91,
                7L, "Asha", 2, List.of("kafka"), List.of("kafka", "microservices"), List.of("Ravi"), 3);

        String prompt = GraphRagService.buildPrompt("Who knows Kafka?", List.of(source), List.of("spring boot"));

        assertThat(prompt)
                .contains("[post:42] by Asha")
                .contains("2nd-degree connection, mutual: Ravi")
                .contains("author writes about: kafka, microservices")
                .contains("Interests: spring boot")
                .contains("'monolith'")
                .endsWith("Who knows Kafka?");
    }

    @Test
    void promptHandlesEmptyContext() {
        String prompt = GraphRagService.buildPrompt("Anything?", List.of(), List.of());
        assertThat(prompt).contains("(no relevant posts found)").contains("Interests: unknown");
    }
}
