import axios from 'axios'

export const TOKEN_KEY = 'nodely_token'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080/api/v1',
})

api.interceptors.request.use(config => {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  res => res,
  err => {
    const isAuthCall = String(err.config?.url ?? '').includes('/users/auth/')
    if (err.response?.status === 401 && !isAuthCall) {
      localStorage.removeItem(TOKEN_KEY)
      window.location.assign('/login')
    }
    return Promise.reject(err)
  },
)

/** Core services return {error}, the AI service returns RFC 7807 {detail}. */
export function errorMessage(err: unknown): string {
  const e = err as { response?: { status?: number; data?: unknown }; message?: string }
  const data = e?.response?.data
  if (data && typeof data === 'object') {
    const d = data as { error?: string; detail?: string; title?: string }
    if (d.error && d.error.length < 200) return d.error
    if (d.detail) return d.detail
    if (d.title) return d.title
  }
  if (typeof data === 'string' && data.length > 0 && data.length < 200) return data
  if (e?.response?.status === 503) return 'Service is temporarily unavailable'
  return e?.message ?? 'Something went wrong'
}
