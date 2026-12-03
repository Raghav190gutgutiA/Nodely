import { useQuery } from '@tanstack/react-query'
import { Bell, Heart, MessageSquareText } from 'lucide-react'
import { useEffect } from 'react'
import { errorMessage } from '../api/client'
import { getNotifications } from '../api/endpoints'
import { useMe } from '../auth/AuthContext'
import { EmptyState, ErrorBox, Spinner } from '../components/ui'
import { timeAgo } from '../lib/format'

export default function NotificationsPage() {
  const me = useMe()
  const { data, isLoading, error } = useQuery({
    queryKey: ['notifications'],
    queryFn: getNotifications,
    refetchInterval: 30_000,
  })

  // Mark everything currently shown as seen (drives the navbar badge)
  useEffect(() => {
    if (data?.length) {
      localStorage.setItem(`nodely_seen_notifications_${me}`, String(Math.max(...data.map(n => n.id))))
    }
  }, [data, me])

  return (
    <div className="mx-auto max-w-2xl">
      <section className="card overflow-hidden">
        <h1 className="border-b border-slate-200 px-5 py-4 text-lg font-semibold">Notifications</h1>
        {isLoading && <Spinner />}
        {error && <div className="p-4"><ErrorBox message={errorMessage(error)} /></div>}
        {data?.length === 0 && (
          <EmptyState icon={<Bell className="h-10 w-10" />} title="You're all caught up">
            You'll be notified when connections post or someone likes your posts.
          </EmptyState>
        )}
        <ul className="divide-y divide-slate-100">
          {data?.map(n => {
            const isLike = n.message.toLowerCase().includes('liked')
            return (
              <li key={n.id} className="flex gap-3 px-5 py-4">
                <div className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${isLike ? 'bg-rose-50 text-rose-500' : 'bg-indigo-50 text-indigo-600'}`}>
                  {isLike ? <Heart className="h-4 w-4" /> : <MessageSquareText className="h-4 w-4" />}
                </div>
                <div className="min-w-0">
                  <p className="text-sm text-slate-800">{n.message}</p>
                  <p className="mt-0.5 text-xs text-slate-400">{timeAgo(n.createdAt)}</p>
                </div>
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}
