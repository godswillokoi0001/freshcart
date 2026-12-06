import { Router, Request, Response } from "express"
import crypto from "crypto"
import { query, getClient } from "../db"
import {
  authenticateToken,
  resolveAuthUser,
  generateToken,
  comparePassword,
  hashPassword,
  type AuthUser,
} from "../auth"
import { sendWelcomeEmail, sendVerificationCodeEmail, sendPasswordResetSuccessEmail } from "../email"
import { rateLimit } from "../lib/rateLimit"
import { writeAudit } from "../lib/audit"

export const authRouter = Router()

function generateCode(): string {
  // Cryptographically secure 6-digit code.
  return crypto.randomInt(100000, 1000000).toString()
}

/** Issues a session for an authoritative user row. */
function toAuthUser(row: any): AuthUser {
  return {
    id: row.id,
    email: row.email,
    name: row.full_name || row.email.split("@")[0],
    role: row.role || "customer",
    staffRole: row.staff_role || undefined,
    phone: row.phone || "",
    status: (row.status || "ACTIVE").toUpperCase(),
  }
}

function sessionResponse(user: AuthUser) {
  return {
    token: generateToken(user),
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone || "",
      role: user.role,
      status: user.status || "ACTIVE",
    },
  }
}

// Register: always creates a customer. Role can never be supplied by the client.
authRouter.post("/register", rateLimit({ windowMs: 60 * 60 * 1000, max: 10, bucket: "register" }), async (req: Request, res: Response) => {
  const client = await getClient()
  try {
    const { name, email, phone, password } = req.body || {}

    if (!email || typeof email !== "string" || !email.includes("@")) {
      res.status(400).json({ error: "A valid email address is required" })
      return
    }
    if (!password || typeof password !== "string" || password.length < 8) {
      res.status(400).json({ error: "Password must be at least 8 characters" })
      return
    }

    const cleanEmail = email.toLowerCase().trim()
    const cleanName = typeof name === "string" && name.trim() ? name.trim() : cleanEmail.split("@")[0]
    const cleanPhone = typeof phone === "string" ? phone.trim() : null

    await client.query("BEGIN")

    const existing = await client.query(
      `SELECT 1 FROM users WHERE lower(email) = $1 UNION SELECT 1 FROM profiles WHERE lower(email) = $1 LIMIT 1;`,
      [cleanEmail]
    )
    if (existing.rows.length > 0) {
      await client.query("ROLLBACK")
      res.status(409).json({ error: "An account with this email already exists" })
      return
    }

    const userId = crypto.randomUUID()
    const passHash = await hashPassword(password)

    // Both tables share the same UUID so every foreign key resolves to one identity.
    await client.query(
      `INSERT INTO profiles (id, email, full_name, phone, role, status)
       VALUES ($1, $2, $3, $4, 'customer', 'ACTIVE');`,
      [userId, cleanEmail, cleanName, cleanPhone]
    )
    await client.query(
      `INSERT INTO users (id, email, password_hash, full_name, phone, role, status)
       VALUES ($1, $2, $3, $4, $5, 'customer', 'ACTIVE');`,
      [userId, cleanEmail, passHash, cleanName, cleanPhone]
    )

    await client.query("COMMIT")

    const authUser: AuthUser = {
      id: userId,
      email: cleanEmail,
      name: cleanName,
      role: "customer",
      phone: cleanPhone || "",
      status: "ACTIVE",
    }

    sendWelcomeEmail(cleanEmail, cleanName).catch((emailErr) => {
      console.warn("Failed to dispatch welcome email:", emailErr)
    })

    await writeAudit(authUser, "ACCOUNT_REGISTERED", "users", userId, { email: cleanEmail })

    res.status(201).json(sessionResponse(authUser))
  } catch (error: any) {
    await client.query("ROLLBACK").catch(() => {})
    console.error("Registration error:", error)
    // Unique races surface here rather than as a fabricated success.
    if (error?.code === "23505") {
      res.status(409).json({ error: "An account with this email already exists" })
      return
    }
    res.status(500).json({ error: "Registration failed. Please try again." })
  } finally {
    client.release()
  }
})

// Login: verifies the stored password hash. No demo accounts, no universal password,
// and no account is created for an unknown email.
authRouter.post("/login", rateLimit({ windowMs: 15 * 60 * 1000, max: 10, bucket: "login" }), async (req: Request, res: Response) => {
  try {
    const { email, password, supabaseToken } = req.body || {}

    // Supabase-authenticated session exchange.
    const bearer = supabaseToken || (req.headers.authorization?.startsWith("Bearer ") ? req.headers.authorization.substring(7) : null)
    if (!email && bearer) {
      const user = await resolveAuthUser(bearer)
      if (!user) {
        res.status(401).json({ error: "Invalid or expired authentication session" })
        return
      }
      res.json(sessionResponse(user))
      return
    }

    if (typeof email !== "string" || typeof password !== "string" || !password) {
      res.status(400).json({ error: "Email and password are required" })
      return
    }

    const cleanEmail = email.toLowerCase().trim()

    const userRes = await query(
      `SELECT u.id, u.email, u.password_hash, u.full_name, u.phone, u.role, u.status, sp.staff_role
       FROM users u
       LEFT JOIN staff_profiles sp ON sp.user_id = u.id
       WHERE lower(u.email) = $1
       LIMIT 1;`,
      [cleanEmail]
    )

    const row = userRes.rows[0]
    const passwordValid = row ? await comparePassword(password, row.password_hash) : false

    if (!row || !passwordValid) {
      await writeAudit(undefined, "LOGIN_FAILED", "users", row?.id || null, { email: cleanEmail }, "FAILED")
      res.status(401).json({ error: "Invalid email or password" })
      return
    }

    if ((row.status || "ACTIVE").toUpperCase() !== "ACTIVE") {
      res.status(403).json({ error: "This account has been suspended. Please contact support." })
      return
    }

    const authUser = toAuthUser(row)
    await writeAudit(authUser, "LOGIN_SUCCEEDED", "users", authUser.id)

    res.json(sessionResponse(authUser))
  } catch (error: any) {
    console.error("Login error:", error)
    res.status(500).json({ error: "Login failed. Please try again." })
  }
})

// Current user verification — status and role come from the database.
authRouter.get("/me", authenticateToken, (req: Request, res: Response) => {
  res.json({
    user: {
      id: req.user!.id,
      name: req.user!.name,
      email: req.user!.email,
      phone: req.user!.phone || "",
      role: req.user!.role,
      status: req.user!.status || "ACTIVE",
    },
  })
})

// Request a verification code. Responses are deliberately identical for
// unknown and known addresses to prevent account enumeration.
authRouter.post(
  ["/forgot-password", "/send-code"],
  rateLimit({ windowMs: 15 * 60 * 1000, max: 5, bucket: "send-code" }),
  async (req: Request, res: Response) => {
    const genericResponse = {
      success: true,
      message: "If an account exists with this email, a 6-digit verification code has been sent.",
    }
    try {
      const { email, type = "RESET_PASSWORD" } = req.body || {}
      if (typeof email !== "string" || !email.includes("@")) {
        res.status(400).json({ error: "A valid email address is required" })
        return
      }

      const allowedTypes = ["RESET_PASSWORD", "LOGIN_OTP", "SIGNUP_VERIFY"]
      const codeType = allowedTypes.includes(type) ? type : "RESET_PASSWORD"
      const cleanEmail = email.toLowerCase().trim()

      const userRes = await query("SELECT full_name FROM users WHERE lower(email) = $1 LIMIT 1;", [cleanEmail])
      if (userRes.rows.length === 0) {
        res.json(genericResponse)
        return
      }

      const code = generateCode()

      // Invalidate any previous outstanding codes for this address/type.
      await query("UPDATE verification_codes SET used = TRUE WHERE lower(email) = $1 AND type = $2 AND used = FALSE;", [
        cleanEmail,
        codeType,
      ])

      await query(
        `INSERT INTO verification_codes (email, code, type, expires_at)
         VALUES ($1, $2, $3, NOW() + INTERVAL '15 minutes');`,
        [cleanEmail, code, codeType]
      )

      const customerName = userRes.rows[0].full_name || undefined
      await sendVerificationCodeEmail(cleanEmail, code, codeType as any, customerName)

      res.json(genericResponse)
    } catch (error: any) {
      console.error("Send verification code error:", error)
      res.status(500).json({ error: "Failed to dispatch verification code. Please try again." })
    }
  }
)

// Verify a code without consuming it (used by the reset form's first step).
authRouter.post("/verify-code", rateLimit({ windowMs: 15 * 60 * 1000, max: 15, bucket: "verify-code" }), async (req: Request, res: Response) => {
  try {
    const { email, code } = req.body || {}
    if (typeof email !== "string" || typeof code !== "string") {
      res.status(400).json({ error: "Email and 6-digit verification code are required" })
      return
    }

    const cleanEmail = email.toLowerCase().trim()
    const cleanCode = code.trim()

    const dbRes = await query(
      `SELECT id FROM verification_codes
       WHERE lower(email) = $1 AND code = $2 AND used = FALSE AND expires_at > NOW()
       ORDER BY created_at DESC LIMIT 1;`,
      [cleanEmail, cleanCode]
    )

    if (dbRes.rows.length === 0) {
      res.status(400).json({ error: "Invalid or expired verification code. Please request a new one." })
      return
    }

    res.json({ valid: true, message: "Verification code is valid" })
  } catch (error: any) {
    console.error("Verify code error:", error)
    res.status(500).json({ error: "Verification failed" })
  }
})

// Reset the password using a single-use code. The code is consumed atomically.
authRouter.post("/reset-password", rateLimit({ windowMs: 15 * 60 * 1000, max: 10, bucket: "reset-password" }), async (req: Request, res: Response) => {
  const client = await getClient()
  try {
    const { email, code, newPassword } = req.body || {}
    if (typeof email !== "string" || typeof code !== "string" || typeof newPassword !== "string") {
      res.status(400).json({ error: "Email, code, and new password are required" })
      return
    }
    if (newPassword.length < 8) {
      res.status(400).json({ error: "Password must be at least 8 characters" })
      return
    }

    const cleanEmail = email.toLowerCase().trim()
    const cleanCode = code.trim()

    await client.query("BEGIN")

    const codeRes = await client.query(
      `UPDATE verification_codes
       SET used = TRUE
       WHERE id = (
         SELECT id FROM verification_codes
         WHERE lower(email) = $1 AND code = $2 AND used = FALSE AND expires_at > NOW()
           AND type IN ('RESET_PASSWORD', 'LOGIN_OTP')
         ORDER BY created_at DESC
         LIMIT 1
         FOR UPDATE
       )
       RETURNING id;`,
      [cleanEmail, cleanCode]
    )

    if (codeRes.rows.length === 0) {
      await client.query("ROLLBACK")
      res.status(400).json({ error: "Invalid or expired verification code." })
      return
    }

    const userRes = await client.query(
      `SELECT id, email, full_name, phone, role, status, sp.staff_role
       FROM users u LEFT JOIN staff_profiles sp ON sp.user_id = u.id
       WHERE lower(email) = $1 LIMIT 1;`,
      [cleanEmail]
    )

    if (userRes.rows.length === 0) {
      await client.query("ROLLBACK")
      res.status(400).json({ error: "Invalid or expired verification code." })
      return
    }

    const row = userRes.rows[0]
    const newHash = await hashPassword(newPassword)
    await client.query("UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2;", [newHash, row.id])

    // Invalidate every other outstanding code for this address.
    await client.query("UPDATE verification_codes SET used = TRUE WHERE lower(email) = $1 AND used = FALSE;", [cleanEmail])

    await client.query("COMMIT")

    const authUser = toAuthUser(row)
    await writeAudit(authUser, "PASSWORD_RESET", "users", row.id)

    sendPasswordResetSuccessEmail(cleanEmail, row.full_name).catch((e) => console.warn("Reset email warning:", e))

    res.json({
      success: true,
      message: "Your password has been updated successfully.",
      ...sessionResponse(authUser),
    })
  } catch (error: any) {
    await client.query("ROLLBACK").catch(() => {})
    console.error("Password reset error:", error)
    res.status(500).json({ error: "Password reset request failed" })
  } finally {
    client.release()
  }
})
