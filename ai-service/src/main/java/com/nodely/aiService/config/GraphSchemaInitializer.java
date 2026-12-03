package com.nodely.aiService.config;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.data.neo4j.core.Neo4jClient;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Creates the constraints, lookup indexes and the vector index that GraphRAG relies on.
 * All statements are idempotent (IF NOT EXISTS).
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class GraphSchemaInitializer {

    public static final String POST_VECTOR_INDEX = "post_embedding_index";

    private final Neo4jClient neo4jClient;
    private final GraphRagProperties properties;

    @EventListener(ApplicationReadyEvent.class)
    public void initSchema() {
        List<String> statements = List.of(
                "CREATE CONSTRAINT post_id_unique IF NOT EXISTS FOR (p:Post) REQUIRE p.postId IS UNIQUE",
                "CREATE CONSTRAINT topic_name_unique IF NOT EXISTS FOR (t:Topic) REQUIRE t.name IS UNIQUE",
                "CREATE INDEX person_user_id IF NOT EXISTS FOR (p:Person) ON (p.userId)",
                ("CREATE VECTOR INDEX %s IF NOT EXISTS FOR (p:Post) ON (p.embedding) " +
                        "OPTIONS {indexConfig: {`vector.dimensions`: %d, `vector.similarity_function`: 'cosine'}}")
                        .formatted(POST_VECTOR_INDEX, properties.embeddingDimensions())
        );
        for (String statement : statements) {
            try {
                neo4jClient.query(statement).run();
            } catch (Exception e) {
                log.error("Failed to apply graph schema statement: {}", statement, e);
            }
        }
        log.info("Knowledge-graph schema ready (vector index '{}', {} dims)",
                POST_VECTOR_INDEX, properties.embeddingDimensions());
    }
}
