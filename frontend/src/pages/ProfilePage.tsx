import { useQuery } from '@tanstack/react-query'
import { FileText } from 'lucide-react'
import { useParams } from 'react-router-dom'
import { errorMessage } from '../api/client'
import { getUserPosts, myInterests } from '../api/endpoints'
import { useMe } from '../auth/AuthContext'
import ConnectButton from '../components/ConnectButton'
import PostCard from '../components/PostCard'
import PostComposer from '../components/PostComposer'
import { Avatar, EmptyState, ErrorBox, Spinner } from '../components/ui'
import { useConnections, useProfile } from '../hooks/queries'

export default function ProfilePage() {
  const me = useMe()
  const userId = Number(useParams().userId)
  const isMe = userId === me
  const { data: profile, isLoading, error } = useProfile(userId)
  const { data: posts, isLoading: postsLoading } = useQuery({
    queryKey: ['posts', userId],
    queryFn: () => getUserPosts(userId),
    enabled: Number.isFinite(userId),
  })
  const { data: connections } = useConnections(userId)
  const { data: interests } = useQuery({ queryKey: ['interests', me], queryFn: myInterests, enabled: isMe })

  if (!Number.isFinite(userId)) return <ErrorBox message="Invalid profile" />
  if (isLoading) return <Spinner />
  if (error) return <ErrorBox message={errorMessage(error)} />

  const sorted = [...(posts ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <section className="card overflow-hidden">
        <div className="h-28 bg-gradient-to-r from-indigo-600 via-violet-500 to-fuchsia-500" />
        <div className="px-6 pb-6">
          <div className="-mt-12 flex items-end justify-between">
            <div className="rounded-full ring-4 ring-white"><Avatar name={profile?.name} id={userId} size="xl" /></div>
            <ConnectButton userId={userId} />
          </div>
          <h1 className="mt-3 text-2xl font-bold text-slate-900">{profile?.name}</h1>
          <p className="text-sm text-slate-500">
            {connections?.length ?? 0} connection{connections?.length === 1 ? '' : 's'} · {posts?.length ?? 0} post{posts?.length === 1 ? '' : 's'}
          </p>
          {isMe && !!interests?.length && (
            <div className="mt-4">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Interests (from your activity)</div>
              <div className="flex flex-wrap gap-1.5">{interests.map(t => <span key={t} className="chip">{t}</span>)}</div>
            </div>
          )}
        </div>
      </section>

      {isMe && <PostComposer />}

      <h2 className="px-1 font-semibold text-slate-700">Activity</h2>
      {postsLoading && <Spinner />}
      {sorted.length === 0 && !postsLoading && (
        <div className="card"><EmptyState icon={<FileText className="h-10 w-10" />} title="No posts yet" /></div>
      )}
      {sorted.map(post => <PostCard key={post.id} post={post} />)}
    </div>
  )
}
