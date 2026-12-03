import { useQuery } from '@tanstack/react-query'
import { Compass, GraduationCap, Search } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { errorMessage } from '../api/client'
import { findExperts, semanticSearch } from '../api/endpoints'
import { SourceCard, TrendingTopics } from '../components/AiWidgets'
import ConnectButton from '../components/ConnectButton'
import { Avatar, DegreeBadge, EmptyState, ErrorBox, Spinner } from '../components/ui'

type Mode = 'posts' | 'experts'

export default function DiscoverPage() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const mode: Mode = params.get('mode') === 'experts' ? 'experts' : 'posts'
  const [input, setInput] = useState(q)
  useEffect(() => setInput(q), [q])

  const posts = useQuery({ queryKey: ['search', q], queryFn: () => semanticSearch(q), enabled: mode === 'posts' && !!q })
  const experts = useQuery({ queryKey: ['experts', q], queryFn: () => findExperts(q), enabled: mode === 'experts' && !!q })
  const active = mode === 'posts' ? posts : experts

  const go = (next: { q?: string; mode?: Mode }) => {
    const p = new URLSearchParams()
    const nq = next.q ?? q
    if (nq) p.set('q', nq)
    if ((next.mode ?? mode) === 'experts') p.set('mode', 'experts')
    setParams(p)
  }
  const submit = (e: FormEvent) => { e.preventDefault(); go({ q: input.trim() }) }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <div className="space-y-4">
        <section className="card p-5">
          <h1 className="flex items-center gap-2 text-lg font-semibold"><Compass className="h-5 w-5 text-indigo-600" /> Discover</h1>
          <p className="mt-1 text-sm text-slate-500">Semantic search understands meaning, not just keywords: try "scaling message queues" or "career switch to backend".</p>
          <form onSubmit={submit} className="mt-4 flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input className="input pl-9" placeholder="Search by topic or idea..." value={input} onChange={e => setInput(e.target.value)} />
            </div>
            <button className="btn-primary" disabled={!input.trim()}>Search</button>
          </form>
          <div className="mt-4 flex gap-2">
            {(['posts', 'experts'] as Mode[]).map(m => (
              <button
                key={m}
                onClick={() => go({ mode: m })}
                className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${mode === m ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
              >
                {m === 'posts' ? 'Posts' : 'Experts'}
              </button>
            ))}
          </div>
        </section>

        {!q && (
          <div className="card">
            <EmptyState icon={<Search className="h-10 w-10" />} title="Search the knowledge graph">
              Find posts by meaning, or find the people in your extended network who know a topic best.
            </EmptyState>
          </div>
        )}
        {active.isFetching && <Spinner label="Searching..." />}
        {active.error && <ErrorBox message={errorMessage(active.error)} />}

        {mode === 'posts' && posts.data && !posts.isFetching && (
          posts.data.length === 0
            ? <div className="card"><EmptyState title={`No posts match "${q}"`}>Try a broader phrase.</EmptyState></div>
            : <div className="grid gap-3 sm:grid-cols-2">{posts.data.map(s => <SourceCard key={s.postId} source={s} />)}</div>
        )}

        {mode === 'experts' && experts.data && !experts.isFetching && (
          experts.data.length === 0
            ? <div className="card"><EmptyState icon={<GraduationCap className="h-10 w-10" />} title={`No experts found for "${q}"`} /></div>
            : (
              <ul className="space-y-3">
                {experts.data.map((e, i) => (
                  <li key={e.userId} className="card flex items-start gap-4 p-4">
                    <div className="w-5 pt-2 text-center text-sm font-bold text-slate-300">{i + 1}</div>
                    <Link to={`/profile/${e.userId}`}><Avatar name={e.name} id={e.userId} size="lg" /></Link>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link to={`/profile/${e.userId}`} className="font-semibold hover:underline">{e.name}</Link>
                        <DegreeBadge degree={e.degree} introducers={e.introducers} />
                      </div>
                      <div className="mt-1 text-xs text-slate-500">
                        Relevance {e.relevance.toFixed(2)} · {e.postIds.length} matching post{e.postIds.length === 1 ? '' : 's'}
                        {e.degree === 2 && e.introducers[0] && <> · ask <b>{e.introducers[0]}</b> for an intro</>}
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">{e.topics.slice(0, 6).map(t => <span key={t} className="chip">{t}</span>)}</div>
                    </div>
                    <ConnectButton userId={e.userId} compact />
                  </li>
                ))}
              </ul>
            )
        )}
      </div>

      <aside><div className="sticky top-20"><TrendingTopics /></div></aside>
    </div>
  )
}
