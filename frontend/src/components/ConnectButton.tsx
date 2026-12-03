import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Check, Clock, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { errorMessage } from '../api/client'
import { acceptRequest, sendRequest } from '../api/endpoints'
import { useMe } from '../auth/AuthContext'
import { useConnections, useIncomingRequests } from '../hooks/queries'

/** Shows the right action for a user: Connect / Pending / Accept / Connected. */
export default function ConnectButton({ userId, compact = false }: { userId: number; compact?: boolean }) {
  const me = useMe()
  const queryClient = useQueryClient()
  const { data: connections } = useConnections(me)
  const { data: requests } = useIncomingRequests()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const isConnected = connections?.some(c => c.userId === userId)
  const hasIncoming = requests?.some(r => r.userId === userId)

  const connect = useMutation({
    mutationFn: () => sendRequest(userId),
    onSuccess: () => setPending(true),
    onError: err => {
      const msg = errorMessage(err)
      if (msg.toLowerCase().includes('already exists')) setPending(true)
      else setError(msg)
    },
  })

  const accept = useMutation({
    mutationFn: () => acceptRequest(userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['connections'] })
      queryClient.invalidateQueries({ queryKey: ['requests'] })
      queryClient.invalidateQueries({ queryKey: ['feed'] })
    },
    onError: err => setError(errorMessage(err)),
  })

  if (userId === me) return null
  const size = compact ? 'px-3 py-1 text-xs' : ''

  if (isConnected) {
    return <span className={`btn ${size} cursor-default bg-emerald-50 text-emerald-700`}><Check className="h-4 w-4" /> Connected</span>
  }
  if (hasIncoming) {
    return (
      <button className={`btn-primary ${size}`} disabled={accept.isPending} onClick={() => accept.mutate()}>
        <Check className="h-4 w-4" /> Accept
      </button>
    )
  }
  if (pending) {
    return <span className={`btn ${size} cursor-default bg-slate-100 text-slate-500`}><Clock className="h-4 w-4" /> Pending</span>
  }
  return (
    <div className="flex flex-col items-end gap-1">
      <button className={`btn-outline ${size}`} disabled={connect.isPending} onClick={() => connect.mutate()}>
        <UserPlus className="h-4 w-4" /> Connect
      </button>
      {error && <span className="max-w-48 text-right text-xs text-rose-600">{error}</span>}
    </div>
  )
}
