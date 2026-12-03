import { useQuery } from '@tanstack/react-query'
import { Newspaper } from 'lucide-react'
import { Link } from 'react-router-dom'
import { errorMessage } from '../api/client'
import { getFeed, myInterests } from '../api/endpoints'
import { useMe } from '../auth/AuthContext'
import { AskAiPromo, PeopleYouMayKnow, TrendingTopics } from '../components/AiWidgets'
import PostCard from '../components/PostCard'
import PostComposer from '../components/PostComposer'
import { Avatar, EmptyState, ErrorBox, Spinner } from '../components/ui'
import { useConnections, useProfile } from '../hooks/queries'

function ProfileSummary() {
  const me = useMe()
  const { data: profile } = useProfile(me)
  const { data: connections } = useConnections(me)
  const { data: interests } = useQuery({ queryKey: ['interests', me], queryFn: myInterests })
  return (
    <section className="card overflow-hidden">
      <div className="h-16 bg-gradient-to-r from-indigo-500 to-violet-500" />
      <div className="-mt-8 px-4 pb-4">
        <div className="rounded-full ring-4 ring-white inline-block"><Avatar name={profile?.name} id={me} size="lg" /></div>
        <Link to={`/profile/${me}`} className="mt-2 block text-lg font-semibold hover:underline">{profile?.name ?? '...'}</Link>
        <Link to="/network" className="mt-3 flex justify-between border-t border-slate-100 pt-3 text-sm text-slate-500 hover:text-indigo-700">
          <span>Connections</span><span className="font-semibold text-indigo-700">{connections?.length ?? '-'}</span>
        </Link>
        {!!interests?.length && (
          <div className="mt-3 border-t border-slate-100 pt-3">
            <div className="mb-2 text-xs font-medium text-slate-500">Your interests</div>
            <div className="flex flex-wrap gap-1.5">{interests.slice(0, 6).map(t => <span key={t} className="chip">{t}</span>)}</div>
          </div>
        )}
      </div>
    </section>
  )
}

export default function FeedPage() {
  const { data: feed, isLoading, error } = useQuery({ queryKey: ['feed'], queryFn: getFeed })

  return (
    <div className="grid gap-6 lg:grid-cols-[240px_1fr_300px]">
      <aside className="hidden lg:block"><div className="sticky top-20 space-y-4"><ProfileSummary /></div></aside>

      <div className="space-y-4">
        <PostComposer />
        {isLoading && <Spinner label="Loading your feed..." />}
        {error && <ErrorBox message={errorMessage(error)} />}
        {feed?.length === 0 && (
          <div className="card">
            <EmptyState icon={<Newspaper className="h-10 w-10" />} title="Your feed is empty">
              Write your first post, or <Link to="/network" className="font-semibold text-indigo-600">find people to connect with</Link>.
              Posts from your connections show up here.
            </EmptyState>
          </div>
        )}
        {feed?.map(post => <PostCard key={post.id} post={post} />)}
      </div>

      <aside className="space-y-4">
        <div className="sticky top-20 space-y-4">
          <AskAiPromo />
          <PeopleYouMayKnow />
          <TrendingTopics />
        </div>
      </aside>
    </div>
  )
}
