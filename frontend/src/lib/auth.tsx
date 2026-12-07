import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { api, ensureCsrfCookie } from './api'
import type { Role, User } from './types'

type RegisterPayload = {
  name: string
  email: string
  password: string
  password_confirmation: string
  role: Extract<Role, 'reader' | 'author'>
  locale: 'en' | 'fr'
}

export type LoginOutcome =
  | { status: 'ok'; user: User }
  | { status: 'setup_required'; setupToken: string }
  | { status: 'challenge_required'; challengeToken: string }

type AuthContextValue = {
  user: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<LoginOutcome>
  register: (payload: RegisterPayload) => Promise<{ email: string }>
  completeLogin: (user: User) => void
  logout: () => Promise<void>
  refresh: () => Promise<void>
  setUser: (user: User | null) => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState<boolean>(true)

  const refresh = useCallback(async () => {
    try {
      const me = await api<User>('/auth/me')
      setUser(me)
    } catch {
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void (async () => {
      await ensureCsrfCookie()
      await refresh()
    })()
  }, [refresh])

  useEffect(() => {
    const onUnauthorized = () => {
      setUser(null)
    }

    window.addEventListener('libri:unauthorized', onUnauthorized)

    return () => window.removeEventListener('libri:unauthorized', onUnauthorized)
  }, [])

  const login = useCallback(async (email: string, password: string): Promise<LoginOutcome> => {
    await ensureCsrfCookie()
    const result = await api<{ user?: User; code?: string; setup_token?: string; challenge_token?: string }>(
      '/auth/login',
      {
        method: 'POST',
        body: { email, password },
      },
    )

    if (result.code === 'two_factor_setup_required' && result.setup_token) {
      return { status: 'setup_required', setupToken: result.setup_token }
    }

    if (result.code === 'two_factor_challenge_required' && result.challenge_token) {
      return { status: 'challenge_required', challengeToken: result.challenge_token }
    }

    if (!result.user) {
      throw new Error('Unexpected login response')
    }

    setUser(result.user)

    return { status: 'ok', user: result.user }
  }, [])

  const completeLogin = useCallback((user: User) => {
    setUser(user)
  }, [])

  const register = useCallback(async (payload: RegisterPayload) => {
    await ensureCsrfCookie()
    return api<{ email: string }>('/auth/register', {
      method: 'POST',
      body: payload,
    })
  }, [])

  const logout = useCallback(async () => {
    try {
      await api('/auth/logout', { method: 'POST' })
    } catch {
      // Session may already be gone; local sign-out still applies.
    }

    setUser(null)
  }, [])

  const value = useMemo(
    () => ({ user, loading, login, register, completeLogin, logout, refresh, setUser }),
    [user, loading, login, register, completeLogin, logout, refresh],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider')
  }

  return context
}
