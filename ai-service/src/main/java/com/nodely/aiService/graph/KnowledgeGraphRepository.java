package com.nodely.aiService.graph;

import com.nodely.aiService.config.GraphSchemaInitializer;
import com.nodely.aiService.dto.AiDtos.GraphSource;
import com.nodely.aiService.dto.AiDtos.PersonRecommendation;
import com.nodely.aiService.dto.AiDtos.TopicInsight;
import lombok.RequiredArgsConstructor;
import org.springframework.data.neo4j.core.Neo4jClient;
import org.springframework.stereotype.Repository;

import java.util.*;

/**
 * All Cypher used by GraphRAG. The graph is shared with connections-service:
 * <pre>
 * (:Person {userId,name})-[:CONNECTED_TO]-(:Person)          managed by connections-service
 * (:Person)-[:AUTHORED]->(:Post {postId,content,embedding})  managed here
 * (:Person)-[:LIKED]->(:Post)                                managed here
 * (:Post)-[:ABOUT]->(:Topic {name})                          LLM-extracted, managed here
 * </pre>
 */
@Repository
@RequiredArgsConstructor
public class KnowledgeGraphRepository {

    private final Neo4jClient neo4jClient;

    // ----------------------------------------------------------------- writes

    public void upsertPost(Long postId, Long ownerUserId, String content, String imageUrl) {
        neo4jClient.query("""
                        MERGE (author:Person {userId: $ownerUserId})
                        MERGE (post:Post {postId: $postId})
                        SET post.content = $content, post.imageUrl = $imageUrl, post.indexedAt = datetime()
                        MERGE (author)-[:AUTHORED]->(post)
                        """)
                .bindAll(params("postId", postId, "ownerUserId", ownerUserId,
                        "content", content, "imageUrl", imageUrl))
                .run();
    }

    public void setPostEmbedding(Long postId, List<Double> embedding) {
        neo4jClient.query("MATCH (p:Post {postId: $postId}) SET p.embedding = $embedding")
                .bindAll(params("postId", postId, "embedding", embedding))
                .run();
    }

    public void replacePostTopics(Long postId, List<String> topics) {
        neo4jClient.query("""
                        MATCH (p:Post {postId: $postId})
                        OPTIONAL MATCH (p)-[old:ABOUT]->(:Topic)
                        DELETE old
                        WITH DISTINCT p
                        UNWIND $topics AS name
                        MERGE (t:Topic {name: name})
                        MERGE (p)-[:ABOUT]->(t)
                        """)
                .bindAll(params("postId", postId, "topics", topics))
                .run();
    }

    public void addLike(Long postId, Long likedByUserId) {
        neo4jClient.query("""
                        MERGE (u:Person {userId: $userId})
                        MERGE (p:Post {postId: $postId})
                        MERGE (u)-[:LIKED]->(p)
                        """)
                .bindAll(params("postId", postId, "userId", likedByUserId))
                .run();
    }

    /** Posts that were stored while the AI provider was unavailable. */
    public List<Map<String, Object>> findPostsWithoutEmbedding(int limit) {
        return new ArrayList<>(neo4jClient.query("""
                        MATCH (author:Person)-[:AUTHORED]->(p:Post)
                        WHERE p.embedding IS NULL AND p.content IS NOT NULL
                        RETURN p.postId AS postId, author.userId AS ownerUserId,
                               p.content AS content, p.imageUrl AS imageUrl
                        LIMIT $limit
                        """)
                .bind(limit).to("limit")
                .fetch().all());
    }

    // ------------------------------------------------------------------ reads

    /**
     * GraphRAG retrieval: vector search for seed posts, then graph expansion around each seed
     * (author, topics, author's expertise, likes, connection degree and mutual connections
     * relative to the asking user).
     */
    public List<GraphSource> retrieve(Long userId, List<Double> queryEmbedding, int topK, double minScore) {
        Collection<Map<String, Object>> rows = neo4jClient.query("""
                        CALL db.index.vector.queryNodes($index, $topK, $embedding) YIELD node AS post, score
                        WHERE score >= $minScore
                        MATCH (author:Person)-[:AUTHORED]->(post)
                        OPTIONAL MATCH (me:Person {userId: $userId})
                        OPTIONAL MATCH (post)-[:ABOUT]->(t:Topic)
                        WITH post, score, author, me, collect(DISTINCT t.name) AS topics
                        OPTIONAL MATCH (post)<-[:LIKED]-(liker:Person)
                        WITH post, score, author, me, topics, count(DISTINCT liker) AS likes
                        OPTIONAL MATCH (author)-[:AUTHORED]->(:Post)-[:ABOUT]->(expertise:Topic)
                        WITH post, score, author, me, topics, likes,
                             collect(DISTINCT expertise.name)[..8] AS authorTopics
                        OPTIONAL MATCH (me)-[:CONNECTED_TO]-(via:Person)-[:CONNECTED_TO]-(author)
                        WHERE via <> author AND via <> me
                        WITH post, score, author, me, topics, likes, authorTopics,
                             collect(DISTINCT via.name)[..3] AS introducers
                        RETURN post.postId AS postId, post.content AS content, score,
                               author.userId AS authorUserId, author.name AS authorName,
                               topics, authorTopics, introducers, likes,
                               CASE
                                 WHEN me IS NULL THEN null
                                 WHEN author.userId = $userId THEN 0
                                 WHEN EXISTS { MATCH (me)-[:CONNECTED_TO]-(author) } THEN 1
                                 WHEN size(introducers) > 0 THEN 2
                                 ELSE null
                               END AS degree
                        ORDER BY score DESC
                        """)
                .bindAll(params("index", GraphSchemaInitializer.POST_VECTOR_INDEX, "topK", topK,
                        "embedding", queryEmbedding, "minScore", minScore, "userId", userId))
                .fetch().all();

        return rows.stream().map(r -> new GraphSource(
                toLong(r.get("postId")),
                (String) r.get("content"),
                ((Number) r.get("score")).doubleValue(),
                toLong(r.get("authorUserId")),
                (String) r.get("authorName"),
                r.get("degree") == null ? null : ((Number) r.get("degree")).intValue(),
                strings(r.get("topics")),
                strings(r.get("authorTopics")),
                strings(r.get("introducers")),
                ((Number) r.get("likes")).longValue()
        )).toList();
    }

    /** Topics the user engages with (authored or liked posts), strongest first. */
    public List<String> interestsOf(Long userId) {
        return neo4jClient.query("""
                        MATCH (me:Person {userId: $userId})-[:AUTHORED|LIKED]->(:Post)-[:ABOUT]->(t:Topic)
                        RETURN t.name AS topic, count(*) AS weight
                        ORDER BY weight DESC LIMIT 8
                        """)
                .bind(userId).to("userId")
                .fetch().all().stream()
                .map(r -> (String) r.get("topic"))
                .toList();
    }

    /**
     * "People you may know": 2nd-degree connections and people posting about the same topics,
     * scored by mutual connections and shared interests.
     */
    public List<PersonRecommendation> recommendPeople(Long userId, int limit) {
        return neo4jClient.query("""
                        MATCH (me:Person {userId: $userId})
                        CALL (me) {
                          MATCH (me)-[:CONNECTED_TO]-(:Person)-[:CONNECTED_TO]-(c:Person)
                          RETURN c
                          UNION
                          MATCH (me)-[:AUTHORED|LIKED]->(:Post)-[:ABOUT]->(:Topic)<-[:ABOUT]-(:Post)<-[:AUTHORED]-(c:Person)
                          RETURN c
                        }
                        WITH DISTINCT me, c
                        WHERE c <> me
                          AND NOT (me)-[:CONNECTED_TO]-(c)
                          AND NOT (me)-[:REQUESTED_TO]-(c)
                        OPTIONAL MATCH (me)-[:CONNECTED_TO]-(mutual:Person)-[:CONNECTED_TO]-(c)
                        WITH me, c, count(DISTINCT mutual) AS mutualConnections
                        OPTIONAL MATCH (me)-[:AUTHORED|LIKED]->(:Post)-[:ABOUT]->(t:Topic)<-[:ABOUT]-(:Post)<-[:AUTHORED]-(c)
                        WITH c, mutualConnections, collect(DISTINCT t.name) AS sharedTopics
                        WITH c, mutualConnections, sharedTopics,
                             mutualConnections * 2.0 + size(sharedTopics) AS score
                        RETURN c.userId AS userId, c.name AS name, mutualConnections,
                               sharedTopics[..5] AS sharedTopics, score
                        ORDER BY score DESC LIMIT $limit
                        """)
                .bindAll(params("userId", userId, "limit", limit))
                .fetch().all().stream()
                .map(r -> {
                    long mutual = ((Number) r.get("mutualConnections")).longValue();
                    List<String> shared = strings(r.get("sharedTopics"));
                    return new PersonRecommendation(
                            toLong(r.get("userId")), (String) r.get("name"), mutual, shared,
                            ((Number) r.get("score")).doubleValue(), reason(mutual, shared));
                })
                .toList();
    }

    /** Most discussed topics among the user's direct connections. */
    public List<TopicInsight> trendingInNetwork(Long userId, int limit) {
        return neo4jClient.query("""
                        MATCH (me:Person {userId: $userId})-[:CONNECTED_TO]-(c:Person)-[:AUTHORED]->(p:Post)-[:ABOUT]->(t:Topic)
                        RETURN t.name AS topic, count(DISTINCT p) AS posts, collect(DISTINCT c.name)[..5] AS people
                        ORDER BY posts DESC LIMIT $limit
                        """)
                .bindAll(params("userId", userId, "limit", limit))
                .fetch().all().stream()
                .map(r -> new TopicInsight((String) r.get("topic"),
                        ((Number) r.get("posts")).longValue(), strings(r.get("people"))))
                .toList();
    }

    // ---------------------------------------------------------------- helpers

    private static String reason(long mutual, List<String> shared) {
        List<String> parts = new ArrayList<>();
        if (mutual > 0) parts.add(mutual + " mutual connection" + (mutual == 1 ? "" : "s"));
        if (!shared.isEmpty()) parts.add("both post about " + String.join(", ", shared));
        return parts.isEmpty() ? "Active in your extended network" : String.join("; ", parts);
    }

    private static Map<String, Object> params(Object... kv) {
        Map<String, Object> map = new HashMap<>();
        for (int i = 0; i < kv.length; i += 2) {
            map.put((String) kv[i], kv[i + 1]);
        }
        return map;
    }

    private static Long toLong(Object o) {
        return o == null ? null : ((Number) o).longValue();
    }

    @SuppressWarnings("unchecked")
    private static List<String> strings(Object o) {
        if (o == null) return List.of();
        return ((List<Object>) o).stream().filter(Objects::nonNull).map(Object::toString).toList();
    }
}
