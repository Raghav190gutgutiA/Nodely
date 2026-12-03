# Architecture

## 1. Overview

Nodely is split into eight Spring Boot services. Each one owns its own data (**database-per-service**). They talk to each other in two ways:

* **Synchronous REST**: clients go through the API Gateway; services call each other with OpenFeign, resolved by Eureka.
* **Asynchronous events**: Apache Kafka. Services publish domain events, and other services build their own views from them (notifications, social graph, knowledge graph).

```mermaid
sequenceDiagram
    participant C as Client
    participant G as API Gateway
    participant P as posts-service
    participant CS as connections-service
    participant K as Kafka
    participant N as notification-service
    participant A as ai-service
    participant Neo as Neo4j

    C->>G: POST /api/v1/posts/core (Bearer JWT)
    G->>G: validate JWT, add X-User-Id
    G->>P: POST /posts/core
    P->>P: save post (PostgreSQL)
    P-)K: post_published_topic (1 event)
    P->>CS: GET first-degree connections (Feign)
    P-)K: post_created_topic (1 event per connection)
    P-->>C: 201 PostDto
    K-)N: post_created -> notification per connection
    K-)A: post_published -> embed + extract topics
    A->>Neo: MERGE (:Person)-[:AUTHORED]->(:Post)-[:ABOUT]->(:Topic)
```

## 2. Services

### api-gateway (Spring Cloud Gateway, reactive)
* Routes `/api/v1/<service>/**` to the matching service. `StripPrefix=2` removes `/api/v1`, and the remaining path matches each service's context path.
* `AuthenticationFilter` validates the `Authorization: Bearer <jwt>` header with the shared HMAC secret. It then sets the `X-User-Id` header for downstream services, overwriting any value the client sent.
* Global CORS configuration for the frontend (`CORS_ALLOWED_ORIGINS`).
* Public routes: `/api/v1/users/**` (signup, login, profiles) and `GET /api/v1/uploads/file/**`. Every other route needs a JWT.

### discovery-server (Eureka)
All services register here, and the gateway and Feign clients resolve `lb://SERVICE-NAME` through it. In Kubernetes, Eureka is switched off (`k8s` profile) and Kubernetes DNS is used instead.

### user-service (PostgreSQL `userDB`)
* Signup hashes passwords with BCrypt and publishes `user_created_topic`.
* Login checks the credentials and issues an HS256 JWT (`sub` = user id, `email` claim, 100-minute expiry).
* Public profile lookup and name search.

### posts-service (PostgreSQL `postsDB`)
* Creates posts. An optional image is uploaded through uploader-service via Feign.
* Likes and unlikes posts.
* Builds a feed from the user's own posts plus their 1st-degree connections' posts (connections come from connections-service via Feign).
* Publishes three events: `post_published_topic` (once per post), `post_created_topic` (once per connection), and `post_liked_topic`.

### connections-service (Neo4j)
* Consumes `user_created_topic` and `MERGE`s a `(:Person {userId, name})` node (idempotent).
* Stores connection requests as `REQUESTED_TO` edges. Accepting one replaces it with a `CONNECTED_TO` edge.

### notification-service (PostgreSQL `notificationDB`)
Consumes `post_created_topic` and `post_liked_topic` and stores notifications. Exposes the latest 50 for the current user.

### uploader-service
Uses the strategy pattern, selected by `UPLOADER_PROVIDER`:
* `local` (default): writes to a Docker volume, served publicly through the gateway.
* `cloudinary`: Cloudinary CDN.
* `gcs`: a Google Cloud Storage bucket.

### ai-service (Spring AI + Gemini + Neo4j)
The GraphRAG engine. It consumes `post_published_topic` and `post_liked_topic` to keep a knowledge graph in sync, and answers questions with retrieval-augmented generation over that graph. See [GRAPHRAG.md](GRAPHRAG.md).

## 3. Kafka topics

| Topic | Producer | Consumers | Payload | Notes |
|---|---|---|---|---|
| `user_created_topic` | user-service | connections-service | `{userId, name}` | Creates the Person node |
| `post_published_topic` | posts-service | ai-service | `{postId, ownerUserId, content, imageUrl}` | Once per post; key = postId |
| `post_created_topic` | posts-service | notification-service | `{postId, ownerUserId, userId, content}` | Fan-out: once per connection |
| `post_liked_topic` | posts-service | notification-service, ai-service | `{postId, ownerUserId, likedByUserId}` | |

Serialization is JSON (Spring Kafka `JsonSerializer`) with type headers. Consumers keep mirror classes of the events in the **same package** as the producer (`com.nodely.<producer>.event`), so the type headers resolve. Consumer groups use `auto-offset-reset: earliest`, which means a service that starts late still processes every event. That's safe because the handlers are idempotent (`MERGE`).

## 4. Data model

**PostgreSQL**

| DB | Table | Columns |
|---|---|---|
| userDB | `users` | id, name, email (unique), password (BCrypt) |
| postsDB | `post` | id, content, image_url, user_id, created_at |
| postsDB | `post_like` | id, user_id, post_id, created_at |
| notificationDB | `notification` | id, user_id, message, created_at |

**Neo4j** (shared by connections-service and ai-service)

```
(:Person {userId, name})
(:Person)-[:REQUESTED_TO]->(:Person)
(:Person)-[:CONNECTED_TO]-(:Person)
(:Person)-[:AUTHORED]->(:Post {postId, content, imageUrl, embedding[768], indexedAt})
(:Person)-[:LIKED]->(:Post)
(:Post)-[:ABOUT]->(:Topic {name})
```

## 5. Security

* Passwords are hashed with BCrypt.
* A stateless JWT (HS256) is signed by user-service and verified by the gateway. Both read the same `JWT_SECRET`.
* Downstream services trust `X-User-Id`. They aren't exposed outside the Docker network or cluster, so the gateway is the only way in.
* All credentials come from environment variables, `.env` locally and a Kubernetes Secret in a cluster. No secret is committed to the repository.

## 6. Cross-cutting

* **Health:** every service exposes `/actuator/health`, which Docker Compose healthchecks and Kubernetes readiness probes use.
* **Error handling:** each service has a `@RestControllerAdvice`. The AI service returns RFC 7807 `ProblemDetail` responses, with 503 when the LLM isn't configured.
* **Resilience:** if Gemini is unavailable, posts are still stored in the graph, and `POST /ai/core/admin/reindex` backfills embeddings and topics later.
