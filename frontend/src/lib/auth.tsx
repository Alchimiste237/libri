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

type AuthContextValue = {
  user: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<User>
  register: (payload: RegisterPayload) => Promise<User>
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

  const login = useCallback(async (email: string, password: string) => {
    await ensureCsrfCookie()
    const result = await api<{ user: User }>('/auth/login', {
      method: 'POST',
      body: { email, password },
    })

    setUser(result.user)

    return result.user
  }, [])

  const register = useCallback(async (payload: RegisterPayload) => {
    await ensureCsrfCookie()
    const result = await api<{ user: User }>('/auth/register', {
      method: 'POST',
      body: payload,
    })

    setUser(result.user)

    return result.user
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
    () => ({ user, loading, login, register, logout, refresh, setUser }),
    [user, loading, login, register, logout, refresh],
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
