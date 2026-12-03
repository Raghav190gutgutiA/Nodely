package com.nodely.aiService.service;

import com.nodely.aiService.config.GraphRagProperties;
import com.nodely.aiService.dto.AiDtos.*;
import com.nodely.aiService.graph.KnowledgeGraphRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.stream.Collectors;

/**
 * GraphRAG query pipeline:
 * <ol>
 *   <li>embed the question (Gemini embeddings)</li>
 *   <li>vector search in Neo4j for semantically similar posts (seed nodes)</li>
 *   <li>expand each seed through the social graph: author, topics, author expertise,
 *       likes, connection degree and mutual connections relative to the asking user</li>
 *   <li>serialize that sub-graph into a grounded prompt and let Gemini answer, citing sources</li>
 * </ol>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class GraphRagService {

    private static final String SYSTEM_PROMPT = """
            You are Nodely Assistant, an AI helper inside a professional social network.
            Answer the user's question using ONLY the knowledge-graph context provided.
            Rules:
            - Cite posts as [post:<id>] and people by name.
            - Prefer people closer in the user's network (degree 1, then 2) when recommending who to talk to.
            - For 2nd-degree people, mention the mutual connection who could introduce them.
            - If the context does not contain the answer, say so briefly and suggest what to search for.
            - Be concise: at most 6 sentences or a short bullet list.
            """;

    private final AiGateway ai;
    private final KnowledgeGraphRepository graph;
    private final GraphRagProperties properties;

    public AskResponse ask(Long userId, String question) {
        List<GraphSource> sources = retrieve(userId, question);
        List<String> interests = graph.interestsOf(userId);

        String prompt = buildPrompt(question, sources, interests);
        log.debug("GraphRAG prompt for user {}:\n{}", userId, prompt);

        String answer = ai.generate(SYSTEM_PROMPT, prompt);
        return new AskResponse(answer, sources);
    }

    /** Pure retrieval (vector + graph), no generation. Used by semantic search. */
    public List<GraphSource> retrieve(Long userId, String query) {
        List<Double> embedding = ai.embed(query);
        return graph.retrieve(userId, embedding, properties.topK(), properties.minScore());
    }

    /** Ranks the authors of the retrieved posts as "experts", favouring people close in the network. */
    public List<Expert> findExperts(Long userId, String query) {
        List<GraphSource> sources = retrieve(userId, query);
        Map<Long, List<GraphSource>> byAuthor = sources.stream()
                .filter(s -> !Objects.equals(s.authorUserId(), userId))
                .collect(Collectors.groupingBy(GraphSource::authorUserId, LinkedHashMap::new, Collectors.toList()));

        return byAuthor.values().stream()
                .map(posts -> {
                    GraphSource first = posts.getFirst();
                    double relevance = posts.stream().mapToDouble(GraphSource::score).sum();
                    double proximityBoost = first.degree() == null ? 1.0 : first.degree() == 1 ? 1.5 : 1.2;
                    return new Expert(first.authorUserId(), first.authorName(), first.degree(),
                            Math.round(relevance * proximityBoost * 1000) / 1000.0,
                            first.authorTopics(), first.introducers(),
                            posts.stream().map(GraphSource::postId).toList());
                })
                .sorted(Comparator.comparingDouble(Expert::relevance).reversed())
                .toList();
    }

    static String buildPrompt(String question, List<GraphSource> sources, List<String> interests) {
        StringBuilder sb = new StringBuilder();
        sb.append("## Asking user\n");
        sb.append("Interests: ").append(interests.isEmpty() ? "unknown" : String.join(", ", interests)).append("\n\n");

        sb.append("## Knowledge-graph context\n");
        if (sources.isEmpty()) {
            sb.append("(no relevant posts found)\n");
        }
        for (GraphSource s : sources) {
            sb.append("- [post:").append(s.postId()).append("] by ").append(s.authorName())
                    .append(" (").append(describeDegree(s)).append(")")
                    .append(", relevance ").append(String.format(Locale.ROOT, "%.2f", s.score()))
                    .append(", ").append(s.likes()).append(" likes\n");
            if (!s.topics().isEmpty()) sb.append("  post topics: ").append(String.join(", ", s.topics())).append("\n");
            if (!s.authorTopics().isEmpty())
                sb.append("  author writes about: ").append(String.join(", ", s.authorTopics())).append("\n");
            sb.append("  content: \"").append(truncate(s.content(), 600)).append("\"\n");
        }
        sb.append("\n## Question\n").append(question);
        return sb.toString();
    }

    private static String describeDegree(GraphSource s) {
        if (s.degree() == null) return "outside your network";
        return switch (s.degree()) {
            case 0 -> "you";
            case 1 -> "1st-degree connection";
            case 2 -> "2nd-degree connection" + (s.introducers().isEmpty() ? ""
                    : ", mutual: " + String.join(", ", s.introducers()));
            default -> "in your extended network";
        };
    }

    private static String truncate(String text, int max) {
        if (text == null) return "";
        String clean = text.replace("\"", "'").replaceAll("\\s+", " ");
        return clean.length() <= max ? clean : clean.substring(0, max) + "...";
    }
}
