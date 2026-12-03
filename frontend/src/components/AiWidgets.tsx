import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Sparkles, TrendingUp, Users } from 'lucide-react'
import { errorMessage } from '../api/client'
import { peopleYouMayKnow, trendingTopics } from '../api/endpoints'
import type { GraphSource } from '../api/types'
import ConnectButton from './ConnectButton'
import { Avatar, DegreeBadge, Spinner } from './ui'

export function PeopleYouMayKnow() {
  const { data, isLoading, error } = useQuery({ queryKey: ['pymk'], queryFn: () => peopleYouMayKnow(6) })
  return (
    <section className="card p-4">
      <h3 className="mb-3 flex items-center gap-2 font-semibold text-slate-800">
        <Users className="h-4 w-4 text-indigo-600" /> People you may know
      </h3>
      {isLoading && <Spinner />}
      {error && <p className="text-sm text-slate-500">{errorMessage(error)}</p>}
      {data?.length === 0 && (
        <p className="text-sm text-slate-500">Connect with people and post about your interests to get graph-based suggestions.</p>
      )}
      <ul className="space-y-3">
        {data?.map(p => (
          <li key={p.userId} className="flex items-start gap-3">
            <Link to={`/profile/${p.userId}`}><Avatar name={p.name} id={p.userId} size="sm" /></Link>
            <div className="min-w-0 flex-1">
              <Link to={`/profile/${p.userId}`} className="block truncate text-sm font-semibold hover:underline">{p.name}</Link>
              <p className="text-xs text-slate-500">{p.reason}</p>
              <div className="mt-1.5"><ConnectButton userId={p.userId} compact /></div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function TrendingTopics() {
  const { data, isLoading, error } = useQuery({ queryKey: ['trending'], queryFn: () => trendingTopics(8) })
  return (
    <section className="card p-4">
      <h3 className="mb-3 flex items-center gap-2 font-semibold text-slate-800">
        <TrendingUp className="h-4 w-4 text-indigo-600" /> Trending in your network
      </h3>
      {isLoading && <Spinner />}
      {error && <p className="text-sm text-slate-500">{errorMessage(error)}</p>}
      {data?.length === 0 && <p className="text-sm text-slate-500">Your connections haven't posted yet.</p>}
      <ul className="space-y-2">
        {data?.map(t => (
          <li key={t.topic}>
            <Link to={`/discover?q=${encodeURIComponent(t.topic)}`} className="group flex items-center justify-between gap-2">
              <span className="truncate text-sm font-medium text-slate-700 group-hover:text-indigo-700"># {t.topic}</span>
              <span className="shrink-0 text-xs text-slate-400">{t.posts} post{t.posts === 1 ? '' : 's'}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function AskAiPromo() {
  return (
    <Link to="/ask" className="card block bg-gradient-to-br from-indigo-600 to-violet-600 p-4 text-white transition hover:shadow-md">
      <div className="flex items-center gap-2 font-semibold"><Sparkles className="h-4 w-4" /> Ask your network</div>
      <p className="mt-1 text-sm text-indigo-100">"Who in my network knows Kafka?" Get answers grounded in real posts and connections.</p>
    </Link>
  )
}

/** A post retrieved by GraphRAG, with its graph context. */
export function SourceCard({ source }: { source: GraphSource }) {
  return (
    <div id={`source-${source.postId}`} className="rounded-lg border border-slate-200 bg-white p-3">
      <div className="flex items-center justify-between gap-2">
        <Link to={`/profile/${source.authorUserId}`} className="flex min-w-0 items-center gap-2">
          <Avatar name={source.authorName} id={source.authorUserId} size="sm" />
          <span className="truncate text-sm font-semibold hover:underline">{source.authorName}</span>
        </Link>
        <DegreeBadge degree={source.degree} introducers={source.introducers} />
      </div>
      <p className="mt-2 line-clamp-3 text-sm text-slate-700">{source.content}</p>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {source.topics.map(t => <span key={t} className="chip">{t}</span>)}
      </div>
      <div className="mt-2 flex items-center gap-3 text-xs text-slate-400">
        <span>post #{source.postId}</span>
        <div className="flex items-center gap-1.5">
          <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-indigo-500" style={{ width: `${Math.round(source.score * 100)}%` }} />
          </div>
          {Math.round(source.score * 100)}% match
        </div>
        {source.likes > 0 && <span>{source.likes} like{source.likes === 1 ? '' : 's'}</span>}
      </div>
      {source.degree == null || source.degree === 2 ? (
        <div className="mt-2"><ConnectButton userId={source.authorUserId} compact /></div>
      ) : null}
    </div>
  )
}
