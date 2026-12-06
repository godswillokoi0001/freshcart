import { Request, Response, NextFunction } from "express"
import jwt from "jsonwebtoken"
import bcrypt from "bcryptjs"
import { supabase, isSupabaseConfigured } from "./supabase"
import { query } from "./db"

// Lazy validation: we do NOT throw at module load time. This allows the Express
// server and Vercel serverless function to import and load, even when AUTH_SECRET
// is missing in the environment. The error surfaces on the first request that
// requires JWT operations (login, register, token refresh).
let jwtSecretValidated = false
let jwtSecretError: Error | null = null

function ensureJWTSecret() {
  if (jwtSecretValidated) return
  jwtSecretValidated = true

  const JWT_SECRET = process.env.AUTH_SECRET || ""

  if (!JWT_SECRET) {
    jwtSecretError = new Error(
      "AUTH_SECRET is not configured. Set a strong random AUTH_SECRET in the environment before starting FreshCart."
    )
  }

  if (process.env.NODE_ENV === "production" && JWT_SECRET.length < 32) {
    if (!jwtSecretError) jwtSecretError = new Error("AUTH_SECRET must be at least 32 characters in production.")
  }

  if (jwtSecretError) throw jwtSecretError
}

// Helper to get JWT secret (validated)
function getJWTSecret(): string {
  ensureJWTSecret()
  return process.env.AUTH_SECRET || ""
}

export interface AuthUser {
  id: string
  email: string
  name: string
  role: "customer" | "admin" | "staff" | "rider" | "super-admin"
  staffRole?: string
  phone?: string
  status?: string
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser
    }
  }
}

export async function hashPassword(plainText: string): Promise<string> {
  const salt = await bcrypt.genSalt(10)
  return bcrypt.hash(plainText, salt)
}

export async function comparePassword(plainText: string, hash: string): Promise<boolean> {
  if (!hash) return false
  return bcrypt.compare(plainText, hash)
}

export function generateToken(user: AuthUser): string {
  // Validate JWT_SECRET lazily on first token generation
  ensureJWTSecret()
  // Only identity is signed. Role and status are re-read from the database on
  // every request so a stale token cannot retain escalated privileges.
  return jwt.sign({ id: user.id, email: user.email }, getJWTSecret(), { expiresIn: "7d" })
}

/**
 * Loads the authoritative account record for an authenticated identity.
 * Returns null when the account is missing, deactivated, or suspended.
 */
async function loadAuthoritativeUser(id: string, email?: string): Promise<AuthUser | null> {
  const res = await query(
    `SELECT u.id, u.email, u.full_name, u.phone, u.role, u.status, sp.staff_role
     FROM users u
     LEFT JOIN staff_profiles sp ON sp.user_id = u.id
     WHERE u.id::text = $1 OR u.email = $2
     LIMIT 1;`,
    [id, email || ""]
  )

  if (res.rows.length === 0) return null

  const row = res.rows[0]
  const status = (row.status || "ACTIVE").toUpperCase()
  if (status !== "ACTIVE") return null

  return {
    id: row.id,
    email: row.email,
    name: row.full_name || row.email.split("@")[0],
    role: (row.role as AuthUser["role"]) || "customer",
    staffRole: row.staff_role || undefined,
    phone: row.phone || "",
    status,
  }
}

export async function resolveAuthUser(token: string): Promise<AuthUser | null> {
  // 1. Local JWT issued by the FreshCart backend.
  try {
    const decoded = jwt.verify(token, getJWTSecret()) as any
    if (decoded && typeof decoded.id === "string") {
      // Fail closed if the database is unreachable: do not trust token claims.
      return await loadAuthoritativeUser(decoded.id, decoded.email)
    }
  } catch {
    // Not a local JWT or expired — fall through to Supabase verification.
  }

  // 2. Supabase Auth access token.
  if (!isSupabaseConfigured()) return null
  try {
    const { data, error } = await supabase.auth.getUser(token)
    if (error || !data?.user?.id) return null

    const user = await loadAuthoritativeUser(data.user.id, data.user.email || undefined)
    if (!user) return null
    return user
  } catch (err) {
    console.warn("Supabase token resolve error:", err)
    return null
  }
}

export async function authenticateToken(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization
  const token = authHeader && authHeader.startsWith("Bearer ") ? authHeader.substring(7) : null

  if (!token) {
    res.status(401).json({ error: "Authentication required" })
    return
  }

  let user: AuthUser | null = null
  try {
    user = await resolveAuthUser(token)
  } catch (err) {
    console.error("Authentication lookup failed:", err)
    res.status(503).json({ error: "Authentication service unavailable" })
    return
  }

  if (!user) {
    res.status(401).json({ error: "Invalid, expired, or inactive session" })
    return
  }

  req.user = user
  next()
}

export async function optionalToken(req: Request, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization
  const token = authHeader && authHeader.startsWith("Bearer ") ? authHeader.substring(7) : null

  if (token) {
    try {
      const user = await resolveAuthUser(token)
      if (user) req.user = user
    } catch {
      // Anonymous access continues; protected routes use authenticateToken.
    }
  }
  next()
}

export function requireRole(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({ error: "Authentication required" })
      return
    }

    if (req.user.status && req.user.status.toUpperCase() !== "ACTIVE") {
      res.status(403).json({ error: "Account is not active" })
      return
    }

    // super-admin can access admin and staff capabilities.
    const userRole = req.user.role
    const isSuperAdmin = userRole === "super-admin"
    const allowed =
      roles.includes(userRole) || (isSuperAdmin && (roles.includes("admin") || roles.includes("staff")))

    if (!allowed) {
      res.status(403).json({ error: "Forbidden: insufficient permissions" })
      return
    }

    next()
  }
}

export function isStaffRole(role: string): boolean {
  return role === "admin" || role === "super-admin" || role === "staff"
}