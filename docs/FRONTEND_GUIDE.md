# Frontend Guide — Building the Nodely Web App

> **The finished web app is implemented in [`frontend/`](../frontend).** This guide explains how it's built and the decisions behind it. Read it alongside the code.

This guide walks you through building a React frontend for the Nodely backend, from an empty folder to a deployed app. The backend is complete; every screen below maps to endpoints in [API.md](API.md).

## 1. Stack

| Concern | Choice | Why |
|---|---|---|
| Build tool | **Vite** + **React 18** + **TypeScript** | Fast dev server; typed API contracts |
| Routing | **React Router v6** | Standard |
| Server state | **TanStack Query** | Caching, refetching, loading and error states |
| HTTP | **axios** | Interceptors for the JWT and 401 handling |
| Styling | **Tailwind CSS** (+ optional shadcn/ui) | Fast, consistent UI |
| Forms | **react-hook-form** + **zod** | Validation |
| Graph viz (optional) | **react-force-graph-2d** | Show your network as a graph |
| Markdown | **react-markdown** | Render AI answers |

```bash
npm create vite@latest nodely-web -- --template react-ts
cd nodely-web
npm i react-router-dom @tanstack/react-query axios react-hook-form zod @hookform/resolvers jwt-decode react-markdown
npm i -D tailwindcss @tailwindcss/vite
```

`vite.config.ts`:
```ts
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({ plugins: [react(), tailwindcss()], server: { port: 5173 } })
```
`src/index.css`: `@import "tailwindcss";`

`.env.local`:
```
VITE_API_BASE_URL=http://localhost:8080/api/v1
```

> The backend already allows CORS from `http://localhost:5173` and `http://localhost:3000`. For a deployed frontend, add its origin to `CORS_ALLOWED_ORIGINS` in the backend `.env`.

## 2. Folder structure

```
src/
├── api/
│   ├── client.ts          axios instance + interceptors
│   ├── types.ts           DTO types
│   ├── auth.ts users.ts posts.ts connections.ts notifications.ts ai.ts
├── auth/
│   ├── AuthContext.tsx    token + current user id
│   └── ProtectedRoute.tsx
├── components/            Navbar, PostCard, PostComposer, PersonCard, AiAnswer, ...
├── pages/
│   ├── LoginPage.tsx SignupPage.tsx
│   ├── FeedPage.tsx ProfilePage.tsx NetworkPage.tsx
│   ├── NotificationsPage.tsx
│   └── AskAiPage.tsx DiscoverPage.tsx
├── App.tsx  main.tsx
```

## 3. API layer

### `src/api/types.ts`
```ts
export interface UserDto { id: number; name: string; email: string }
export interface Profile { id: number; name: string }
export interface PostDto { id: number; content: string; imageUrl?: string | null; userId: number; createdAt: string }
export interface Person { id: number; userId: number; name: string }
export interface Notification { id: number; userId: number; message: string; createdAt: string }

export interface GraphSource {
  postId: number; content: string; score: number;
  authorUserId: number; authorName: string;
  degree: 0 | 1 | 2 | null;            // 0 = you, 1 = direct, 2 = friend-of-friend
  topics: string[]; authorTopics: string[]; introducers: string[]; likes: number;
}
export interface AskResponse { answer: string; sources: GraphSource[] }
export interface Expert { userId: number; name: string; degree: number | null; relevance: number;
  topics: string[]; introducers: string[]; postIds: number[] }
export interface PersonRecommendation { userId: number; name: string; mutualConnections: number;
  sharedTopics: string[]; score: number; reason: string }
export interface TopicInsight { topic: string; posts: number; people: string[] }
export interface ApiError { error?: string; detail?: string; title?: string }
```

### `src/api/client.ts`
```ts
import axios from 'axios'

export const TOKEN_KEY = 'nodely_token'

export const api = axios.create({ baseURL: import.meta.env.VITE_API_BASE_URL })

api.interceptors.request.use(config => {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  res => res,
  err => {
    if (err.response?.status === 401) {
      localStorage.removeItem(TOKEN_KEY)
      window.location.href = '/login'
    }
    return Promise.reject(err)
  },
)

/** Backend errors come as {error} (core services) or {detail} (AI service). */
export function errorMessage(err: unknown): string {
  const data = (err as any)?.response?.data
  return data?.error ?? data?.detail ?? (err as Error)?.message ?? 'Something went wrong'
}
```

### `src/api/auth.ts`
```ts
import { api } from './client'
import type { UserDto } from './types'

export const signup = (body: { name: string; email: string; password: string }) =>
  api.post<UserDto>('/users/auth/signup', body).then(r => r.data)

// login returns the raw JWT string (text/plain), not JSON
export const login = (body: { email: string; password: string }) =>
  api.post<string>('/users/auth/login', body, { responseType: 'text' }).then(r => r.data)
```

### `src/api/posts.ts`: multipart upload (important)
```ts
import { api } from './client'
import type { PostDto } from './types'

export const getFeed = () => api.get<PostDto[]>('/posts/core/feed').then(r => r.data)
export const getUserPosts = (userId: number) =>
  api.get<PostDto[]>(`/posts/core/users/${userId}/allPosts`).then(r => r.data)
export const likePost = (postId: number) => api.post(`/posts/likes/${postId}`)
export const unlikePost = (postId: number) => api.delete(`/posts/likes/${postId}`)

export function createPost(content: string, file?: File) {
  const form = new FormData()
  // the "post" part MUST be sent as application/json
  form.append('post', new Blob([JSON.stringify({ content })], { type: 'application/json' }))
  if (file) form.append('file', file)
  return api.post<PostDto>('/posts/core', form).then(r => r.data) // axios sets the multipart boundary
}
```

### `src/api/connections.ts`, `users.ts`, `notifications.ts`
```ts
export const getConnections = (userId: number) =>
  api.get<Person[]>(`/connections/core/${userId}/first-degree`).then(r => r.data)
export const getIncomingRequests = () => api.get<Person[]>('/connections/core/requests').then(r => r.data)
export const sendRequest = (userId: number) => api.post(`/connections/core/request/${userId}`)
export const acceptRequest = (userId: number) => api.post(`/connections/core/accept/${userId}`)
export const rejectRequest = (userId: number) => api.post(`/connections/core/reject/${userId}`)

export const getProfile = (id: number) => api.get<Profile>(`/users/profile/${id}`).then(r => r.data)
export const searchUsers = (name: string) =>
  api.get<Profile[]>('/users/profile/search', { params: { name } }).then(r => r.data)

export const getNotifications = () => api.get<Notification[]>('/notifications/core').then(r => r.data)
```

### `src/api/ai.ts`
```ts
export const ask = (question: string) => api.post<AskResponse>('/ai/core/ask', { question }).then(r => r.data)
export const semanticSearch = (q: string) => api.get<GraphSource[]>('/ai/core/search', { params: { q } }).then(r => r.data)
export const findExperts = (q: string) => api.get<Expert[]>('/ai/core/experts', { params: { q } }).then(r => r.data)
export const peopleYouMayKnow = () => api.get<PersonRecommendation[]>('/ai/core/recommendations/people').then(r => r.data)
export const trendingTopics = () => api.get<TopicInsight[]>('/ai/core/insights/trending-topics').then(r => r.data)
export const myInterests = () => api.get<string[]>('/ai/core/insights/my-interests').then(r => r.data)
```

## 4. Authentication

The JWT's `sub` claim is the user id. Decode it client-side to know who is logged in; there's no `/me` endpoint.

### `src/auth/AuthContext.tsx`
```tsx
import { createContext, useContext, useState, type ReactNode } from 'react'
import { jwtDecode } from 'jwt-decode'
import { TOKEN_KEY } from '../api/client'

interface Claims { sub: string; email: string; exp: number }
interface AuthState { token: string | null; userId: number | null; email: string | null;
  signIn: (t: string) => void; signOut: () => void }

const AuthContext = createContext<AuthState>(null!)

function decode(token: string | null) {
  if (!token) return null
  try {
    const c = jwtDecode<Claims>(token)
    return c.exp * 1000 > Date.now() ? c : null
  } catch { return null }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState(() => {
    const t = localStorage.getItem(TOKEN_KEY)
    return decode(t) ? t : null
  })
  const claims = decode(token)
  const signIn = (t: string) => { localStorage.setItem(TOKEN_KEY, t); setToken(t) }
  const signOut = () => { localStorage.removeItem(TOKEN_KEY); setToken(null) }
  return (
    <AuthContext.Provider value={{ token, userId: claims ? Number(claims.sub) : null,
      email: claims?.email ?? null, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}
export const useAuth = () => useContext(AuthContext)
```

### `src/auth/ProtectedRoute.tsx`
```tsx
import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from './AuthContext'
export default function ProtectedRoute() {
  return useAuth().token ? <Outlet /> : <Navigate to="/login" replace />
}
```

### `src/App.tsx`
```tsx
const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } })

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route element={<ProtectedRoute />}>
              <Route element={<Layout />}>            {/* Navbar + <Outlet/> */}
                <Route path="/" element={<FeedPage />} />
                <Route path="/profile/:userId" element={<ProfilePage />} />
                <Route path="/network" element={<NetworkPage />} />
                <Route path="/notifications" element={<NotificationsPage />} />
                <Route path="/ask" element={<AskAiPage />} />
                <Route path="/discover" element={<DiscoverPage />} />
              </Route>
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  )
}
```

Login flow: `const token = await login(values); signIn(token); navigate('/')`. Signup flow: call `signup` and then `login` automatically.

## 5. Pages and the endpoints they use

| Page | Components | Endpoints |
|---|---|---|
| **Login / Signup** | form with zod validation | `POST /users/auth/login`, `/signup` |
| **Feed** `/` | `PostComposer`, `PostCard` list, right sidebar with "People you may know" and "Trending in your network" | `GET /posts/core/feed`, `POST /posts/core`, like/unlike, `GET /ai/core/recommendations/people`, `GET /ai/core/insights/trending-topics` |
| **Profile** `/profile/:id` | header (name, Connect button), interests chips, user's posts | `GET /users/profile/{id}`, `GET /posts/core/users/{id}/allPosts`, `POST /connections/core/request/{id}` |
| **Network** `/network` | tabs: Connections, Requests (Accept/Reject), Search people; optional graph view | `GET /connections/core/{me}/first-degree`, `GET /connections/core/requests`, accept/reject, `GET /users/profile/search` |
| **Notifications** | list, poll every 30 s | `GET /notifications/core` |
| **Ask AI** `/ask` | chat UI, answer as markdown, source cards | `POST /ai/core/ask` |
| **Discover** `/discover` | tabs: Semantic search, Find experts | `GET /ai/core/search`, `GET /ai/core/experts` |

### Showing author names
`PostDto` only has `userId`. Write a small cached hook so each profile is fetched once:
```ts
export const useProfile = (id: number) =>
  useQuery({ queryKey: ['profile', id], queryFn: () => getProfile(id), staleTime: Infinity })
```

### Feed: create a post with optimistic refresh
```tsx
const qc = useQueryClient()
const create = useMutation({
  mutationFn: ({ content, file }: { content: string; file?: File }) => createPost(content, file),
  onSuccess: () => qc.invalidateQueries({ queryKey: ['feed'] }),
})
```

### Likes
The backend has no "liked by me" flag. Keep liked post ids in local state, and if like returns 400 ("cannot like again"), treat the post as liked and switch the button to Unlike.

### Notifications badge
```ts
useQuery({ queryKey: ['notifications'], queryFn: getNotifications, refetchInterval: 30_000 })
```

## 6. The AI experience (the showcase)

### Ask AI page
* A chat-like layout: question input at the bottom, conversation above (keep the history in component state).
* Render `answer` with `react-markdown`. Replace `[post:42]` with links:
  ```ts
  const linkify = (md: string) => md.replace(/\[post:(\d+)\]/g, '[post $1](#post-$1)')
  ```
* Below each answer, render **source cards** from `sources`: author name (links to the profile), a degree badge, a content snippet, topic chips, and a relevance bar (`score`).
* Degree badges: `0` "You", `1` "1st", `2` "2nd · via {introducers[0]}", `null` "Outside network". When the degree is 2 and the author isn't connected yet, show a **Connect** button.
* Show a skeleton while loading; generation takes 2-6 s.
* On **503**, show "AI is not configured on the server" (`errorMessage(err)` gives the detail).
* Suggested starter prompts as chips: "Who in my network knows Kafka?", "Summarise what my connections post about", "Who could help me prepare for a system design interview?"

### Discover page
* **Semantic search**: a debounced input (400 ms) calling `/ai/core/search`; results as post cards with a similarity %.
* **Find experts**: an input calling `/ai/core/experts`; person cards with relevance, topics, degree, and "Ask {introducer} for an intro".

### Feed sidebar widgets
* **People you may know**: `PersonRecommendation.reason` is already human-readable ("2 mutual connections; both post about kafka").
* **Trending in your network**: topic chips with post counts. Clicking one goes to `/discover?q=<topic>`.
* **Your interests**: chips from `/ai/core/insights/my-interests` on the profile page.

### Optional: network graph view
Build nodes and links from your connections, plus each connection's connections, with `react-force-graph-2d`:
```tsx
<ForceGraph2D graphData={{ nodes, links }} nodeLabel="name"
  nodeColor={n => n.id === me ? '#2563eb' : n.degree === 1 ? '#16a34a' : '#9ca3af'}
  onNodeClick={n => navigate(`/profile/${n.id}`)} />
```

## 7. UX checklist

- [ ] Every query has loading, empty and error states
- [ ] Use `errorMessage()` for toasts (core services send `error`, the AI service sends `detail`)
- [ ] Logout clears the token and the query cache (`queryClient.clear()`)
- [ ] Image preview before upload; reject files over 10 MB on the client
- [ ] Format dates as relative time (`Intl.RelativeTimeFormat`)
- [ ] Responsive layout: 3 columns on desktop (profile · feed · widgets), 1 column on mobile
- [ ] Accessible: labelled inputs, focus states, alt text on images

## 8. Deploy the frontend

**Vercel or Netlify**
1. Push `nodely-web` to GitHub and import it in Vercel.
2. Set the env var `VITE_API_BASE_URL=https://<your-api-domain>/api/v1`.
3. Add a SPA fallback. For Vercel, `vercel.json`:
   ```json
   { "rewrites": [{ "source": "/(.*)", "destination": "/" }] }
   ```
4. In the backend `.env`, set `CORS_ALLOWED_ORIGINS=https://<your-app>.vercel.app` and run `docker compose up -d api-gateway`.

> If the backend runs over plain HTTP on a VM, browsers block calls from an HTTPS frontend (mixed content). Put HTTPS in front of the gateway (see DEPLOYMENT.md, Caddy).

**Or serve it with Docker** next to the backend:
```dockerfile
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ARG VITE_API_BASE_URL
RUN npm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
RUN printf 'server { listen 80; location / { root /usr/share/nginx/html; try_files $uri /index.html; } }' \
    > /etc/nginx/conf.d/default.conf
```

## 9. Suggested build order

1. API client, auth context, login and signup pages
2. Layout and navbar, then the feed (list, composer, likes)
3. Profiles and author name hook
4. Network page (connections, requests, search)
5. Notifications
6. Ask AI page with source cards
7. Discover page and feed widgets
8. Polish, responsive layout, deploy
