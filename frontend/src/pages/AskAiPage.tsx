import { useMutation } from '@tanstack/react-query'
import { Send, Sparkles } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import ReactMarkdown from 'react-markdown'
import { errorMessage } from '../api/client'
import { ask } from '../api/endpoints'
import type { AskResponse } from '../api/types'
import { useMe } from '../auth/AuthContext'
import { SourceCard } from '../components/AiWidgets'
import { Avatar, ErrorBox } from '../components/ui'
import { useProfile } from '../hooks/queries'
import { linkifyCitations } from '../lib/format'

interface Turn { id: number; question: string; response?: AskResponse; error?: string }

const SUGGESTIONS = [
  'Who in my network knows about Kafka?',
  'Summarise what my connections are posting about',
  'Who could help me prepare for a system design interview?',
  'Who has experience with Spring Boot?',
]

function Answer({ turn }: { turn: Turn }) {
  const scrollToSource = (href?: string) => {
    const id = href?.replace('#post-', '')
    document.getElementById(`source-${turn.id}-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }
  if (turn.error) return <ErrorBox message={turn.error} />
  if (!turn.response) {
    return (
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-sm text-slate-500"><Sparkles className="h-4 w-4 animate-pulse text-indigo-500" /> Searching your network's knowledge graph...</div>
        <div className="h-3 w-3/4 animate-pulse rounded bg-slate-200" />
        <div className="h-3 w-1/2 animate-pulse rounded bg-slate-200" />
      </div>
    )
  }
  const { answer, sources } = turn.response
  return (
    <div>
      <div className="markdown text-[15px] leading-relaxed text-slate-800">
        <ReactMarkdown
          components={{
            a: ({ href, children }) => (
              <a href={href} onClick={e => { e.preventDefault(); scrollToSource(href) }} className="rounded bg-indigo-50 px-1 text-xs">{children}</a>
            ),
          }}
        >
          {linkifyCitations(answer)}
        </ReactMarkdown>
      </div>
      {sources.length > 0 && (
        <div className="mt-4">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Sources from the knowledge graph</div>
          <div className="grid gap-2 sm:grid-cols-2">
            {sources.map(s => (
              <div key={s.postId} id={`source-${turn.id}-${s.postId}`}><SourceCard source={s} /></div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default function AskAiPage() {
  const me = useMe()
  const { data: profile } = useProfile(me)
  const [turns, setTurns] = useState<Turn[]>([])
  const [question, setQuestion] = useState('')
  const bottom = useRef<HTMLDivElement>(null)

  const mutation = useMutation({
    mutationFn: ({ q }: { id: number; q: string }) => ask(q),
    onSuccess: (response, { id }) => setTurns(ts => ts.map(t => (t.id === id ? { ...t, response } : t))),
    onError: (err, { id }) => setTurns(ts => ts.map(t => (t.id === id ? { ...t, error: errorMessage(err) } : t))),
  })

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth' }) }, [turns])

  function submit(q: string) {
    const text = q.trim()
    if (!text || mutation.isPending) return
    const id = Date.now()
    setTurns(ts => [...ts, { id, question: text }])
    setQuestion('')
    mutation.mutate({ id, q: text })
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col" style={{ minHeight: 'calc(100vh - 8rem)' }}>
      <div className="flex-1 space-y-6 pb-6">
        {turns.length === 0 && (
          <div className="card mt-6 p-8 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white">
              <Sparkles className="h-7 w-7" />
            </div>
            <h1 className="mt-4 text-2xl font-bold">Ask your network</h1>
            <p className="mx-auto mt-2 max-w-lg text-sm text-slate-500">
              Answers come from real posts in Nodely's knowledge graph and are ranked by how close the author is to you.
              For friends of friends, Nodely tells you who can introduce you.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {SUGGESTIONS.map(s => (
                <button key={s} className="rounded-full border border-slate-200 px-3 py-1.5 text-sm text-slate-700 hover:border-indigo-300 hover:bg-indigo-50" onClick={() => submit(s)}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {turns.map(turn => (
          <div key={turn.id} className="space-y-3">
            <div className="flex justify-end gap-3">
              <div className="max-w-[80%] rounded-2xl rounded-tr-sm bg-indigo-600 px-4 py-2.5 text-sm text-white">{turn.question}</div>
              <Avatar name={profile?.name} id={me} size="sm" />
            </div>
            <div className="flex gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-600 to-violet-600 text-white">
                <Sparkles className="h-4 w-4" />
              </div>
              <div className="card min-w-0 flex-1 p-4"><Answer turn={turn} /></div>
            </div>
          </div>
        ))}
        <div ref={bottom} />
      </div>

      <form
        onSubmit={(e: FormEvent) => { e.preventDefault(); submit(question) }}
        className="sticky bottom-4 flex gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-lg"
      >
        <input
          className="flex-1 bg-transparent px-3 text-sm outline-none"
          placeholder="Ask anything about your network..."
          value={question}
          maxLength={1000}
          onChange={e => setQuestion(e.target.value)}
        />
        <button className="btn-primary" disabled={!question.trim() || mutation.isPending}>
          <Send className="h-4 w-4" /> Ask
        </button>
      </form>
    </div>
  )
}
