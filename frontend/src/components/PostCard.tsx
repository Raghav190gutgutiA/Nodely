import { useMutation } from '@tanstack/react-query'
import { Heart } from 'lucide-react'
import { useState } from 'react'
import { errorMessage } from '../api/client'
import { likePost, unlikePost } from '../api/endpoints'
import type { PostDto } from '../api/types'
import { useMe } from '../auth/AuthContext'
import { useLikes } from '../hooks/useLikes'
import { timeAgo } from '../lib/format'
import { UserBadge } from './ui'

export default function PostCard({ post }: { post: PostDto }) {
  const me = useMe()
  const { isLiked, setLikedState } = useLikes()
  const liked = isLiked(post.id)
  const [error, setError] = useState<string | null>(null)

  const toggle = useMutation({
    mutationFn: () => (liked ? unlikePost(post.id) : likePost(post.id)),
    onMutate: () => setError(null),
    onSuccess: () => setLikedState(post.id, !liked),
    onError: err => {
      const msg = errorMessage(err).toLowerCase()
      // Reconcile with server state when local memory is out of date
      if (msg.includes('cannot like the post again')) setLikedState(post.id, true)
      else if (msg.includes('not liked')) setLikedState(post.id, false)
      else setError(errorMessage(err))
    },
  })

  return (
    <article id={`post-${post.id}`} className="card scroll-mt-24 p-4">
      <UserBadge userId={post.userId} subtitle={timeAgo(post.createdAt)} />
      <p className="mt-3 whitespace-pre-wrap text-[15px] leading-relaxed text-slate-800">{post.content}</p>
      {post.imageUrl && (
        <img src={post.imageUrl} alt="" loading="lazy" className="mt-3 max-h-[480px] w-full rounded-lg border border-slate-100 object-cover" />
      )}
      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2">
        {post.userId === me ? (
          <span className="text-xs text-slate-400">Your post</span>
        ) : (
          <button
            className={`btn-ghost px-3 ${liked ? 'text-rose-600' : ''}`}
            disabled={toggle.isPending}
            onClick={() => toggle.mutate()}
          >
            <Heart className={`h-4 w-4 ${liked ? 'fill-rose-500 text-rose-500' : ''}`} />
            {liked ? 'Liked' : 'Like'}
          </button>
        )}
        {error && <span className="text-xs text-rose-600">{error}</span>}
        <span className="text-xs text-slate-400">#{post.id}</span>
      </div>
    </article>
  )
}
