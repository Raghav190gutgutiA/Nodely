import { Loader2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { Degree } from '../api/types'
import { useProfile } from '../hooks/queries'
import { degreeLabel, initials } from '../lib/format'

const AVATAR_COLORS = [
  'bg-indigo-500', 'bg-emerald-500', 'bg-rose-500', 'bg-amber-500',
  'bg-sky-500', 'bg-violet-500', 'bg-teal-500', 'bg-fuchsia-500',
]

export function Avatar({ name, id, size = 'md' }: { name?: string | null; id?: number | null; size?: 'sm' | 'md' | 'lg' | 'xl' }) {
  const color = AVATAR_COLORS[Math.abs(id ?? 0) % AVATAR_COLORS.length]
  const dims = { sm: 'h-8 w-8 text-xs', md: 'h-10 w-10 text-sm', lg: 'h-14 w-14 text-lg', xl: 'h-24 w-24 text-3xl' }[size]
  return (
    <div className={`${dims} ${color} flex shrink-0 items-center justify-center rounded-full font-semibold text-white`}>
      {initials(name)}
    </div>
  )
}

/** Avatar + name for a user id (name fetched & cached). */
export function UserBadge({ userId, subtitle, size = 'md' }: { userId: number; subtitle?: ReactNode; size?: 'sm' | 'md' | 'lg' }) {
  const { data } = useProfile(userId)
  return (
    <Link to={`/profile/${userId}`} className="flex min-w-0 items-center gap-3 hover:opacity-90">
      <Avatar name={data?.name} id={userId} size={size} />
      <div className="min-w-0">
        <div className="truncate font-semibold text-slate-900 hover:underline">{data?.name ?? `User ${userId}`}</div>
        {subtitle && <div className="truncate text-xs text-slate-500">{subtitle}</div>}
      </div>
    </Link>
  )
}

export function DegreeBadge({ degree, introducers }: { degree: Degree; introducers?: string[] }) {
  const style =
    degree === 0 ? 'bg-slate-100 text-slate-600'
      : degree === 1 ? 'bg-emerald-50 text-emerald-700'
        : degree === 2 ? 'bg-amber-50 text-amber-700'
          : 'bg-slate-100 text-slate-500'
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${style}`}>{degreeLabel(degree, introducers)}</span>
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500">
      <Loader2 className="h-5 w-5 animate-spin" /> {label}
    </div>
  )
}

export function EmptyState({ icon, title, children }: { icon?: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
      {icon && <div className="text-slate-300">{icon}</div>}
      <div className="font-semibold text-slate-700">{title}</div>
      {children && <div className="max-w-sm text-sm text-slate-500">{children}</div>}
    </div>
  )
}

export function ErrorBox({ message }: { message: string }) {
  return <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{message}</div>
}

export function SectionTitle({ icon, children }: { icon?: ReactNode; children: ReactNode }) {
  return (
    <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
      {icon}{children}
    </h2>
  )
}
