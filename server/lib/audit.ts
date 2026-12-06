import { query } from "../db"
import type { AuthUser } from "../auth"

/**
 * Records an audit entry. Audit failures are logged but never mask the
 * outcome of the business operation that triggered them.
 */
export async function writeAudit(
  user: AuthUser | undefined,
  action: string,
  resource: string,
  resourceId: string | null,
  details?: Record<string, unknown>,
  status: "SUCCESS" | "FAILED" = "SUCCESS"
): Promise<void> {
  try {
    await query(
      `INSERT INTO audit_logs (user_id, user_email, role, action, resource, resource_id, status, details)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8);`,
      [
        user?.id || null,
        user?.email || null,
        user?.role || null,
        action,
        resource,
        resourceId,
        status,
        details ? JSON.stringify(details) : null,
      ]
    )
  } catch (err) {
    console.error("Audit log write failed:", err)
  }
}
