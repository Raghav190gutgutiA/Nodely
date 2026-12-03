export interface UserDto { id: number; name: string; email: string }
export interface Profile { id: number; name: string }
export interface PostDto { id: number; content: string; imageUrl?: string | null; userId: number; createdAt: string }
export interface Person { id: number; userId: number; name: string }
export interface Notification { id: number; userId: number; message: string; createdAt: string }

/** 0 = you, 1 = direct connection, 2 = friend-of-friend, null = outside network */
export type Degree = 0 | 1 | 2 | null

export interface GraphSource {
  postId: number
  content: string
  score: number
  authorUserId: number
  authorName: string
  degree: Degree
  topics: string[]
  authorTopics: string[]
  introducers: string[]
  likes: number
}
export interface AskResponse { answer: string; sources: GraphSource[] }
export interface Expert {
  userId: number; name: string; degree: Degree; relevance: number
  topics: string[]; introducers: string[]; postIds: number[]
}
export interface PersonRecommendation {
  userId: number; name: string; mutualConnections: number
  sharedTopics: string[]; score: number; reason: string
}
export interface TopicInsight { topic: string; posts: number; people: string[] }
