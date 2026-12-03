import { useQuery } from '@tanstack/react-query'
import { Bell, Compass, Home, LogOut, Sparkles, Users } from 'lucide-react'
import type { ReactNode } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { getNotifications } from '../api/endpoints'
import { useAuth, useMe } from '../auth/AuthContext'
import { useIncomingRequests, useProfile } from '../hooks/queries'
import { Avatar } from './ui'

function NavItem({ to, icon, label, badge }: { to: string; icon: ReactNode; label: string; badge?: number }) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) =>
        `relative flex flex-col items-center gap-0.5 border-b-2 px-3 py-2 text-xs transition sm:px-4 ${
          isActive ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500 hover:text-slate-800'
        }`
      }
    >
      {icon}
      <span className="hidden sm:block">{label}</span>
      {!!badge && (
        <span className="absolute top-1 right-1 min-w-4 rounded-full bg-rose-500 px-1 text-center text-[10px] font-bold leading-4 text-white sm:right-3">
          {badge > 9 ? '9+' : badge}
        </span>
      )}
    </NavLink>
  )
}

export default function Layout() {
  const me = useMe()
  const { signOut } = useAuth()
  const navigate = useNavigate()
  const { data: profile } = useProfile(me)
  const { data: requests } = useIncomingRequests()
  const { data: notifications } = useQuery({
    queryKey: ['notifications'],
    queryFn: getNotifications,
    refetchInterval: 30_000,
  })

  const seenKey = `nodely_seen_notifications_${me}`
  const lastSeen = Number(localStorage.getItem(seenKey) ?? 0)
  const unread = (notifications ?? []).filter(n => n.id > lastSeen).length

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4">
          <NavLink to="/" className="flex items-center gap-2 py-3">
            <img src="/favicon.svg" alt="" className="h-8 w-8" />
            <span className="hidden text-xl font-bold tracking-tight text-slate-900 md:block">Nodely</span>
          </NavLink>
          <nav className="flex items-center">
            <NavItem to="/" icon={<Home className="h-5 w-5" />} label="Home" />
            <NavItem to="/network" icon={<Users className="h-5 w-5" />} label="Network" badge={requests?.length} />
            <NavItem to="/ask" icon={<Sparkles className="h-5 w-5" />} label="Ask AI" />
            <NavItem to="/discover" icon={<Compass className="h-5 w-5" />} label="Discover" />
            <NavItem to="/notifications" icon={<Bell className="h-5 w-5" />} label="Alerts" badge={unread} />
          </nav>
          <div className="flex items-center gap-1">
            <NavLink to={`/profile/${me}`} title="My profile" className="rounded-full p-1 hover:bg-slate-100">
              <Avatar name={profile?.name} id={me} size="sm" />
            </NavLink>
            <button
              className="btn-ghost px-2"
              title="Sign out"
              onClick={() => { signOut(); navigate('/login') }}
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  )
}
