# Nodely Web App

React 19 + TypeScript + Vite + Tailwind CSS frontend for Nodely.

## Run

**With the whole stack (Docker):** from the repository root run `docker compose up -d --build`, then open http://localhost:5173.

**In development (hot reload):** the backend must be running.
```bash
cd frontend
cp .env.example .env.local      # point VITE_API_BASE_URL at the API Gateway
npm install
npm run dev                     # http://localhost:5173
```

| Script | What it does |
|---|---|
| `npm run dev` | Vite dev server with hot reload |
| `npm run typecheck` | TypeScript check |
| `npm run build` | Typecheck + production build into `dist/` |
| `npm run preview` | Serve the production build locally |

> Open the app at `http://localhost:5173`, not `127.0.0.1`. The API Gateway's CORS allowlist uses `localhost`.

## Structure

```
src/
├── api/            axios client (JWT + 401 handling), typed endpoints, DTO types
├── auth/           AuthContext (JWT decode → user id), ProtectedRoute
├── hooks/          cached profile / connections queries, liked-posts memory
├── components/     Layout (navbar), PostCard, PostComposer, ConnectButton, AI widgets, UI kit
├── lib/format.ts   relative time, initials, degree labels, citation linkifier
└── pages/          Login/Signup, Feed, Profile, Network, Notifications, Ask AI, Discover
```

## Pages

| Route | Page | Backend |
|---|---|---|
| `/login`, `/signup` | Auth (signup logs you in automatically) | user-service |
| `/` | Feed: composer with image upload, posts, likes, profile summary + interests, People you may know, Trending in your network | posts, ai |
| `/profile/:id` | Profile header, connect / accept / connected state, activity | users, posts, connections |
| `/network` | Connections, invitations (accept / ignore), people search | connections, users |
| `/notifications` | Notifications with unread badge in the navbar | notification-service |
| `/ask` | GraphRAG chat: markdown answers, clickable `[post:id]` citations, source cards with degree badges and match score | ai-service |
| `/discover` | Semantic post search and expert ranking (`?q=...&mode=experts`) | ai-service |

## Notes

- The JWT's `sub` claim is the user id. It's decoded client-side, since there's no `/me` endpoint.
- The backend doesn't return a "liked by me" flag, so liked post ids are kept per user in `localStorage` and reconciled when the API answers "already liked".
- Pages are lazy-loaded; the markdown renderer only loads with the Ask AI page.
- The production image is a multi-stage build (Node → nginx) with an SPA fallback. `VITE_API_BASE_URL` is baked in at build time.
