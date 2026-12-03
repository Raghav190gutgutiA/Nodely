import { useMutation } from '@tanstack/react-query'
import { Network, Sparkles, Users } from 'lucide-react'
import { useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { errorMessage } from '../api/client'
import { login, signup } from '../api/endpoints'
import { useAuth } from '../auth/AuthContext'
import { ErrorBox } from '../components/ui'

function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-gradient-to-br from-indigo-700 via-indigo-600 to-violet-600 p-12 text-white lg:flex">
        <div className="flex items-center gap-2 text-2xl font-bold">
          <img src="/favicon.svg" alt="" className="h-9 w-9 rounded-lg ring-2 ring-white/30" /> Nodely
        </div>
        <div className="space-y-6">
          <h1 className="text-4xl leading-tight font-bold">Your professional network,<br />now with an AI that knows who knows what.</h1>
          <ul className="space-y-4 text-indigo-100">
            <li className="flex gap-3"><Users className="h-5 w-5 shrink-0" /> Build your network and share what you're working on.</li>
            <li className="flex gap-3"><Sparkles className="h-5 w-5 shrink-0" /> Ask questions answered from your network's real posts.</li>
            <li className="flex gap-3"><Network className="h-5 w-5 shrink-0" /> Find experts and get introduced through mutual connections.</li>
          </ul>
        </div>
        <p className="text-sm text-indigo-200">Spring Boot microservices · Neo4j · Kafka · Spring AI GraphRAG</p>
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2 text-2xl font-bold lg:hidden">
            <img src="/favicon.svg" alt="" className="h-8 w-8" /> Nodely
          </div>
          <h2 className="text-2xl font-bold text-slate-900">{title}</h2>
          <p className="mt-1 mb-6 text-sm text-slate-500">{subtitle}</p>
          {children}
        </div>
      </div>
    </div>
  )
}

export function LoginPage() {
  const { token, signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const from = (location.state as { from?: string } | null)?.from ?? '/'

  const mutation = useMutation({
    mutationFn: () => login({ email, password }),
    onSuccess: jwt => { signIn(jwt); navigate(from, { replace: true }) },
  })

  if (token) return <Navigate to="/" replace />

  const submit = (e: FormEvent) => { e.preventDefault(); mutation.mutate() }

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to continue to your network.">
      <form onSubmit={submit} className="space-y-4">
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Email</span>
          <input className="input" type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Password</span>
          <input className="input" type="password" required autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} />
        </label>
        {mutation.isError && <ErrorBox message={errorMessage(mutation.error)} />}
        <button className="btn-primary w-full py-2.5" disabled={mutation.isPending}>
          {mutation.isPending ? 'Signing in...' : 'Sign in'}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-500">
        New to Nodely? <Link to="/signup" className="font-semibold text-indigo-600 hover:underline">Create an account</Link>
      </p>
    </AuthShell>
  )
}

export function SignupPage() {
  const { token, signIn } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [clientError, setClientError] = useState<string | null>(null)

  const mutation = useMutation({
    mutationFn: async () => {
      await signup(form)
      return login({ email: form.email, password: form.password })
    },
    onSuccess: jwt => { signIn(jwt); navigate('/', { replace: true }) },
  })

  if (token) return <Navigate to="/" replace />

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (form.password.length < 6) return setClientError('Password must be at least 6 characters')
    setClientError(null)
    mutation.mutate()
  }
  const set = (k: keyof typeof form) => (e: ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value })

  return (
    <AuthShell title="Join Nodely" subtitle="Create your profile and start building your network.">
      <form onSubmit={submit} className="space-y-4">
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Full name</span>
          <input className="input" required maxLength={80} autoComplete="name" value={form.name} onChange={set('name')} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Email</span>
          <input className="input" type="email" required autoComplete="email" value={form.email} onChange={set('email')} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Password</span>
          <input className="input" type="password" required autoComplete="new-password" value={form.password} onChange={set('password')} />
        </label>
        {(clientError || mutation.isError) && <ErrorBox message={clientError ?? errorMessage(mutation.error)} />}
        <button className="btn-primary w-full py-2.5" disabled={mutation.isPending}>
          {mutation.isPending ? 'Creating account...' : 'Create account'}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-500">
        Already have an account? <Link to="/login" className="font-semibold text-indigo-600 hover:underline">Sign in</Link>
      </p>
    </AuthShell>
  )
}
