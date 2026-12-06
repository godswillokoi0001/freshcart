import { Router, Request, Response } from "express"
import { query, getClient } from "../db"
import { authenticateToken, requireRole } from "../auth"
import { uploadToStorage, getSignedProofUrl } from "../supabase"
import { sendOrderDeliveredEmail } from "../email"
import { appendTimeline, recordStatusHistory, notifyCustomer } from "../lib/fulfilment"
import { writeAudit } from "../lib/audit"

export const riderRouter = Router()

const DELIVERY_TRANSITIONS: Record<string, string[]> = {
  ASSIGNED: ["ACCEPTED"],
  ACCEPTED: ["GO_TO_STORE"],
  GO_TO_STORE: ["PICKED_UP"],
  PICKED_UP: ["OUT_FOR_DELIVERY"],
  OUT_FOR_DELIVERY: ["DELIVERED"],
  DELIVERED: [],
  UNASSIGNED: [],
}

const DELIVERY_TIMESTAMPS: Record<string, string> = {
  ACCEPTED: "accepted_at = NOW()",
  PICKED_UP: "picked_up_at = NOW()",
}

// List deliveries. Riders only ever see assignments made to them.
riderRouter.get("/deliveries", authenticateToken, requireRole("admin", "rider"), async (req: Request, res: Response) => {
  try {
    const user = req.user!
    const params: any[] = []
    let filterClause = ""

    if (user.role === "rider") {
      filterClause = "WHERE da.rider_id = $1"
      params.push(user.id)
    }

    const result = await query(
      `SELECT da.id, da.order_id as "orderId", da.rider_id as "riderId",
              da.status, da.assigned_at as "assignedAt", da.delivery_fee::float as "deliveryFee",
              o.order_number as "orderNumber", o.customer_name as "customerName",
              o.customer_phone as "customerPhone", o.address, o.delivery_slot as "deliverySlot",
              o.delivery_notes as "deliveryNotes", o.total::float,
              (SELECT COUNT(*) FROM order_items WHERE order_id = o.id)::int as "itemsCount"
       FROM delivery_assignments da
       JOIN orders o ON o.id = da.order_id
       ${filterClause}
       ORDER BY da.created_at DESC;`,
      params
    )

    res.json(result.rows)
  } catch (error: any) {
    console.error("Fetch rider deliveries error:", error)
    res.status(500).json({ error: "Failed to fetch deliveries" })
  }
})

// Delivery detail — riders may only read their own assignment.
riderRouter.get("/deliveries/:id", authenticateToken, requireRole("admin", "rider"), async (req: Request, res: Response) => {
  try {
    const { id } = req.params
    const user = req.user!

    const result = await query(
      `SELECT da.id, da.order_id as "orderId", da.rider_id as "riderId",
              da.status, da.assigned_at as "assignedAt", da.delivery_fee::float as "deliveryFee",
              o.order_number as "orderNumber", o.customer_name as "customerName",
              o.customer_phone as "customerPhone", o.customer_email as "customerEmail",
              o.address, o.delivery_slot as "deliverySlot", o.delivery_notes as "deliveryNotes",
              o.total::float
       FROM delivery_assignments da
       JOIN orders o ON o.id = da.order_id
       WHERE (da.id::text = $1 OR o.id::text = $1 OR o.order_number = $1)
       LIMIT 1;`,
      [id]
    )

    if (result.rows.length === 0) {
      res.status(404).json({ error: "Delivery not found" })
      return
    }

    const delivery = result.rows[0]
    if (user.role === "rider" && delivery.riderId !== user.id) {
      res.status(403).json({ error: "This delivery is not assigned to you" })
      return
    }

    const itemsRes = await query(
      `SELECT product_id as "productId", name, brand, unit, quantity, price::float
       FROM order_items WHERE order_id = $1;`,
      [delivery.orderId]
    )
    delivery.items = itemsRes.rows

    const podRes = await query(
      `SELECT recipient_name as "recipientName", signature_url as "signatureUrl", delivered_at as "deliveredAt"
       FROM proof_of_delivery WHERE order_id = $1;`,
      [delivery.orderId]
    )
    if (podRes.rows.length > 0) {
      const pod = podRes.rows[0]
      pod.signatureUrl = (await getSignedProofUrl(pod.signatureUrl)) || null
      delivery.proofOfDelivery = pod
    }

    res.json(delivery)
  } catch (error: any) {
    console.error("Fetch delivery detail error:", error)
    res.status(500).json({ error: "Failed to fetch delivery details" })
  }
})

// Advance the delivery step with ownership and transition validation.
riderRouter.patch("/deliveries/:id/status", authenticateToken, requireRole("admin", "rider"), async (req: Request, res: Response) => {
  const client = await getClient()
  try {
    const { id } = req.params
    const { status } = req.body || {}
    const user = req.user!

    if (typeof status !== "string" || !Object.prototype.hasOwnProperty.call(DELIVERY_TRANSITIONS, status)) {
      res.status(400).json({ error: "Invalid delivery status" })
      return
    }

    await client.query("BEGIN")

    const daRes = await client.query(
      "SELECT * FROM delivery_assignments WHERE id::text = $1 OR order_id::text = $1 FOR UPDATE;",
      [id]
    )
    if (daRes.rows.length === 0) {
      await client.query("ROLLBACK")
      res.status(404).json({ error: "Delivery assignment not found" })
      return
    }

    const da = daRes.rows[0]

    if (user.role === "rider" && da.rider_id !== user.id) {
      await client.query("ROLLBACK")
      res.status(403).json({ error: "This delivery is not assigned to you" })
      return
    }
    if (!DELIVERY_TRANSITIONS[da.status]?.includes(status)) {
      await client.query("ROLLBACK")
      res.status(409).json({ error: `Cannot move a delivery from ${da.status} to ${status}` })
      return
    }

    const timestampSql = DELIVERY_TIMESTAMPS[status] ? `, ${DELIVERY_TIMESTAMPS[status]}` : ""
    await client.query(`UPDATE delivery_assignments SET status = $1 ${timestampSql} WHERE id = $2;`, [status, da.id])

    await client.query(
      `INSERT INTO delivery_status_history (delivery_id, old_status, new_status, rider_id, note)
       VALUES ($1, $2, $3, $4, $5);`,
      [da.id, da.status, status, user.id, `Updated by ${user.name}`]
    )

    if (status === "ACCEPTED") {
      await client.query("UPDATE rider_profiles SET rider_status = 'ON_DELIVERY' WHERE user_id = $1;", [user.id])
    }

    if (status === "OUT_FOR_DELIVERY") {
      const ordRes = await client.query("SELECT * FROM orders WHERE id = $1 FOR UPDATE;", [da.order_id])
      const order = ordRes.rows[0]
      if (!order) throw new Error("Order not found for delivery")

      await client.query(
        `UPDATE orders SET status = 'OUT_FOR_DELIVERY', rider_id = $1, rider_name = $2, updated_at = NOW() WHERE id = $3;`,
        [user.id, user.name, da.order_id]
      )
      await appendTimeline(client, da.order_id, "Out for Delivery", "Rider is on the way to the delivery address")
      await recordStatusHistory(client, da.order_id, order.status, "OUT_FOR_DELIVERY", user, "Rider dispatched")
      await notifyCustomer(
        client,
        order.customer_id,
        "Order Out for Delivery",
        `Order #${order.order_number} is on the way.`,
        `/orders/${order.order_number}`,
        "DELIVERY"
      )
    }

    await client.query("COMMIT")
    res.json({ success: true, status })
  } catch (error: any) {
    await client.query("ROLLBACK").catch(() => {})
    console.error("Update delivery status error:", error)
    res.status(500).json({ error: "Failed to update status" })
  } finally {
    client.release()
  }
})

// Submit proof of delivery. The signature is uploaded to a private bucket and
// the delivery rung is completed exactly once.
riderRouter.post(
  "/deliveries/:id/proof-of-delivery",
  authenticateToken,
  requireRole("admin", "rider"),
  async (req: Request, res: Response) => {
    const client = await getClient()
    try {
      const { id } = req.params
      const { recipientName, signatureBase64, deliveryNotes } = req.body || {}
      const user = req.user!

      if (typeof recipientName !== "string" || !recipientName.trim()) {
        res.status(400).json({ error: "Recipient name is required" })
        return
      }
      if (typeof signatureBase64 !== "string" || !/^data:image\/(png|jpeg|webp);base64,/.test(signatureBase64)) {
        res.status(400).json({ error: "A valid customer signature image is required" })
        return
      }

      await client.query("BEGIN")

      const daRes = await client.query(
        "SELECT * FROM delivery_assignments WHERE id::text = $1 OR order_id::text = $1 FOR UPDATE;",
        [id]
      )
      if (daRes.rows.length === 0) {
        await client.query("ROLLBACK")
        res.status(404).json({ error: "Delivery assignment not found" })
        return
      }

      const da = daRes.rows[0]
      if (user.role === "rider" && da.rider_id !== user.id) {
        await client.query("ROLLBACK")
        res.status(403).json({ error: "This delivery is not assigned to you" })
        return
      }
      if (da.status === "DELIVERED") {
        await client.query("ROLLBACK")
        res.status(409).json({ error: "Proof of delivery has already been submitted for this order" })
        return
      }
      if (da.status !== "OUT_FOR_DELIVERY") {
        await client.query("ROLLBACK")
        res.status(409).json({ error: "Mark the delivery as out for delivery before submitting proof" })
        return
      }

      const ordRes = await client.query("SELECT * FROM orders WHERE id = $1 FOR UPDATE;", [da.order_id])
      const order = ordRes.rows[0]
      if (!order) {
        await client.query("ROLLBACK")
        res.status(404).json({ error: "Order not found" })
        return
      }
      if (order.status === "DELIVERED") {
        await client.query("ROLLBACK")
        res.status(409).json({ error: "This order has already been delivered" })
        return
      }
      if (order.status === "CANCELLED") {
        await client.query("ROLLBACK")
        res.status(409).json({ error: "Cancelled orders cannot receive proof of delivery" })
        return
      }

      // Upload outside the SQL transaction; failure aborts before any state change.
      const storedUrl = await uploadToStorage(
        "proof-of-delivery",
        `sig-${order.order_number}.png`,
        signatureBase64,
        "image/png"
      )

      await client.query(
        `INSERT INTO proof_of_delivery (order_id, rider_id, recipient_name, signature_url, delivery_notes)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (order_id) DO UPDATE SET
           recipient_name = EXCLUDED.recipient_name,
           signature_url = EXCLUDED.signature_url,
           delivery_notes = EXCLUDED.delivery_notes,
           delivered_at = NOW(),
           rider_id = EXCLUDED.rider_id;`,
        [order.id, user.id, recipientName.trim().slice(0, 120), storedUrl, typeof deliveryNotes === "string" ? deliveryNotes.slice(0, 500) : null]
      )

      await client.query(
        `UPDATE delivery_assignments SET status = 'DELIVERED', delivered_at = NOW(), rider_id = $1 WHERE id = $2;`,
        [user.id, da.id]
      )
      await client.query(
        `INSERT INTO delivery_status_history (delivery_id, old_status, new_status, rider_id, note)
         VALUES ($1, $2, 'DELIVERED', $3, $4);`,
        [da.id, da.status, user.id, `Proof of delivery received from ${recipientName.trim()}`]
      )

      await client.query("UPDATE orders SET status = 'DELIVERED', updated_at = NOW() WHERE id = $1;", [order.id])
      await appendTimeline(client, order.id, "Delivered", `Received by ${recipientName.trim()}`)
      await recordStatusHistory(client, order.id, order.status, "DELIVERED", user, "Proof of delivery submitted")
      await notifyCustomer(
        client,
        order.customer_id,
        "Order Delivered",
        `Order #${order.order_number} has been delivered.`,
        `/orders/${order.order_number}`,
        "DELIVERY"
      )

      // Earnings increment exactly once, guarded by the delivery row lock above.
      await client.query(
        `UPDATE rider_profiles
         SET deliveries_completed = deliveries_completed + 1,
             today_earnings = today_earnings + $1,
             week_earnings = week_earnings + $1,
             rider_status = 'AVAILABLE'
         WHERE user_id = $2;`,
        [da.delivery_fee || 1500, da.rider_id || user.id]
      )

      await client.query("COMMIT")

      await writeAudit(user, "PROOF_OF_DELIVERY_SUBMITTED", "orders", order.id, { recipientName: recipientName.trim() })

      if (order.customer_email) {
        sendOrderDeliveredEmail(order.customer_email, order.customer_name, order.order_number).catch((e) =>
          console.warn("Delivery email error:", e.message)
        )
      }

      const signedUrl = await getSignedProofUrl(storedUrl)

      res.json({
        success: true,
        signatureUrl: signedUrl,
        deliveredAt: new Date().toISOString(),
        message: "Proof of delivery submitted successfully",
      })
    } catch (error: any) {
      await client.query("ROLLBACK").catch(() => {})
      console.error("Proof of delivery error:", error)
      res.status(500).json({ error: error.message || "Failed to submit proof of delivery" })
    } finally {
      client.release()
    }
  }
)
