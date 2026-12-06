import { Router, Request, Response } from "express"
import { query, getClient } from "../db"
import { authenticateToken, requireRole } from "../auth"
import { appendTimeline, recordStatusHistory } from "../lib/fulfilment"
import { writeAudit } from "../lib/audit"

export const warehouseRouter = Router()

// Get warehouse packing & fulfillment queue
warehouseRouter.get("/queue", authenticateToken, requireRole("admin", "staff"), async (_req: Request, res: Response) => {
  try {
    const ordersRes = await query(
      `SELECT o.id, o.order_number as "orderNumber", o.customer_name as "customerName",
              o.customer_phone as "customerPhone", o.delivery_slot as "deliverySlot",
              o.delivery_notes as "deliveryNotes", o.status, o.created_at as "createdAt",
              o.total::float
       FROM orders o
       WHERE o.status IN ('CONFIRMED', 'PREPARING', 'PACKED', 'READY_FOR_PICKUP')
       ORDER BY o.created_at ASC;`
    )

    const orders = ordersRes.rows
    if (orders.length > 0) {
      const orderIds = orders.map((o) => o.id)
      const itemsRes = await query(
        `SELECT order_id as "orderId", product_id as "productId", name, brand, unit,
                price::float, quantity, image_url as "imageUrl",
                picked_status as "pickedStatus", substitution_note as "substitutionNote"
         FROM order_items WHERE order_id = ANY($1);`,
        [orderIds]
      )

      const itemsMap: Record<string, any[]> = {}
      for (const item of itemsRes.rows) (itemsMap[item.orderId] ||= []).push(item)
      for (const o of orders) o.items = itemsMap[o.id] || []
    }

    res.json(orders)
  } catch (error: any) {
    console.error("Warehouse queue error:", error)
    res.status(500).json({ error: "Failed to fetch warehouse queue" })
  }
})

async function loadOrderForUpdate(client: any, id: string) {
  const res = await client.query("SELECT * FROM orders WHERE id::text = $1 OR order_number = $1 FOR UPDATE;", [id])
  return res.rows[0] as any | undefined
}

// Mark order as Being Prepared
warehouseRouter.post("/orders/:id/start-prep", authenticateToken, requireRole("admin", "staff"), async (req: Request, res: Response) => {
  const client = await getClient()
  try {
    const id = String(req.params.id)
    await client.query("BEGIN")
    const order = await loadOrderForUpdate(client, id)
    if (!order) {
      await client.query("ROLLBACK")
      res.status(404).json({ error: "Order not found" })
      return
    }
    if (order.status !== "CONFIRMED") {
      await client.query("ROLLBACK")
      res.status(409).json({ error: `Only confirmed orders can start preparation (current: ${order.status})` })
      return
    }

    await client.query("UPDATE orders SET status = 'PREPARING', updated_at = NOW() WHERE id = $1;", [order.id])
    await appendTimeline(client, order.id, "Being Prepared", "Fulfillment staff started picking groceries")
    await recordStatusHistory(client, order.id, order.status, "PREPARING", req.user)
    await client.query("UPDATE staff_profiles SET last_active = NOW() WHERE user_id = $1;", [req.user!.id])
    await client.query("COMMIT")

    await writeAudit(req.user, "WAREHOUSE_START_PREP", "orders", order.id)
    res.json({ success: true, message: "Order marked as PREPARING" })
  } catch (error: any) {
    await client.query("ROLLBACK").catch(() => {})
    console.error("Start prep error:", error)
    res.status(500).json({ error: "Failed to update order to PREPARING" })
  } finally {
    client.release()
  }
})

// Complete packing for order items
warehouseRouter.post("/orders/:id/pack", authenticateToken, requireRole("admin", "staff"), async (req: Request, res: Response) => {
  const client = await getClient()
  try {
    const id = String(req.params.id)
    const { items } = req.body || {}

    await client.query("BEGIN")
    const order = await loadOrderForUpdate(client, id)
    if (!order) {
      await client.query("ROLLBACK")
      res.status(404).json({ error: "Order not found" })
      return
    }
    if (order.status !== "PREPARING") {
      await client.query("ROLLBACK")
      res.status(409).json({ error: `Only orders in PREPARING can be packed (current: ${order.status})` })
      return
    }

    if (items !== undefined) {
      if (!Array.isArray(items)) {
        await client.query("ROLLBACK")
        res.status(400).json({ error: "items must be an array" })
        return
      }
      const validPicked = ["PICKED", "OUT_OF_STOCK", "SUBSTITUTED"]
      for (const itm of items) {
        if (!itm || typeof itm.productId !== "string") {
          await client.query("ROLLBACK")
          res.status(400).json({ error: "Each packed item needs a productId" })
          return
        }
        if (itm.pickedStatus !== undefined && !validPicked.includes(itm.pickedStatus)) {
          await client.query("ROLLBACK")
          res.status(400).json({ error: "Invalid picked status" })
          return
        }
        await client.query(
          `UPDATE order_items
           SET picked_status = COALESCE($1, picked_status),
               substitution_note = COALESCE($2, substitution_note)
           WHERE order_id = $3 AND product_id = $4;`,
          [itm.pickedStatus || null, itm.substitutionNote || null, order.id, itm.productId]
        )
      }
    }

    // Every line must have an explicit pick result before the order is sealed.
    const unpicked = await client.query(
      `SELECT COUNT(*)::int AS count FROM order_items
       WHERE order_id = $1 AND (picked_status IS NULL OR picked_status = 'PENDING');`,
      [order.id]
    )
    if (unpicked.rows[0].count > 0) {
      await client.query("ROLLBACK")
      res.status(400).json({ error: "All order items must be picked or marked out of stock before packing" })
      return
    }

    await client.query("UPDATE orders SET status = 'PACKED', updated_at = NOW() WHERE id = $1;", [order.id])
    await appendTimeline(client, order.id, "Packing Completed", "All groceries picked, verified, and safely packed")
    await recordStatusHistory(client, order.id, order.status, "PACKED", req.user)
    await client.query("UPDATE staff_profiles SET orders_fulfilled = orders_fulfilled + 1, last_active = NOW() WHERE user_id = $1;", [
      req.user!.id,
    ])

    await client.query("COMMIT")
    await writeAudit(req.user, "WAREHOUSE_PACKED", "orders", order.id)
    res.json({ success: true, message: "Order packed successfully" })
  } catch (error: any) {
    await client.query("ROLLBACK").catch(() => {})
    console.error("Pack order error:", error)
    res.status(500).json({ error: "Failed to pack order" })
  } finally {
    client.release()
  }
})

// Mark ready for pickup / rider dispatch
warehouseRouter.post("/orders/:id/ready-dispatch", authenticateToken, requireRole("admin", "staff"), async (req: Request, res: Response) => {
  const client = await getClient()
  try {
    const id = String(req.params.id)
    await client.query("BEGIN")
    const order = await loadOrderForUpdate(client, id)
    if (!order) {
      await client.query("ROLLBACK")
      res.status(404).json({ error: "Order not found" })
      return
    }
    if (order.status !== "PACKED") {
      await client.query("ROLLBACK")
      res.status(409).json({ error: `Only packed orders can be marked ready (current: ${order.status})` })
      return
    }

    await client.query("UPDATE orders SET status = 'READY_FOR_PICKUP', updated_at = NOW() WHERE id = $1;", [order.id])
    await appendTimeline(client, order.id, "Ready for Dispatch", "Awaiting rider pickup at supermarket hub")
    await recordStatusHistory(client, order.id, order.status, "READY_FOR_PICKUP", req.user)
    await client.query("COMMIT")

    await writeAudit(req.user, "WAREHOUSE_READY", "orders", order.id)
    res.json({ success: true, message: "Order marked READY_FOR_PICKUP" })
  } catch (error: any) {
    await client.query("ROLLBACK").catch(() => {})
    console.error("Ready dispatch error:", error)
    res.status(500).json({ error: "Failed to mark order ready for dispatch" })
  } finally {
    client.release()
  }
})
