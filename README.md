# Nodely — Graph-Based Professional Network with GraphRAG

Nodely is a LinkedIn-style professional social network built as **event-driven Spring Boot microservices**.
The social graph lives in **Neo4j**, and an **AI service built on Spring AI + Google Gemini** turns that graph
into a **GraphRAG** knowledge base. Users can ask questions like *"Who in my network has worked with Kafka?"*
and get answers grounded in real posts, ranked by how close the authors are in their network.

```
"Who in my network can help me with Kafka?"
        │
        ▼
 Gemini embedding ──► Neo4j vector search (posts) ──► graph expansion
                                                      (author, topics, likes,
                                                       connection degree,
                                                       mutual connections)
        ▼
 Grounded prompt ──► Gemini ──► "Asha (2nd-degree, via Ravi) wrote about migrating
                                 to Kafka [post:42]; ask Ravi for an intro."
```

## Screenshots

| Feed with AI widgets | Expert discovery (graph-ranked) |
|---|---|
| ![Feed](docs/screenshots/feed.png) | ![Experts](docs/screenshots/experts.png) |

## Features

| Area | What it does |
|---|---|
| **Auth** | Signup / login with BCrypt + JWT; JWT validated once at the API Gateway, which forwards `X-User-Id` |
| **Posts** | Create posts with optional images, like / unlike, personalised feed from your connections |
| **Connections** | Neo4j graph: send / accept / reject requests, 1st-degree connections, pending requests |
| **Notifications** | Kafka-driven: notify connections of new posts and authors of likes |
| **Uploads** | Pluggable storage: local volume (default), Cloudinary or Google Cloud Storage |
| **GraphRAG (AI)** | Ask questions over the network, semantic search, find experts, "people you may know", trending topics |
| **Web app** | React 19 + TypeScript + Tailwind: feed, profiles, network, notifications, Ask AI chat with cited sources, Discover |

## Architecture

```mermaid
flowchart LR
    FE[React web app :5173] -->|REST + JWT| GW[API Gateway :8080]
    GW --> US[user-service]
    GW --> PS[posts-service]
    GW --> CS[connections-service]
    GW --> NS[notification-service]
    GW --> AI[ai-service<br/>Spring AI + Gemini]
    GW --> UP[uploader-service]
    PS -- Feign --> CS
    PS -- Feign --> UP
    US -- user_created --> K[(Kafka)]
    PS -- post_created / post_liked / post_published --> K
    K --> CS
    K --> NS
    K --> AI
    US --> PG[(PostgreSQL)]
    PS --> PG
    NS --> PG
    CS --> NEO[(Neo4j<br/>graph + vector index)]
    AI --> NEO
    AI --> GEM[Google Gemini]
    EU[Eureka discovery] -.- GW & US & PS & CS & NS & AI & UP
```

| Service | Port | Context path | Storage | Responsibility |
|---|---|---|---|---|
| `discovery-server` | 8761 | `/` | — | Eureka service registry |
| `api-gateway` | 8080 | `/` | — | Routing, JWT auth, CORS |
| `user-service` | 9020 | `/users` | PostgreSQL | Signup, login, JWT issue, profiles |
| `posts-service` | 9010 | `/posts` | PostgreSQL | Posts, likes, feed, events |
| `connections-service` | 9030 | `/connections` | Neo4j | Social graph |
| `notification-service` | 9040 | `/notifications` | PostgreSQL | Notifications from Kafka events |
| `uploader-service` | 9050 | `/uploads` | Local / Cloudinary / GCS | Image uploads |
| `ai-service` | 9060 | `/ai` | Neo4j | GraphRAG with Spring AI + Gemini |

## Tech stack

Java 21 · Spring Boot 3 · Spring Cloud Gateway · Netflix Eureka · OpenFeign · Spring Data JPA · Spring Data Neo4j ·
**Spring AI 1.1 (Google GenAI / Gemini)** · Apache Kafka (KRaft) · PostgreSQL 16 · Neo4j 5 (vector index) ·
JWT (jjwt) · React 19 · TypeScript · Vite · Tailwind CSS · TanStack Query · Docker / Docker Compose · Kubernetes

## Quick start

Prerequisites: Docker Desktop with at least 6 GB of memory, and a free Gemini API key from
[Google AI Studio](https://aistudio.google.com/apikey).

```bash
git clone https://github.com/<you>/Nodely.git
cd Nodely
cp .env.example .env          # set GEMINI_API_KEY and JWT_SECRET
docker compose up -d --build  # first build takes a few minutes
docker compose ps             # wait until every service is "healthy"
```

| URL | What |
|---|---|
| http://localhost:5173 | **Web app** |
| http://localhost:8080 | API Gateway (all REST APIs) |
| http://localhost:8761 | Eureka dashboard |
| http://localhost:7474 | Neo4j Browser (user `neo4j`, password from `.env`) |

### Try it

```bash
# sign up and log in
curl -X POST localhost:8080/api/v1/users/auth/signup -H "Content-Type: application/json" \
     -d '{"name":"Asha","email":"asha@example.com","password":"secret123"}'
TOKEN=$(curl -s -X POST localhost:8080/api/v1/users/auth/login -H "Content-Type: application/json" \
     -d '{"email":"asha@example.com","password":"secret123"}')

# create a post (indexed into the knowledge graph via Kafka)
curl -X POST localhost:8080/api/v1/posts/core -H "Authorization: Bearer $TOKEN" \
     -F 'post={"content":"We moved our order pipeline from REST calls to Kafka event streaming"};type=application/json'

# ask the network
curl -X POST localhost:8080/api/v1/ai/core/ask -H "Authorization: Bearer $TOKEN" \
     -H "Content-Type: application/json" -d '{"question":"Who knows about event streaming?"}'
```

## Documentation

| Doc | Contents |
|---|---|
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Services, communication, Kafka events, data model, security |
| [docs/GRAPHRAG.md](docs/GRAPHRAG.md) | How the Spring AI GraphRAG pipeline works, graph schema, Cypher, tuning |
| [docs/API.md](docs/API.md) | Complete REST API reference with examples |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Local, cloud VM and Kubernetes deployment; configuration reference |
| [docs/FRONTEND_GUIDE.md](docs/FRONTEND_GUIDE.md) | How the React frontend is built (architecture, API layer, pages) |
| [frontend/README.md](frontend/README.md) | Running the web app in development |

## Project layout

```
.
├── APIGateway/             Spring Cloud Gateway + JWT filter
├── DiscoverServer/         Eureka server
├── userService/            auth & profiles (PostgreSQL)
├── postsService/           posts, likes, feed (PostgreSQL)
├── ConnectionsService/     social graph (Neo4j)
├── notification-service/   notifications (PostgreSQL)
├── uploader-service/       file storage (local / Cloudinary / GCS)
├── ai-service/             GraphRAG (Spring AI + Gemini + Neo4j)
├── frontend/               React + TypeScript web app (Vite, Tailwind)
├── deploy/                 infra bootstrap (Postgres init script)
├── k8s/                    Kubernetes manifests
├── docs/                   documentation
├── Dockerfile              shared multi-stage build for all services
└── docker-compose.yml      full stack
```
