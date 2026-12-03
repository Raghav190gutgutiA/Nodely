# GraphRAG with Spring AI

## Why GraphRAG?

Classic RAG embeds documents, finds the ones most similar to a question, and pastes them into a prompt. In a social network that leaves out the most useful part: **who** wrote something and **how they are connected to you**.

GraphRAG combines both:

1. **Vector retrieval** finds posts that are semantically relevant to the question.
2. **Graph expansion** walks the Neo4j graph around those posts: the author, the topics, what else the author writes about, likes, and the author's connection degree to the asking user, including the mutual friends who could introduce them.
3. **Grounded generation**: Gemini answers using only that sub-graph and cites the posts and people.

The result is a personalised answer, for example: *"Asha (2nd-degree, via Ravi) wrote about Kafka [post:42]. Ravi could introduce you."*

## Components (ai-service)

| Class | Role |
|---|---|
| `AiGateway` | The only class that talks to Spring AI: `EmbeddingModel` (Gemini embeddings), `ChatClient` for structured topic extraction (`.entity(TopicExtraction.class)`) and for answer generation. Returns 503 when no key is configured. |
| `PostEventsConsumer` | Kafka listener for `post_published_topic` and `post_liked_topic` |
| `PostIndexingService` | Ingestion pipeline: graph upsert, embedding, topic extraction, `ABOUT` edges |
| `KnowledgeGraphRepository` | All Cypher (vector search plus graph traversals) via `Neo4jClient` |
| `GraphRagService` | Query pipeline: retrieve, build prompt, generate; also expert ranking |
| `GraphSchemaInitializer` | Creates constraints and the Neo4j **vector index** at startup |

Spring AI starters used: `spring-ai-starter-model-google-genai` (chat) and `spring-ai-starter-model-google-genai-embedding` (embeddings).

## Ingestion pipeline

```mermaid
flowchart LR
    E[post_published_topic] --> U[MERGE Person-AUTHORED->Post]
    U --> EM[Gemini embedding<br/>gemini-embedding-001, 768 dims]
    EM --> V[SET post.embedding]
    U --> T[Gemini structured output<br/>1-5 canonical topics]
    T --> TE[MERGE Post-ABOUT->Topic]
    L[post_liked_topic] --> LK[MERGE Person-LIKED->Post]
```

* The post node is written **first**, so the graph stays complete even if Gemini is down. Enrichment failures are logged, and `POST /api/v1/ai/core/admin/reindex` backfills them later.
* Topic extraction uses Spring AI's **structured output** (`ChatClient...call().entity(TopicExtraction.class)`). The topics are then normalised (lowercase, de-duplicated, at most 5) so that, say, "Spring Boot" and "spring boot" become one `Topic` node.
* Everything is idempotent (`MERGE`, unique constraints), so replaying Kafka events is safe.

## Schema and index

```cypher
CREATE CONSTRAINT post_id_unique   IF NOT EXISTS FOR (p:Post)  REQUIRE p.postId IS UNIQUE;
CREATE CONSTRAINT topic_name_unique IF NOT EXISTS FOR (t:Topic) REQUIRE t.name IS UNIQUE;
CREATE INDEX person_user_id        IF NOT EXISTS FOR (p:Person) ON (p.userId);
CREATE VECTOR INDEX post_embedding_index IF NOT EXISTS
  FOR (p:Post) ON (p.embedding)
  OPTIONS {indexConfig: {`vector.dimensions`: 768, `vector.similarity_function`: 'cosine'}};
```

## Query pipeline (`POST /api/v1/ai/core/ask`)

1. Embed the question with Gemini.
2. Run a single Cypher query that does **vector search and graph expansion** together:

```cypher
CALL db.index.vector.queryNodes('post_embedding_index', $topK, $embedding) YIELD node AS post, score
WHERE score >= $minScore
MATCH (author:Person)-[:AUTHORED]->(post)
OPTIONAL MATCH (me:Person {userId: $userId})
OPTIONAL MATCH (post)-[:ABOUT]->(t:Topic)                        // post topics
...
OPTIONAL MATCH (author)-[:AUTHORED]->(:Post)-[:ABOUT]->(expertise:Topic)   // author expertise
...
OPTIONAL MATCH (me)-[:CONNECTED_TO]-(via:Person)-[:CONNECTED_TO]-(author) // introducers
RETURN post, score, author, topics, authorTopics, introducers, likes,
       CASE WHEN author.userId = $userId THEN 0
            WHEN EXISTS { MATCH (me)-[:CONNECTED_TO]-(author) } THEN 1
            WHEN size(introducers) > 0 THEN 2 END AS degree
```

3. Also load the user's own interests (topics of the posts they authored or liked).
4. Serialise everything into a compact, structured context block:

```
## Asking user
Interests: spring boot, microservices

## Knowledge-graph context
- [post:42] by Asha (2nd-degree connection, mutual: Ravi), relevance 0.86, 3 likes
  post topics: kafka, event streaming
  author writes about: kafka, microservices, system design
  content: "We moved our order pipeline from REST calls to Kafka..."

## Question
Who knows about event streaming?
```

5. A system prompt tells Gemini to answer **only** from the context, cite `[post:id]`, favour closer connections, and suggest introducers.
6. The response contains `answer` plus the structured `sources`, so the UI can render citations and profile links.

## Other graph-powered endpoints

| Endpoint | Technique |
|---|---|
| `GET /ai/core/search?q=` | Vector search plus graph context, no LLM generation (cheap, fast) |
| `GET /ai/core/experts?q=` | Retrieval results grouped by author, scored by summed similarity × proximity boost (1st-degree ×1.5, 2nd-degree ×1.2) |
| `GET /ai/core/recommendations/people` | Pure graph: 2nd-degree connections ∪ people posting on the same topics, scored `2 × mutual + sharedTopics` |
| `GET /ai/core/insights/trending-topics` | Topics most posted about by your 1st-degree connections |
| `GET /ai/core/insights/my-interests` | Your strongest topics (authored plus liked) |

## Configuration

| Env var | Default | Meaning |
|---|---|---|
| `GEMINI_API_KEY` | — | Google AI Studio key (required for AI features) |
| `GEMINI_CHAT_MODEL` | `gemini-2.5-flash` | Chat model for topics and answers |
| `GEMINI_EMBEDDING_MODEL` | `gemini-embedding-001` | Embedding model |
| `EMBEDDING_DIMENSIONS` | `768` | Vector size. Must match the index; to change it, drop the index and reindex. |
| `GRAPHRAG_TOP_K` | `6` | Posts retrieved by vector search |
| `GRAPHRAG_MIN_SCORE` | `0.55` | Minimum cosine similarity |

To switch provider (for example OpenAI or Ollama), swap the two Spring AI starters and the `spring.ai.*` properties. `AiGateway` only uses the provider-neutral `ChatClient` and `EmbeddingModel` APIs, so no business code changes.

## Exploring the graph

Open the Neo4j Browser at http://localhost:7474 and try:

```cypher
// whole knowledge graph (small datasets)
MATCH (n) WHERE n:Person OR n:Post OR n:Topic RETURN n LIMIT 200;

// most popular topics
MATCH (t:Topic)<-[:ABOUT]-(p:Post) RETURN t.name, count(p) AS posts ORDER BY posts DESC;
```
