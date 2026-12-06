import { Router, Request, Response } from "express"
import { query, getClient } from "../db"
import { authenticateToken, optionalToken, type AuthUser } from "../auth"
import {
  sendOrderConfirmationEmail,
  sendOrderDispatchedEmail,
  sendOrderDeliveredEmail,
} from "../email"
import {
  calculateCouponDiscount,
  calculateDeliveryFee,
  DELIVERY_SLOTS,
  generateOrderNumber,
  isValidOrderStatus,
  normalizeCartItems,
  roleCanTransition,
  type OrderStatus,
} from "../lib/orderLogic"
import {
  appendTimeline,
  recordStatusHistory,
  notifyCustomer,
  releaseStockForOrder,
} from "../lib/fulfilment"
import { getSignedProofUrl } from "../supabase"
import { writeAudit } from "../lib/audit"
import { rateLimit } from "../lib/rateLimit"

export const orderRouter = Router()

const PAYMENT_METHODS = ["Card", "Bank Transfer", "Pay on Delivery"] as const

function isStaff(role: string): boolean {
  return role === "admin" || role === "super-admin" || role === "staff"
}

function staffCanTransition(role: string, to: OrderStatus): boolean {
  if (role === "staff") return to !== "DELIVERED" && to !== "CANCELLED"
  return true
}

/** Cancels unpaid card orders older than 60 minutes and releases their held stock. */
async function releaseExpiredPendingOrders(client: any): Promise<void> {
  const expired = await client.query(
    `SELECT * FROM orders
     WHERE status = 'PENDING' AND payment_status = 'PENDING' AND payment_method = 'Card'
       AND created_at < NOW() - INTERVAL '60 minutes'
     FOR UPDATE SKIP LOCKED
     LIMIT 25;`
  )
  for (const order of expired.rows) {
    await client.query("UPDATE orders SET status = 'CANCELLED', updated_at = NOW() WHERE id = $1;", [order.id])
    await releaseStockForOrder(client, order)
    if (order.coupon_code) await releaseCouponUsage(client, order)
    await appendTimeline(client, order.id, "Payment Expired", "Payment was not completed within 60 minutes")
    await recordStatusHistory(client, order.id, order.status, "CANCELLED", undefined, "Payment expired")
  }
}

async function releaseCouponUsage(client: any, order: any): Promise<void> {
  if (!order?.coupon_code) return
  await client.query(
    `UPDATE coupons SET used_count = GREATEST(0, used_count - 1) WHERE code = $1;`,
    [order.coupon_code]
  )
  await client.query("DELETE FROM coupon_usage WHERE order_id = $1;", [order.id])
}

async function assertOrderAccess(user: AuthUser | undefined, order: any): Promise<boolean> {
  if (!user) return false
  if (isStaff(user.role)) return true
  if (user.role === "customer") return order.customer_id === user.id
  if (user.role === "rider") return order.rider_id === user.id
  return false
}

// Server-side authoritative checkout
orderRouter.post("/checkout", optionalToken, rateLimit({ windowMs: 60 * 1000, max: 20, bucket: "checkout" }), async (req: Request, res: Response) => {
  const client = await getClient()
  try {
    const {
      items,
      deliveryAddress,
      deliverySlotId,
      deliverySlot,
      deliveryNotes,
      paymentMethod = "Card",
      couponCode,
      guestEmail,
    } = req.body || {}

    const normalized = normalizeCartItems(items)
    if ("error" in normalized) {
      res.status(400).json({ error: normalized.error })
      return
    }

    if (!deliveryAddress || !String(deliveryAddress.fullName || "").trim() || !String(deliveryAddress.phone || "").trim() || !String(deliveryAddress.line1 || "").trim()) {
      res.status(400).json({ error: "Complete delivery address with full name and phone is required" })
      return
    }

    if (!PAYMENT_METHODS.includes(paymentMethod)) {
      res.status(400).json({ error: "Unsupported payment method" })
      return
    }

    const slotId = typeof deliverySlotId === "string" && DELIVERY_SLOTS[deliverySlotId] ? deliverySlotId : undefined
    const deliverySlotLabel = slotId
      ? DELIVERY_SLOTS[slotId].label
      : typeof deliverySlot === "string" && deliverySlot.trim()
        ? deliverySlot.trim()
        : DELIVERY_SLOTS.morning.label

    let customerId: string | null = req.user?.id || null
    let customerEmail = req.user?.email || ""

    if (!customerId) {
      // Guest checkout requires an explicit email — never a placeholder identity.
      if (typeof guestEmail !== "string" || !guestEmail.includes("@")) {
        res.status(400).json({ error: "An email address is required for guest checkout" })
        return
      }
      customerEmail = guestEmail.toLowerCase().trim()
    }

    const customerName = String(deliveryAddress.fullName).trim().slice(0, 120)
    const customerPhone = String(deliveryAddress.phone).trim().slice(0, 40)

    await client.query("BEGIN")

    await releaseExpiredPendingOrders(client)

    let calculatedSubtotal = 0
    const verifiedOrderItems: any[] = []

    // Lock products in a deterministic order to avoid deadlocks.
    const productIds = normalized.map((i) => i.productId).sort()

    for (const productId of productIds) {
      const qty = normalized.find((i) => i.productId === productId)!.quantity

      const pRes = await client.query(
        `SELECT id, name, brand, unit, price::float, stock, image_url
         FROM products WHERE id = $1 AND status = 'ACTIVE' FOR UPDATE;`,
        [productId]
      )
      if (pRes.rows.length === 0) {
        throw new Error("One of the products in your cart is no longer available. Please refresh your cart.")
      }

      const prod = pRes.rows[0]
      if (prod.stock < qty) {
        throw new Error(`Insufficient stock for "${prod.name}". Only ${prod.stock} remaining.`)
      }

      calculatedSubtotal += prod.price * qty
      verifiedOrderItems.push({
        productId: prod.id,
        name: prod.name,
        brand: prod.brand,
        unit: prod.unit,
        price: prod.price,
        quantity: qty,
        imageUrl: prod.image_url,
      })
    }

    // Coupon verification is authoritative; invalid codes are never silently ignored.
    let calculatedDiscount = 0
    let validCoupon: any = null

    if (couponCode && String(couponCode).trim()) {
      const cleanCode = String(couponCode).toUpperCase().trim()
      const cRes = await client.query(
        `SELECT id, code, discount_type, discount_value, min_order, max_discount, expires_at,
                usage_limit, used_count, status
         FROM coupons WHERE code = $1 FOR UPDATE;`,
        [cleanCode]
      )
      if (cRes.rows.length === 0) {
        throw Object.assign(new Error("Invalid coupon code"), { statusCode: 400 })
      }

      const coupon = cRes.rows[0]
      const result = calculateCouponDiscount(coupon, calculatedSubtotal)
      if (!result.valid) {
        throw Object.assign(new Error(result.error || "Coupon cannot be applied"), { statusCode: 400 })
      }

      // Per-customer limit: one use of each coupon per account.
      if (customerId) {
        const usage = await client.query(
          "SELECT COUNT(*)::int AS count FROM coupon_usage WHERE coupon_id = $1 AND user_id = $2;",
          [coupon.id, customerId]
        )
        if (usage.rows[0].count > 0) {
          throw Object.assign(new Error("You have already used this coupon"), { statusCode: 400 })
        }
      }

      // Reserve one use atomically so concurrent checkouts cannot exceed the limit.
      const reserved = await client.query(
        `UPDATE coupons SET used_count = used_count + 1
         WHERE id = $1 AND (usage_limit = 0 OR used_count < usage_limit)
         RETURNING used_count;`,
        [coupon.id]
      )
      if (reserved.rows.length === 0) {
        throw Object.assign(new Error("This coupon has reached its usage limit"), { statusCode: 400 })
      }

      validCoupon = coupon
      calculatedDiscount = result.discount
    }

    const deliveryFee = calculateDeliveryFee(calculatedSubtotal, slotId)
    const calculatedTotal = Math.max(0, Math.round((calculatedSubtotal - calculatedDiscount + deliveryFee) * 100) / 100)

    const initialStatus = paymentMethod === "Card" ? "PENDING" : "CONFIRMED"
    const initialPaymentStatus = paymentMethod === "Pay on Delivery" ? "UNPAID" : "PENDING"

    // Insert order with a retry on the unique order-number constraint.
    let order: any = null
    let orderNumber = ""
    for (let attempt = 0; attempt < 5 && !order; attempt++) {
      orderNumber = generateOrderNumber()
      try {
        const ordRes = await client.query(
          `INSERT INTO orders (
            order_number, customer_id, customer_name, customer_phone, customer_email,
            subtotal, delivery_fee, discount, total, payment_method, payment_status,
            status, address, delivery_slot, delivery_notes, coupon_code
          ) VALUES (
            $1, $2, $3, $4, $5,
            $6, $7, $8, $9, $10, $11,
            $12, $13, $14, $15, $16
          ) RETURNING id, order_number, total;`,
          [
            orderNumber,
            customerId,
            customerName,
            customerPhone,
            customerEmail,
            calculatedSubtotal,
            deliveryFee,
            calculatedDiscount,
            calculatedTotal,
            paymentMethod,
            initialPaymentStatus,
            initialStatus,
            JSON.stringify(deliveryAddress),
            deliverySlotLabel,
            typeof deliveryNotes === "string" ? deliveryNotes.slice(0, 1000) : null,
            validCoupon ? validCoupon.code : null,
          ]
        )
        order = ordRes.rows[0]
      } catch (err: any) {
        if (err?.code !== "23505") throw err
      }
    }
    if (!order) throw new Error("Could not allocate an order reference. Please try again.")

    const orderId = order.id

    if (validCoupon && customerId) {
      await client.query(
        `INSERT INTO coupon_usage (coupon_id, user_id, order_id, discount_applied)
         VALUES ($1, $2, $3, $4);`,
        [validCoupon.id, customerId, orderId, calculatedDiscount]
      )
    }

    for (const item of verifiedOrderItems) {
      await client.query(
        `INSERT INTO order_items (order_id, product_id, name, brand, unit, image_url, price, quantity, picked_status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'PENDING');`,
        [orderId, item.productId, item.name, item.brand, item.unit, item.imageUrl, item.price, item.quantity]
      )

      // Reserve stock immediately for every payment method. This is the single
      // authoritative deduction; payment confirmation verifies it happened once.
      const updated = await client.query(
        `UPDATE products
         SET stock = stock - $1,
             stock_status = CASE
               WHEN stock - $1 <= 0 THEN 'OUT_OF_STOCK'
               WHEN stock - $1 <= low_stock_threshold THEN 'LOW_STOCK'
               ELSE 'IN_STOCK'
             END,
             updated_at = NOW()
         WHERE id = $2 AND stock >= $1
         RETURNING stock;`,
        [item.quantity, item.productId]
      )
      if (updated.rows.length === 0) {
        throw new Error(`Insufficient stock for "${item.name}" while reserving your order.`)
      }
      const newStock = updated.rows[0].stock
      await client.query(
        `INSERT INTO inventory_transactions (product_id, type, quantity, previous_stock, new_stock, reference_id, notes)
         VALUES ($1, 'SALE_REDUCTION', $2, $3, $4, $5, 'Stock reserved at checkout');`,
        [item.productId, item.quantity, newStock + item.quantity, newStock, orderNumber]
      )
    }

    await appendTimeline(client, orderId, "Order Placed", "Customer initiated order placement")
    if (initialStatus === "CONFIRMED") {
      await appendTimeline(client, orderId, "Order Confirmed", "Order confirmed and scheduled for warehouse packing")
    }
    await recordStatusHistory(client, orderId, null, initialStatus, req.user, "Checkout")

    const slotFee = deliveryFee
    await client.query(
      `INSERT INTO delivery_assignments (order_id, status, delivery_fee)
       VALUES ($1, 'UNASSIGNED', $2)
       ON CONFLICT (order_id) DO NOTHING;`,
      [orderId, slotFee]
    )

    if (customerId) {
      await client.query("DELETE FROM cart_items WHERE user_id = $1;", [customerId])
      await notifyCustomer(
        client,
        customerId,
        "Order Placed Successfully",
        `Your order #${orderNumber} for ₦${calculatedTotal.toLocaleString()} was placed.`,
        `/orders/${orderNumber}`
      )
    }

    await client.query("COMMIT")

    sendOrderConfirmationEmail(customerEmail, customerName, orderNumber, calculatedTotal, verifiedOrderItems.length).catch(
      (e) => console.warn("Checkout confirmation email error:", e.message)
    )

    res.status(201).json({
      orderId,
      orderNumber,
      total: calculatedTotal,
      subtotal: calculatedSubtotal,
      deliveryFee,
      discount: calculatedDiscount,
      paymentMethod,
      paymentStatus: initialPaymentStatus,
      status: initialStatus,
    })
  } catch (error: any) {
    await client.query("ROLLBACK").catch(() => {})
    console.error("Checkout error:", error)
    res.status(error?.statusCode || 400).json({ error: error.message || "Checkout failed" })
  } finally {
    client.release()
  }
})

const ORDER_SELECT = `
  SELECT o.id, o.order_number as "orderNumber", o.customer_id as "customerId",
         o.customer_name as "customerName", o.customer_phone as "customerPhone",
         o.customer_email as "customerEmail", o.subtotal::float, o.delivery_fee::float as "deliveryFee",
         o.discount::float, o.total::float, o.payment_method as "paymentMethod",
         o.payment_status as "paymentStatus", o.status, o.address,
         o.delivery_slot as "deliverySlot", o.delivery_notes as "deliveryNotes",
         o.rider_id as "riderId", o.rider_name as "riderName", o.coupon_code as "couponCode",
         o.created_at as "createdAt"
  FROM orders o`

// List orders, scoped by role.
orderRouter.get("/", authenticateToken, async (req: Request, res: Response) => {
  try {
    const user = req.user!
    const { status, limit = "50", page = "1" } = req.query

    const pageNum = Math.max(1, parseInt(page as string, 10) || 1)
    const limitNum = Math.min(100, Math.max(1, parseInt(limit as string, 10) || 50))
    const offset = (pageNum - 1) * limitNum

    const conditions: string[] = []
    const params: any[] = []
    let pIdx = 1

    if (user.role === "customer") {
      conditions.push(`o.customer_id = $${pIdx++}`)
      params.push(user.id)
    } else if (user.role === "rider") {
      conditions.push(`o.rider_id = $${pIdx++}`)
      params.push(user.id)
    } else if (!isStaff(user.role)) {
      res.status(403).json({ error: "Forbidden" })
      return
    }

    if (status && status !== "ALL") {
      if (!isValidOrderStatus(status)) {
        res.status(400).json({ error: "Invalid status filter" })
        return
      }
      conditions.push(`o.status = $${pIdx++}`)
      params.push(status)
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : ""
    const ordersRes = await query(
      `${ORDER_SELECT} ${whereClause} ORDER BY o.created_at DESC LIMIT $${pIdx++} OFFSET $${pIdx++};`,
      [...params, limitNum, offset]
    )
    const orders = ordersRes.rows

    if (orders.length > 0) {
      const orderIds = orders.map((o) => o.id)
      const itemsRes = await query(
        `SELECT order_id as "orderId", product_id as "productId", name, brand, unit,
                image_url as "imageUrl", price::float, quantity, substitution_note as "substitutionNote",
                picked_status as "pickedStatus"
         FROM order_items WHERE order_id = ANY($1);`,
        [orderIds]
      )
      const timelineRes = await query(
        `SELECT order_id as "orderId", label, description, timestamp, completed, current
         FROM order_timeline WHERE order_id = ANY($1) ORDER BY timestamp ASC;`,
        [orderIds]
      )

      const itemsMap: Record<string, any[]> = {}
      const timelineMap: Record<string, any[]> = {}
      for (const itm of itemsRes.rows) (itemsMap[itm.orderId] ||= []).push(itm)
      for (const t of timelineRes.rows) (timelineMap[t.orderId] ||= []).push(t)
      for (const o of orders) {
        o.items = itemsMap[o.id] || []
        o.timeline = timelineMap[o.id] || []
      }
    }

    res.json(orders)
  } catch (error: any) {
    console.error("Fetch orders error:", error)
    res.status(500).json({ error: "Failed to fetch orders" })
  }
})

// Single order details — authenticated and ownership-scoped.
orderRouter.get("/:idOrNumber", authenticateToken, async (req: Request, res: Response) => {
  try {
    const { idOrNumber } = req.params
    const orderRes = await query(`${ORDER_SELECT} WHERE o.id::text = $1 OR o.order_number = $1 LIMIT 1;`, [idOrNumber])

    if (orderRes.rows.length === 0) {
      res.status(404).json({ error: "Order not found" })
      return
    }

    const order = orderRes.rows[0]
    if (!(await assertOrderAccess(req.user, order))) {
      res.status(403).json({ error: "Access denied to this order" })
      return
    }

    const itemsRes = await query(
      `SELECT product_id as "productId", name, brand, unit, image_url as "imageUrl",
              price::float, quantity, substitution_note as "substitutionNote", picked_status as "pickedStatus"
       FROM order_items WHERE order_id = $1;`,
      [order.id]
    )
    order.items = itemsRes.rows

    const timelineRes = await query(
      `SELECT label, description, timestamp, completed, current
       FROM order_timeline WHERE order_id = $1 ORDER BY timestamp ASC;`,
      [order.id]
    )
    order.timeline = timelineRes.rows

    const podRes = await query(
      `SELECT recipient_name as "recipientName", signature_url as "signatureUrl", delivered_at as "deliveredAt"
       FROM proof_of_delivery WHERE order_id = $1;`,
      [order.id]
    )
    if (podRes.rows.length > 0) {
      const pod = podRes.rows[0]
      pod.signatureUrl = (await getSignedProofUrl(pod.signatureUrl)) || null
      order.proofOfDelivery = pod
    }

    res.json(order)
  } catch (error: any) {
    console.error("Fetch order details error:", error)
    res.status(500).json({ error: "Failed to fetch order details" })
  }
})

// Update a single order item's pick state (warehouse / staff).
orderRouter.patch("/:id/items/:productId", authenticateToken, async (req: Request, res: Response) => {
  if (!isStaff(req.user!.role)) {
    res.status(403).json({ error: "Only warehouse staff can update pick states" })
    return
  }
  try {
    const { id, productId } = req.params
    const { pickedStatus, substitutionNote } = req.body || {}

    if (!["PENDING", "PICKED", "OUT_OF_STOCK", "SUBSTITUTED"].includes(pickedStatus)) {
      res.status(400).json({ error: "Invalid picked status" })
      return
    }

    const orderRes = await query("SELECT id, status FROM orders WHERE id::text = $1 OR order_number = $1 LIMIT 1;", [id])
    if (orderRes.rows.length === 0) {
      res.status(404).json({ error: "Order not found" })
      return
    }
    if (["DELIVERED", "CANCELLED"].includes(orderRes.rows[0].status)) {
      res.status(409).json({ error: "Completed or cancelled orders cannot be repacked" })
      return
    }

    const updated = await query(
      `UPDATE order_items
       SET picked_status = $1, substitution_note = COALESCE($2, substitution_note)
       WHERE order_id = $3 AND product_id = $4
       RETURNING id;`,
      [pickedStatus, substitutionNote || null, orderRes.rows[0].id, productId]
    )
    if (updated.rows.length === 0) {
      res.status(404).json({ error: "Order item not found" })
      return
    }

    await writeAudit(req.user, "ORDER_ITEM_PICK_UPDATED", "orders", orderRes.rows[0].id, { productId, pickedStatus })
    res.json({ success: true, pickedStatus })
  } catch (error: any) {
    console.error("Update order item error:", error)
    res.status(500).json({ error: "Failed to update order item" })
  }
})

// Assign a rider (admin or staff).
orderRouter.post("/:id/assign-rider", authenticateToken, async (req: Request, res: Response) => {
  if (!isStaff(req.user!.role)) {
    res.status(403).json({ error: "Only administrators or staff can assign riders" })
    return
  }
  const client = await getClient()
  try {
    const { id } = req.params
    const { riderId } = req.body || {}
    if (!riderId || typeof riderId !== "string") {
      res.status(400).json({ error: "riderId is required" })
      return
    }

    await client.query("BEGIN")
    const orderRes = await client.query("SELECT * FROM orders WHERE id::text = $1 OR order_number = $1 FOR UPDATE;", [id])
    if (orderRes.rows.length === 0) {
      await client.query("ROLLBACK")
      res.status(404).json({ error: "Order not found" })
      return
    }
    const order = orderRes.rows[0]

    if (["DELIVERED", "CANCELLED"].includes(order.status)) {
      await client.query("ROLLBACK")
      res.status(400).json({ error: "Completed or cancelled orders cannot be reassigned" })
      return
    }

    const riderRes = await client.query("SELECT id, full_name FROM users WHERE id = $1 AND role = 'rider' LIMIT 1;", [riderId])
    if (riderRes.rows.length === 0) {
      await client.query("ROLLBACK")
      res.status(404).json({ error: "Rider not found" })
      return
    }
    const rider = riderRes.rows[0]

    await client.query("UPDATE orders SET rider_id = $1, rider_name = $2, updated_at = NOW() WHERE id = $3;", [
      rider.id,
      rider.full_name,
      order.id,
    ])
    await client.query(
      `INSERT INTO delivery_assignments (order_id, rider_id, status, assigned_at, delivery_fee)
       VALUES ($1, $2, 'ASSIGNED', NOW(), $3)
       ON CONFLICT (order_id) DO UPDATE SET rider_id = EXCLUDED.rider_id, status = 'ASSIGNED', assigned_at = NOW();`,
      [order.id, rider.id, order.delivery_fee]
    )
    await appendTimeline(client, order.id, "Rider Assigned", `${rider.full_name} assigned for delivery`)
    await recordStatusHistory(client, order.id, order.status, order.status, req.user, `Rider assigned: ${rider.full_name}`)
    await notifyCustomer(client, order.customer_id, "Rider Assigned", `${rider.full_name} will deliver order #${order.order_number}.`, `/orders/${order.order_number}`, "DELIVERY")
    await client.query(
      `INSERT INTO notifications (user_id, title, message, type, read, link)
       VALUES ($1, 'New Delivery Assigned', $2, 'DELIVERY', false, $3);`,
      [rider.id, `Order #${order.order_number} is ready for pickup.`, `/rider/deliveries/${order.id}`]
    )

    await client.query("COMMIT")
    await writeAudit(req.user, "RIDER_ASSIGNED", "orders", order.id, { riderId: rider.id })
    res.json({ success: true, riderId: rider.id, riderName: rider.full_name })
  } catch (error: any) {
    await client.query("ROLLBACK").catch(() => {})
    console.error("Assign rider error:", error)
    res.status(500).json({ error: "Failed to assign rider" })
  } finally {
    client.release()
  }
})

// Update order status with role and transition validation.
orderRouter.patch("/:id/status", authenticateToken, async (req: Request, res: Response) => {
  const client = await getClient()
  try {
    const { id } = req.params
    const { status, note } = req.body || {}
    const user = req.user!

    if (!isValidOrderStatus(status)) {
      res.status(400).json({ error: "Invalid status value" })
      return
    }

    await client.query("BEGIN")
    const orderRes = await client.query("SELECT * FROM orders WHERE id::text = $1 OR order_number = $1 FOR UPDATE;", [id])
    if (orderRes.rows.length === 0) {
      await client.query("ROLLBACK")
      res.status(404).json({ error: "Order not found" })
      return
    }

    const order = orderRes.rows[0]
    const currentStatus = order.status as OrderStatus

    if (user.role === "customer") {
      await client.query("ROLLBACK")
      res.status(403).json({ error: "Customers cannot change order status directly" })
      return
    }

    if (user.role === "rider") {
      if (order.rider_id !== user.id) {
        await client.query("ROLLBACK")
        res.status(403).json({ error: "This delivery is not assigned to you" })
        return
      }
      if (status !== "OUT_FOR_DELIVERY") {
        await client.query("ROLLBACK")
        res.status(403).json({ error: "Riders can only mark an assigned order as out for delivery" })
        return
      }
    }

    if (isStaff(user.role)) {
      if (user.role === "staff" && !staffCanTransition(user.role, status)) {
        await client.query("ROLLBACK")
        res.status(403).json({ error: "Staff cannot perform this status change" })
        return
      }
      if (status === "CANCELLED") {
        await client.query("ROLLBACK")
        res.status(400).json({ error: "Use the cancellation endpoint so inventory and payment state stay consistent" })
        return
      }
    }

    if (!roleCanTransition(user.role, currentStatus, status)) {
      await client.query("ROLLBACK")
      res.status(409).json({ error: `Cannot move an order from ${currentStatus} to ${status}` })
      return
    }

    await client.query("UPDATE orders SET status = $1, updated_at = NOW() WHERE id = $2;", [status, order.id])

    // Keep the delivery assignment in sync with fulfilment state.
    const deliveryStatusMap: Record<string, string> = {
      READY_FOR_PICKUP: "ASSIGNED",
      OUT_FOR_DELIVERY: "OUT_FOR_DELIVERY",
      DELIVERED: "DELIVERED",
    }
    if (deliveryStatusMap[status]) {
      await client.query(
        `UPDATE delivery_assignments SET status = $1, delivered_at = CASE WHEN $1 = 'DELIVERED' THEN NOW() ELSE delivered_at END
         WHERE order_id = $2;`,
        [deliveryStatusMap[status], order.id]
      )
    }

    const statusLabels: Record<string, string> = {
      CONFIRMED: "Order Confirmed",
      PREPARING: "Being Prepared",
      PACKED: "Packing Completed",
      READY_FOR_PICKUP: "Ready for Dispatch",
      OUT_FOR_DELIVERY: "Out for Delivery",
      DELIVERED: "Delivered to Customer",
      CANCELLED: "Order Cancelled",
    }

    await appendTimeline(client, order.id, statusLabels[status] || status, String(note || `Status updated to ${status}`).slice(0, 500))
    await recordStatusHistory(client, order.id, currentStatus, status, user, note)
    await notifyCustomer(
      client,
      order.customer_id,
      `Order #${order.order_number} Update`,
      `Your order status is now: ${statusLabels[status] || status}`,
      `/orders/${order.order_number}`
    )

    await client.query("COMMIT")

    if (status === "OUT_FOR_DELIVERY") {
      sendOrderDispatchedEmail(
        order.customer_email,
        order.customer_name,
        order.order_number,
        order.rider_name || "Assigned Dispatch Rider"
      ).catch((e) => console.warn("Dispatch email error:", e.message))
    } else if (status === "DELIVERED") {
      sendOrderDeliveredEmail(order.customer_email, order.customer_name, order.order_number).catch((e) =>
        console.warn("Delivered email error:", e.message)
      )
    }

    await writeAudit(user, "ORDER_STATUS_UPDATED", "orders", order.id, { from: currentStatus, to: status })
    res.json({ success: true, status, orderNumber: order.order_number })
  } catch (error: any) {
    await client.query("ROLLBACK").catch(() => {})
    console.error("Update order status error:", error)
    res.status(500).json({ error: "Failed to update order status" })
  } finally {
    client.release()
  }
})

// Cancel order (Customer or Admin). Inventory and coupons are restored once.
orderRouter.post("/:id/cancel", authenticateToken, async (req: Request, res: Response) => {
  const client = await getClient()
  try {
    const { id } = req.params
    const { reason } = req.body || {}
    const user = req.user!

    await client.query("BEGIN")

    const orderRes = await client.query("SELECT * FROM orders WHERE id::text = $1 OR order_number = $1 FOR UPDATE;", [id])
    if (orderRes.rows.length === 0) {
      await client.query("ROLLBACK")
      res.status(404).json({ error: "Order not found" })
      return
    }

    const order = orderRes.rows[0]

    if (order.status === "CANCELLED") {
      await client.query("ROLLBACK")
      res.status(409).json({ error: "This order is already cancelled" })
      return
    }
    if (["DELIVERED", "OUT_FOR_DELIVERY"].includes(order.status)) {
      await client.query("ROLLBACK")
      res.status(400).json({ error: "Orders that are out for delivery or delivered cannot be cancelled online." })
      return
    }

    if (user.role === "customer") {
      if (order.customer_id !== user.id) {
        await client.query("ROLLBACK")
        res.status(403).json({ error: "You can only cancel your own orders" })
        return
      }
      if (!["PENDING", "CONFIRMED"].includes(order.status)) {
        await client.query("ROLLBACK")
        res.status(400).json({ error: "Orders already being packed cannot be cancelled online. Please contact support." })
        return
      }
    } else if (!isStaff(user.role)) {
      await client.query("ROLLBACK")
      res.status(403).json({ error: "Forbidden" })
      return
    }

    await client.query("UPDATE orders SET status = 'CANCELLED', updated_at = NOW() WHERE id = $1;", [order.id])
    await releaseStockForOrder(client, order)
    await releaseCouponUsage(client, order)

    const note = typeof reason === "string" && reason.trim() ? reason.trim().slice(0, 500) : "Order cancelled"
    await appendTimeline(client, order.id, "Order Cancelled", note)
    await recordStatusHistory(client, order.id, order.status, "CANCELLED", user, note)
    await notifyCustomer(client, order.customer_id, "Order Cancelled", `Order #${order.order_number} was cancelled.`, `/orders/${order.order_number}`)

    if (order.payment_status === "PAID") {
      await notifyCustomer(
        client,
        order.customer_id,
        "Refund In Progress",
        `Order #${order.order_number} was paid. A refund will be processed to your original payment method.`,
        `/orders/${order.order_number}`
      )
    }

    await client.query("COMMIT")
    await writeAudit(user, "ORDER_CANCELLED", "orders", order.id, { reason: note, paymentStatus: order.payment_status })

    res.json({ success: true, message: "Order cancelled and inventory restored." })
  } catch (error: any) {
    await client.query("ROLLBACK").catch(() => {})
    console.error("Cancel order error:", error)
    res.status(500).json({ error: "Failed to cancel order" })
  } finally {
    client.release()
  }
})
