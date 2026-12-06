import { Router, Request, Response } from "express"
import { getClient } from "../db"
import { authenticateToken } from "../auth"
import { writeAudit } from "../lib/audit"

export const addressRouter = Router()

const ADDRESS_COLUMNS = `id, label, full_name as "fullName", phone, line1, line2, city, state, is_default as "isDefault", created_at as "createdAt"`

// List customer's addresses
addressRouter.get("/", authenticateToken, async (req: Request, res: Response) => {
  const client = await getClient()
  try {
    const result = await client.query(
      `SELECT ${ADDRESS_COLUMNS} FROM addresses WHERE user_id = $1 ORDER BY is_default DESC, created_at DESC;`,
      [req.user!.id]
    )
    res.json(result.rows)
  } catch (error: any) {
    console.error("Fetch addresses error:", error)
    res.status(500).json({ error: "Failed to fetch addresses" })
  } finally {
    client.release()
  }
})

// Create new address — default switching is atomic.
addressRouter.post("/", authenticateToken, async (req: Request, res: Response) => {
  const client = await getClient()
  try {
    const userId = req.user!.id
    const { label, fullName, phone, line1, line2, city, state, isDefault } = req.body || {}

    if (!fullName || !phone || !line1) {
      res.status(400).json({ error: "Full name, phone, and address line 1 are required" })
      return
    }

    await client.query("BEGIN")

    const countRes = await client.query("SELECT COUNT(*)::int AS count FROM addresses WHERE user_id = $1;", [userId])
    const shouldBeDefault = Boolean(isDefault) || countRes.rows[0].count === 0

    if (shouldBeDefault) {
      await client.query("UPDATE addresses SET is_default = false WHERE user_id = $1;", [userId])
    }

    const insertRes = await client.query(
      `INSERT INTO addresses (user_id, label, full_name, phone, line1, line2, city, state, is_default)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING ${ADDRESS_COLUMNS};`,
      [
        userId,
        label || "Home",
        String(fullName).trim(),
        String(phone).trim(),
        String(line1).trim(),
        line2 ? String(line2).trim() : null,
        city || "Lagos",
        state || "Lagos State",
        shouldBeDefault,
      ]
    )

    await client.query("COMMIT")
    await writeAudit(req.user, "ADDRESS_CREATED", "addresses", insertRes.rows[0].id)
    res.status(201).json(insertRes.rows[0])
  } catch (error: any) {
    await client.query("ROLLBACK").catch(() => {})
    console.error("Create address error:", error)
    res.status(500).json({ error: "Failed to create address" })
  } finally {
    client.release()
  }
})

// Update address
addressRouter.put("/:id", authenticateToken, async (req: Request, res: Response) => {
  const client = await getClient()
  try {
    const userId = req.user!.id
    const id = String(req.params.id)
    const { label, fullName, phone, line1, line2, city, state, isDefault } = req.body || {}

    await client.query("BEGIN")

    if (isDefault === true) {
      await client.query("UPDATE addresses SET is_default = false WHERE user_id = $1;", [userId])
    }

    const updateRes = await client.query(
      `UPDATE addresses
       SET label = COALESCE($1, label),
           full_name = COALESCE($2, full_name),
           phone = COALESCE($3, phone),
           line1 = COALESCE($4, line1),
           line2 = COALESCE($5, line2),
           city = COALESCE($6, city),
           state = COALESCE($7, state),
           is_default = COALESCE($8, is_default)
       WHERE id = $9 AND user_id = $10
       RETURNING ${ADDRESS_COLUMNS};`,
      [label, fullName, phone, line1, line2, city, state, isDefault, id, userId]
    )

    if (updateRes.rows.length === 0) {
      await client.query("ROLLBACK")
      res.status(404).json({ error: "Address not found or unauthorized" })
      return
    }

    await client.query("COMMIT")
    await writeAudit(req.user, "ADDRESS_UPDATED", "addresses", id)
    res.json(updateRes.rows[0])
  } catch (error: any) {
    await client.query("ROLLBACK").catch(() => {})
    console.error("Update address error:", error)
    res.status(500).json({ error: "Failed to update address" })
  } finally {
    client.release()
  }
})

// Set address as default
addressRouter.post("/:id/default", authenticateToken, async (req: Request, res: Response) => {
  const client = await getClient()
  try {
    const userId = req.user!.id
    const id = String(req.params.id)

    await client.query("BEGIN")

    const owned = await client.query("SELECT id FROM addresses WHERE id = $1 AND user_id = $2 FOR UPDATE;", [id, userId])
    if (owned.rows.length === 0) {
      await client.query("ROLLBACK")
      res.status(404).json({ error: "Address not found or unauthorized" })
      return
    }

    await client.query("UPDATE addresses SET is_default = (id = $1) WHERE user_id = $2;", [id, userId])
    await client.query("COMMIT")

    await writeAudit(req.user, "ADDRESS_DEFAULT_SET", "addresses", id)
    res.json({ success: true, message: "Default address updated" })
  } catch (error: any) {
    await client.query("ROLLBACK").catch(() => {})
    console.error("Set default address error:", error)
    res.status(500).json({ error: "Failed to set default address" })
  } finally {
    client.release()
  }
})

// Delete address
addressRouter.delete("/:id", authenticateToken, async (req: Request, res: Response) => {
  const client = await getClient()
  try {
    const userId = req.user!.id
    const id = String(req.params.id)

    await client.query("BEGIN")

    const delRes = await client.query(
      "DELETE FROM addresses WHERE id = $1 AND user_id = $2 RETURNING id, is_default;",
      [id, userId]
    )

    if (delRes.rows.length === 0) {
      await client.query("ROLLBACK")
      res.status(404).json({ error: "Address not found or unauthorized" })
      return
    }

    if (delRes.rows[0].is_default) {
      await client.query(
        `UPDATE addresses SET is_default = true
         WHERE id = (SELECT id FROM addresses WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1);`,
        [userId]
      )
    }

    await client.query("COMMIT")
    await writeAudit(req.user, "ADDRESS_DELETED", "addresses", id)
    res.json({ success: true, message: "Address deleted" })
  } catch (error: any) {
    await client.query("ROLLBACK").catch(() => {})
    console.error("Delete address error:", error)
    res.status(500).json({ error: "Failed to delete address" })
  } finally {
    client.release()
  }
})
