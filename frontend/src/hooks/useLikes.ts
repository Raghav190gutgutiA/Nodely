import { useCallback, useState } from 'react'
import { useMe } from '../auth/AuthContext'

/**
 * The backend has no "liked by me" flag, so liked post ids are remembered per user in localStorage.
 * A 400 "already liked" from the API is reconciled by marking the post as liked.
 */
export function useLikes() {
  const me = useMe()
  const key = `nodely_likes_${me}`
  const [liked, setLiked] = useState<Set<number>>(
    () => new Set<number>(JSON.parse(localStorage.getItem(key) ?? '[]') as number[]),
  )

  const setLikedState = useCallback(
    (postId: number, value: boolean) => {
      setLiked(prev => {
        const next = new Set(prev)
        if (value) next.add(postId)
        else next.delete(postId)
        localStorage.setItem(key, JSON.stringify([...next]))
        return next
      })
    },
    [key],
  )

  return { isLiked: (postId: number) => liked.has(postId), setLikedState }
}
