# REST API Reference

Base URL: `http://localhost:8080` (API Gateway). Every path below is relative to it.

**Authentication:** endpoints marked 🔒 need `Authorization: Bearer <token>`. The gateway validates the token and sends the user id to services as `X-User-Id`. Clients never send that header themselves.

**Errors:** services return JSON. Core services use `{ "error": "...", "statusCode": "BAD_REQUEST", "timeStamp": "..." }`. The AI service uses RFC 7807 `ProblemDetail`: `{ "title", "status", "detail" }`.

| Status | Meaning |
|---|---|
| 400 | Validation or business rule failed (e.g. "Connection request already exists") |
| 401 | Missing or invalid JWT |
| 404 | Resource not found |
| 503 | AI provider not configured or unavailable |

---

## Users — `/api/v1/users`

### `POST /api/v1/users/auth/signup`
```json
{ "name": "Asha Rao", "email": "asha@example.com", "password": "secret123" }
```
**201** `{ "id": 1, "name": "Asha Rao", "email": "asha@example.com" }`

### `POST /api/v1/users/auth/login`
```json
{ "email": "asha@example.com", "password": "secret123" }
```
**200** returns the raw JWT string as `text/plain` (not JSON). It's valid for 100 minutes. Its `sub` claim is the user id.

### `GET /api/v1/users/profile/{userId}`
**200** `{ "id": 1, "name": "Asha Rao" }`

### `GET /api/v1/users/profile/search?name=as`
**200** `[{ "id": 1, "name": "Asha Rao" }]` (case-insensitive "contains", at most 20)

---

## Posts — `/api/v1/posts` 🔒

### `POST /api/v1/posts/core`
`multipart/form-data` with:
* `post` (required): JSON `{"content": "..."}`. The part's content type must be `application/json`.
* `file` (optional): an image, max 10 MB.

**201**
```json
{ "id": 10, "content": "Hello Nodely", "imageUrl": "http://localhost:8080/api/v1/uploads/file/abc.png",
  "userId": 1, "createdAt": "2026-12-04T10:15:30" }
```
Side effects: Kafka `post_published_topic` (indexed into the knowledge graph) and one `post_created_topic` event per connection (notifications).

### `GET /api/v1/posts/core/feed`
Latest 50 posts by you and your 1st-degree connections, newest first. **200** `PostDto[]`

### `GET /api/v1/posts/core/{postId}`
**200** `PostDto` · **404** if not found

### `GET /api/v1/posts/core/users/{userId}/allPosts`
**200** `PostDto[]`

### `POST /api/v1/posts/likes/{postId}`
**204**. Returns **400** if already liked. Publishes `post_liked_topic`.

### `DELETE /api/v1/posts/likes/{postId}`
**204**. Returns **400** if not liked.

---

## Connections — `/api/v1/connections` 🔒

### `GET /api/v1/connections/core/{userId}/first-degree`
**200** `[{ "id": 5, "userId": 2, "name": "Ravi" }]` (`id` is the internal Neo4j id; use `userId`)

### `GET /api/v1/connections/core/requests`
Pending requests sent **to** the current user. **200** `Person[]`

### `POST /api/v1/connections/core/request/{userId}`
Send a request to `userId`. **204**. Returns **400** for yourself, a duplicate request, or an existing connection.

### `POST /api/v1/connections/core/accept/{userId}`
Accept the request **from** `userId`. **204**

### `POST /api/v1/connections/core/reject/{userId}`
Reject the request **from** `userId`. **204**

---

## Notifications — `/api/v1/notifications` 🔒

### `GET /api/v1/notifications/core`
Latest 50 notifications of the current user, newest first.
```json
[{ "id": 3, "userId": 1, "message": "User with id: 2 has liked your post with id: 10",
   "createdAt": "2026-12-04T10:20:00" }]
```

---

## Uploads — `/api/v1/uploads`

### `GET /api/v1/uploads/file/{fileName}`
Public (no JWT), so it works in `<img src>`. Serves files stored by the `local` provider. Uploads themselves go through `POST /posts/core`.

---

## AI / GraphRAG — `/api/v1/ai` 🔒

### `POST /api/v1/ai/core/ask`
```json
{ "question": "Who in my network knows about Kafka?" }
```
**200**
```json
{
  "answer": "Asha (2nd-degree, mutual connection: Ravi) described moving an order pipeline to Kafka [post:42]...",
  "sources": [{
    "postId": 42, "content": "We moved our order pipeline...", "score": 0.86,
    "authorUserId": 7, "authorName": "Asha", "degree": 2,
    "topics": ["kafka", "event streaming"], "authorTopics": ["kafka", "microservices"],
    "introducers": ["Ravi"], "likes": 3
  }]
}
```
`degree`: 0 = you, 1 = direct connection, 2 = friend-of-friend, `null` = outside your network.

### `GET /api/v1/ai/core/search?q=kafka migration`
Semantic search without LLM generation. **200** `GraphSource[]` (same shape as `sources` above)

### `GET /api/v1/ai/core/experts?q=system design`
```json
[{ "userId": 7, "name": "Asha", "degree": 2, "relevance": 1.94,
   "topics": ["kafka", "system design"], "introducers": ["Ravi"], "postIds": [42, 51] }]
```

### `GET /api/v1/ai/core/recommendations/people?limit=10`
```json
[{ "userId": 9, "name": "Meera", "mutualConnections": 2, "sharedTopics": ["spring boot"],
   "score": 5.0, "reason": "2 mutual connections; both post about spring boot" }]
```

### `GET /api/v1/ai/core/insights/trending-topics?limit=10`
`[{ "topic": "kafka", "posts": 4, "people": ["Asha", "Ravi"] }]`

### `GET /api/v1/ai/core/insights/my-interests`
`["spring boot", "microservices"]`

### `POST /api/v1/ai/core/admin/reindex`
Backfills embeddings and topics for posts stored while Gemini was unavailable. **200** `{ "indexed": 12, "failed": 0 }`

---

## Health

Each service: `GET http://<service>:<port>/<context-path>/actuator/health`. Through the gateway: `GET /actuator/health`.
