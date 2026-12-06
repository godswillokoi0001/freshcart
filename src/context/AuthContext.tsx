import * as React from "react"
import { supabase } from "@lib/supabase"
import { authApi, getToken, setToken, removeToken } from "../services/api"

export type UserRole = "customer" | "staff" | "rider" | "admin" | "super-admin"

export interface SessionUser {
  id: string
  name: string
  email: string
  phone?: string
  role: UserRole
  status?: string
}

interface AuthContextValue {
  user: SessionUser | null
  token: string | null
  loading: boolean
  login: (email: string, password: string) => Promise<SessionUser>
  register: (data: { name: string; email: string; password: string; phone?: string }) => Promise<SessionUser>
  signOut: () => Promise<void>
  isSignedIn: boolean
  isAuthenticated: boolean
}

const AuthContext = React.createContext<AuthContextValue | null>(null)

const USER_STORAGE_KEY = "freshcart-session"

function loadStoredUser(): SessionUser | null {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function mapSessionUser(user: any): SessionUser {
  return {
    id: user.id,
    name: user.name || user.full_name || "Customer",
    email: user.email,
    phone: user.phone,
    role: (user.role as UserRole) || "customer",
    status: user.status,
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<SessionUser | null>(loadStoredUser)
  const [token, setTokenState] = React.useState<string | null>(getToken)
  const [loading, setLoading] = React.useState<boolean>(true)

  const clearSession = React.useCallback(() => {
    removeToken()
    setTokenState(null)
    setUser(null)
    try {
      localStorage.removeItem(USER_STORAGE_KEY)
    } catch {
      // ignore
    }
  }, [])

  const persistUser = React.useCallback((u: SessionUser) => {
    setUser(u)
    try {
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(u))
    } catch {
      // ignore
    }
  }, [])

  /**
   * The backend is the only authority for role and status. Supabase metadata is
   * never used to grant a role.
   */
  const syncFromBackend = React.useCallback(
    async (accessToken: string): Promise<SessionUser | null> => {
      setToken(accessToken)
      setTokenState(accessToken)
      try {
        const res = await authApi.getMe()
        if (!res?.user) throw new Error("No session user")
        const u = mapSessionUser(res.user)
        persistUser(u)
        return u
      } catch {
        clearSession()
        return null
      }
    },
    [persistUser, clearSession]
  )

  React.useEffect(() => {
    let isMounted = true

    async function initSession() {
      try {
        const existingToken = getToken()
        if (existingToken) {
          await syncFromBackend(existingToken)
          return
        }

        // No local backend session: try an existing Supabase session and exchange it.
        const { data: { session } } = await supabase.auth.getSession()
        if (session?.access_token && isMounted) {
          await syncFromBackend(session.access_token)
        }
      } catch (err) {
        console.warn("Auth initialization warning:", err)
      } finally {
        if (isMounted) setLoading(false)
      }
    }

    initSession()

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event) => {
      if (event === "SIGNED_OUT") clearSession()
    })

    const onUnauthorized = () => clearSession()
    window.addEventListener("freshcart:unauthorized", onUnauthorized)

    return () => {
      isMounted = false
      subscription.unsubscribe()
      window.removeEventListener("freshcart:unauthorized", onUnauthorized)
    }
  }, [syncFromBackend, clearSession])

  const login = React.useCallback(
    async (email: string, password: string): Promise<SessionUser> => {
      const cleanEmail = email.trim().toLowerCase()
      if (!cleanEmail || !password) throw new Error("Email and password are required")

      // 1. Backend password authentication (authoritative credentials).
      try {
        const res = await authApi.login({ email: cleanEmail, password })
        setToken(res.token)
        setTokenState(res.token)
        const u = mapSessionUser(res.user)
        persistUser(u)
        return u
      } catch (backendErr: any) {
        // 2. Supabase Auth accounts can sign in through Supabase and then exchange
        // the verified token for a backend session.
        const { data, error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password })
        if (error || !data?.session?.access_token) {
          throw new Error(backendErr?.message || "Invalid email or password")
        }
        const u = await syncFromBackend(data.session.access_token)
        if (!u) throw new Error("Your account is not active. Please contact support.")
        return u
      }
    },
    [persistUser, syncFromBackend]
  )

  const register = React.useCallback(
    async (data: { name: string; email: string; password: string; phone?: string }): Promise<SessionUser> => {
      const cleanEmail = data.email.trim().toLowerCase()
      if (!data.password || data.password.length < 8) {
        throw new Error("Password must be at least 8 characters")
      }

      const res = await authApi.register({
        name: data.name,
        email: cleanEmail,
        password: data.password,
        phone: data.phone,
      })

      setToken(res.token)
      setTokenState(res.token)
      const u = mapSessionUser(res.user)
      persistUser(u)
      return u
    },
    [persistUser]
  )

  const signOut = React.useCallback(async () => {
    try {
      await supabase.auth.signOut()
    } catch (err) {
      console.warn("Supabase signOut error:", err)
    }
    clearSession()
  }, [clearSession])

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        login,
        register,
        signOut,
        isSignedIn: !!user,
        isAuthenticated: !!user,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = React.useContext(AuthContext)
  if (!ctx) throw new Error("useAuth must be used within AuthProvider")
  return ctx
}
