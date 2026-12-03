import { api } from './client'
import type {
  AskResponse, Expert, GraphSource, Notification, Person, PersonRecommendation,
  PostDto, Profile, TopicInsight, UserDto,
} from './types'

const data = <T,>(p: Promise<{ data: T }>) => p.then(r => r.data)

// ---- auth & users (public) ----
export const signup = (body: { name: string; email: string; password: string }) =>
  data(api.post<UserDto>('/users/auth/signup', body))

/** Returns the raw JWT string (text/plain). */
export const login = (body: { email: string; password: string }) =>
  data(api.post<string>('/users/auth/login', body, { responseType: 'text' }))

export const getProfile = (id: number) => data(api.get<Profile>(`/users/profile/${id}`))
export const searchUsers = (name: string) =>
  data(api.get<Profile[]>('/users/profile/search', { params: { name } }))

// ---- posts ----
export const getFeed = () => data(api.get<PostDto[]>('/posts/core/feed'))
export const getPost = (id: number) => data(api.get<PostDto>(`/posts/core/${id}`))
export const getUserPosts = (userId: number) =>
  data(api.get<PostDto[]>(`/posts/core/users/${userId}/allPosts`))
export const likePost = (postId: number) => api.post(`/posts/likes/${postId}`)
export const unlikePost = (postId: number) => api.delete(`/posts/likes/${postId}`)

export function createPost(content: string, file?: File | null) {
  const form = new FormData()
  // The "post" part MUST be sent as application/json
  form.append('post', new Blob([JSON.stringify({ content })], { type: 'application/json' }))
  if (file) form.append('file', file)
  return data(api.post<PostDto>('/posts/core', form))
}

// ---- connections ----
export const getConnections = (userId: number) =>
  data(api.get<Person[]>(`/connections/core/${userId}/first-degree`))
export const getIncomingRequests = () => data(api.get<Person[]>('/connections/core/requests'))
export const sendRequest = (userId: number) => api.post(`/connections/core/request/${userId}`)
export const acceptRequest = (userId: number) => api.post(`/connections/core/accept/${userId}`)
export const rejectRequest = (userId: number) => api.post(`/connections/core/reject/${userId}`)

// ---- notifications ----
export const getNotifications = () => data(api.get<Notification[]>('/notifications/core'))

// ---- AI / GraphRAG ----
export const ask = (question: string) => data(api.post<AskResponse>('/ai/core/ask', { question }))
export const semanticSearch = (q: string) =>
  data(api.get<GraphSource[]>('/ai/core/search', { params: { q } }))
export const findExperts = (q: string) => data(api.get<Expert[]>('/ai/core/experts', { params: { q } }))
export const peopleYouMayKnow = (limit = 8) =>
  data(api.get<PersonRecommendation[]>('/ai/core/recommendations/people', { params: { limit } }))
export const trendingTopics = (limit = 8) =>
  data(api.get<TopicInsight[]>('/ai/core/insights/trending-topics', { params: { limit } }))
export const myInterests = () => data(api.get<string[]>('/ai/core/insights/my-interests'))
