import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { api, authToken } from './api'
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
  const [loading, setLoading] = useState<boolean>(() => Boolean(authToken.get()))

  const refresh = useCallback(async () => {
    if (!authToken.get()) {
      setUser(null)
      setLoading(false)
      return
    }

    try {
      const me = await api<User>('/auth/me')
      setUser(me)
    } catch {
      authToken.clear()
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  useEffect(() => {
    const onUnauthorized = () => {
      authToken.clear()
      setUser(null)
    }

    window.addEventListener('libri:unauthorized', onUnauthorized)

    return () => window.removeEventListener('libri:unauthorized', onUnauthorized)
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const result = await api<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: { email, password },
    })

    authToken.set(result.token)
    setUser(result.user)

    return result.user
  }, [])

  const register = useCallback(async (payload: RegisterPayload) => {
    const result = await api<{ token: string; user: User }>('/auth/register', {
      method: 'POST',
      body: payload,
    })

    authToken.set(result.token)
    setUser(result.user)

    return result.user
  }, [])

  const logout = useCallback(async () => {
    try {
      await api('/auth/logout', { method: 'POST' })
    } catch {
      // Token may already be gone; local sign-out still applies.
    }

    authToken.clear()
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
