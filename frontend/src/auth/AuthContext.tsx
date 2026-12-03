import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { jwtDecode } from 'jwt-decode'
import { useQueryClient } from '@tanstack/react-query'
import { TOKEN_KEY } from '../api/client'

interface Claims { sub: string; email: string; exp: number }

interface AuthState {
  token: string | null
  userId: number | null
  email: string | null
  signIn: (token: string) => void
  signOut: () => void
}

const AuthContext = createContext<AuthState | null>(null)

function decode(token: string | null): Claims | null {
  if (!token) return null
  try {
    const claims = jwtDecode<Claims>(token)
    return claims.exp * 1000 > Date.now() ? claims : null
  } catch {
    return null
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [token, setToken] = useState<string | null>(() => {
    const stored = localStorage.getItem(TOKEN_KEY)
    return decode(stored) ? stored : null
  })

  const signIn = useCallback((t: string) => {
    localStorage.setItem(TOKEN_KEY, t)
    setToken(t)
  }, [])

  const signOut = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY)
    queryClient.clear()
    setToken(null)
  }, [queryClient])

  const value = useMemo<AuthState>(() => {
    const claims = decode(token)
    return {
      token: claims ? token : null,
      userId: claims ? Number(claims.sub) : null,
      email: claims?.email ?? null,
      signIn,
      signOut,
    }
  }, [token, signIn, signOut])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}

/** For pages behind ProtectedRoute, where the user id is guaranteed. */
export function useMe(): number {
  const { userId } = useAuth()
  if (userId == null) throw new Error('Not authenticated')
  return userId
}
