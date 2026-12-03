import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Search, UserCheck, Users, X } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { errorMessage } from '../api/client'
import { acceptRequest, rejectRequest, searchUsers } from '../api/endpoints'
import type { Person } from '../api/types'
import { useMe } from '../auth/AuthContext'
import { PeopleYouMayKnow } from '../components/AiWidgets'
import ConnectButton from '../components/ConnectButton'
import { Avatar, EmptyState, ErrorBox, Spinner } from '../components/ui'
import { useConnections, useIncomingRequests } from '../hooks/queries'

type Tab = 'connections' | 'requests' | 'search'

function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value)
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t) }, [value, ms])
  return v
}

function PersonRow({ person, action }: { person: { userId: number; name: string }; action?: ReactNode }) {
  return (
    <li className="flex items-center justify-between gap-3 px-4 py-3">
      <Link to={`/profile/${person.userId}`} className="flex min-w-0 items-center gap-3">
        <Avatar name={person.name} id={person.userId} />
        <span className="truncate font-semibold text-slate-800 hover:underline">{person.name}</span>
      </Link>
      {action}
    </li>
  )
}

function RequestActions({ person }: { person: Person }) {
  const queryClient = useQueryClient()
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['requests'] })
    queryClient.invalidateQueries({ queryKey: ['connections'] })
    queryClient.invalidateQueries({ queryKey: ['feed'] })
  }
  const accept = useMutation({ mutationFn: () => acceptRequest(person.userId), onSuccess: refresh })
  const reject = useMutation({ mutationFn: () => rejectRequest(person.userId), onSuccess: refresh })
  const err = accept.error ?? reject.error
  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex gap-2">
        <button className="btn-ghost px-3" disabled={reject.isPending || accept.isPending} onClick={() => reject.mutate()}>
          <X className="h-4 w-4" /> Ignore
        </button>
        <button className="btn-primary px-3" disabled={reject.isPending || accept.isPending} onClick={() => accept.mutate()}>
          <Check className="h-4 w-4" /> Accept
        </button>
      </div>
      {err && <span className="text-xs text-rose-600">{errorMessage(err)}</span>}
    </div>
  )
}

export default function NetworkPage() {
  const me = useMe()
  const [tab, setTab] = useState<Tab>('connections')
  const [query, setQuery] = useState('')
  const debounced = useDebounced(query.trim(), 350)
  const connections = useConnections(me)
  const requests = useIncomingRequests()
  const search = useQuery({
    queryKey: ['user-search', debounced],
    queryFn: () => searchUsers(debounced),
    enabled: tab === 'search' && debounced.length >= 2,
  })

  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: 'connections', label: 'Connections', count: connections.data?.length },
    { id: 'requests', label: 'Invitations', count: requests.data?.length },
    { id: 'search', label: 'Find people' },
  ]

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <section className="card overflow-hidden">
        <div className="flex border-b border-slate-200">
          {tabs.map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex-1 border-b-2 px-4 py-3 text-sm font-semibold transition ${
                tab === t.id ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {t.label}{t.count ? <span className="ml-1.5 rounded-full bg-slate-100 px-2 py-0.5 text-xs">{t.count}</span> : null}
            </button>
          ))}
        </div>

        {tab === 'connections' && (
          <>
            {connections.isLoading && <Spinner />}
            {connections.error && <div className="p-4"><ErrorBox message={errorMessage(connections.error)} /></div>}
            {connections.data?.length === 0 && (
              <EmptyState icon={<Users className="h-10 w-10" />} title="No connections yet">
                Use <b>Find people</b> or the suggestions on the right to grow your network.
              </EmptyState>
            )}
            <ul className="divide-y divide-slate-100">
              {connections.data?.map(p => (
                <PersonRow key={p.userId} person={p} action={<Link to={`/profile/${p.userId}`} className="btn-outline px-3 py-1 text-xs">View</Link>} />
              ))}
            </ul>
          </>
        )}

        {tab === 'requests' && (
          <>
            {requests.isLoading && <Spinner />}
            {requests.data?.length === 0 && (
              <EmptyState icon={<UserCheck className="h-10 w-10" />} title="No pending invitations" />
            )}
            <ul className="divide-y divide-slate-100">
              {requests.data?.map(p => <PersonRow key={p.userId} person={p} action={<RequestActions person={p} />} />)}
            </ul>
          </>
        )}

        {tab === 'search' && (
          <div>
            <div className="p-4">
              <div className="relative">
                <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
                <input
                  className="input pl-9"
                  placeholder="Search people by name..."
                  value={query}
                  autoFocus
                  onChange={e => setQuery(e.target.value)}
                />
              </div>
            </div>
            {search.isFetching && <Spinner />}
            {search.error && <div className="px-4 pb-4"><ErrorBox message={errorMessage(search.error)} /></div>}
            {debounced.length >= 2 && search.data?.length === 0 && <EmptyState title={`No one named "${debounced}"`} />}
            <ul className="divide-y divide-slate-100">
              {search.data?.filter(p => p.id !== me).map(p => (
                <PersonRow key={p.id} person={{ userId: p.id, name: p.name }} action={<ConnectButton userId={p.id} compact />} />
              ))}
            </ul>
          </div>
        )}
      </section>

      <aside><div className="sticky top-20"><PeopleYouMayKnow /></div></aside>
    </div>
  )
}
