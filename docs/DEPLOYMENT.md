# Deployment Guide

Three ways to run Nodely:

| Option | Use for | Effort |
|---|---|---|
| A. Docker Compose (local) | Development and demos | 1 command |
| B. Docker Compose on a cloud VM | A public demo URL for your resume or portfolio | ~20 min |
| C. Kubernetes | Production-style deployment (GKE, EKS, AKS, Docker Desktop) | ~1 h |

---

## Configuration reference (`.env`)

| Variable | Required | Default | Used by |
|---|---|---|---|
| `GEMINI_API_KEY` | for AI features | — | ai-service |
| `GEMINI_CHAT_MODEL` | | `gemini-2.5-flash` | ai-service |
| `GEMINI_EMBEDDING_MODEL` | | `gemini-embedding-001` | ai-service |
| `JWT_SECRET` | **yes** | — | api-gateway, user-service (must match) |
| `POSTGRES_PASSWORD` | | `nodely-postgres` | postgres, user/posts/notification |
| `NEO4J_PASSWORD` | | `nodely-neo4j` (8+ chars) | neo4j, connections, ai |
| `GATEWAY_PORT` | | `8080` | host port of the API Gateway (change if 8080 is in use, e.g. by Tomcat) |
| `CORS_ALLOWED_ORIGINS` | | `http://localhost:5173,http://localhost:3000` | api-gateway |
| `UPLOADER_PROVIDER` | | `local` | uploader-service (`local`, `cloudinary`, `gcs`) |
| `UPLOADER_PUBLIC_BASE_URL` | | `http://localhost:8080/api/v1/uploads/file` | uploader-service |
| `CLOUDINARY_*` | if provider = cloudinary | — | uploader-service |
| `GCS_BUCKET_NAME`, `GCS_SERVICE_ACCOUNT_JSON` | if provider = gcs | — | uploader-service |

Generate a strong JWT secret:
```bash
openssl rand -base64 48
```

---

## A. Docker Compose (local)

Requirements: Docker Desktop with **6 GB or more** of memory (Settings → Resources).

```bash
cp .env.example .env            # set GEMINI_API_KEY and JWT_SECRET
docker compose up -d --build
docker compose ps               # all services "healthy" after ~2-3 min
docker compose logs -f ai-service
```

| Endpoint | URL |
|---|---|
| API Gateway | http://localhost:8080 |
| Eureka | http://localhost:8761 |
| Neo4j Browser | http://localhost:7474 |
| Kafka (from host) | localhost:29092 |

Useful commands:
```bash
docker compose up -d --build ai-service   # rebuild one service
docker compose stop                       # stop (keeps data)
docker compose down -v                    # remove everything including data
```

**Run one service from your IDE** against the dockerised infrastructure: stop that container, then start the service with `KAFKA_BOOTSTRAP_SERVERS=localhost:29092`, `EUREKA_URL=http://localhost:8761/eureka`, and `NEO4J_URI=bolt://localhost:7687` or a Postgres URL. Postgres isn't exposed by default; add `ports: ["5432:5432"]` to the `postgres` service if you need it.

---

## B. Public demo on a cloud VM

Any Linux VM with **4 vCPU / 8 GB RAM** works: AWS EC2 `t3.large`, GCP `e2-standard-2` with 8 GB, Azure `B2ms`, DigitalOcean, Hetzner `CX32`, or Oracle Cloud's free Ampere A1 (4 OCPU / 24 GB, free tier). All images are multi-arch base images, so ARM works too.

```bash
# 1. on the VM (Ubuntu 22.04/24.04)
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER && newgrp docker

# 2. get the code
git clone https://github.com/<you>/Nodely.git && cd Nodely
cp .env.example .env && nano .env
#   GEMINI_API_KEY=...
#   JWT_SECRET=<openssl rand -base64 48>
#   UPLOADER_PUBLIC_BASE_URL=http://<VM_PUBLIC_IP>:8080/api/v1/uploads/file
#   CORS_ALLOWED_ORIGINS=https://<your-frontend-domain>

# 3. start
docker compose up -d --build
```

4. Open **port 8080** in the VM's firewall or security group. Keep 7474, 7687, 8761 and 29092 **closed** to the public; use an SSH tunnel to reach them (`ssh -L 7474:localhost:7474 user@vm`).
5. Optional HTTPS: point a domain at the VM and put Caddy in front:
   ```bash
   docker run -d --name caddy --network host caddy:2 \
     caddy reverse-proxy --from api.yourdomain.com --to localhost:8080
   ```
6. Deploy the frontend to Vercel or Netlify with `VITE_API_BASE_URL=https://api.yourdomain.com`. See [FRONTEND_GUIDE.md](FRONTEND_GUIDE.md).

---

## C. Kubernetes

The manifests in `k8s/` use the `k8s` Spring profile, which turns off Eureka and routes through Kubernetes Services.

```bash
# 1. build and push images (replace <dockerhub-user>)
export DOCKER_USER=<dockerhub-user>
for s in APIGateway:api-gateway userService:user-service postsService:posts-service \
         ConnectionsService:connections-service notification-service:notification-service \
         uploader-service:uploader-service ai-service:ai-service; do
  dir=${s%%:*}; name=${s##*:}
  docker build --build-arg SERVICE=$dir -t $DOCKER_USER/nodely-$name:latest .
  docker push $DOCKER_USER/nodely-$name:latest
done

# 2. secrets (never commit real values)
kubectl create secret generic nodely-secrets \
  --from-literal=JWT_SECRET="$(openssl rand -base64 48)" \
  --from-literal=POSTGRES_PASSWORD=<pw> --from-literal=NEO4J_PASSWORD=<pw8+> \
  --from-literal=GEMINI_API_KEY=<key> \
  --from-literal=CLOUDINARY_CLOUD_NAME=<name> --from-literal=CLOUDINARY_API_KEY=<key> \
  --from-literal=CLOUDINARY_API_SECRET=<secret>

# 3. deploy (manifests reference ${DOCKER_USER}, so substitute it)
for f in k8s/*.yml; do envsubst < $f | kubectl apply -f -; done
kubectl get pods -w
```

Notes:
* In Kubernetes the uploader uses **Cloudinary**, because pods have no shared disk. Set the Cloudinary secrets, or change `UPLOADER_PROVIDER` to `gcs`.
* `k8s/ingress.yml` targets GKE (`gce` ingress class). On other clusters, change the class (e.g. `nginx`).
* The `*-db.yml` StatefulSets use `storageClassName: standard-rwo` (GKE). On Docker Desktop or minikube, remove that line or use `hostpath` or `standard`.
* Locally, `kubectl port-forward svc/api-gateway 8080:80`.

---

## Troubleshooting

| Symptom | Fix |
|---|---|
| AI endpoints return **503** | Set `GEMINI_API_KEY` in `.env`, then `docker compose up -d ai-service`, then `POST /api/v1/ai/core/admin/reindex` |
| `ports are not available ... 8080` | Another program uses 8080. Set `GATEWAY_PORT=8088` (and `UPLOADER_PUBLIC_BASE_URL`) in `.env` |
| Gateway returns **503 / 500** right after startup | Services are still registering with Eureka (~30 s). Wait and retry. |
| **401** on every request | Missing `Bearer ` prefix, expired token (100 min), or `JWT_SECRET` differs between gateway and user-service |
| Containers restart with exit code 137 | Not enough memory. Give Docker 6-8 GB. |
| AI search returns nothing | The question isn't similar enough. Lower `GRAPHRAG_MIN_SCORE` (e.g. 0.45). |
| Changed `EMBEDDING_DIMENSIONS` | Run `DROP INDEX post_embedding_index` in Neo4j, `MATCH (p:Post) REMOVE p.embedding`, restart ai-service, then reindex |
