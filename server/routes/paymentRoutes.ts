import { Router, Request, Response } from "express"
import crypto from "crypto"
import { query, getClient } from "../db"
import { authenticateToken } from "../auth"
import { sendPaymentReceivedEmail } from "../email"
import { rateLimit } from "../lib/rateLimit"
import { deductStockForOrder, releaseStockForOrder, appendTimeline, recordStatusHistory, notifyCustomer } from "../lib/fulfilment"
import { writeAudit } from "../lib/audit"

export const paymentRouter = Router()

const PAYSTACK_SECRET = process.env.PAYSTACK_SECRET_KEY || ""
const PAYSTACK_WEBHOOK_SECRET = process.env.PAYSTACK_WEBHOOK_SECRET || PAYSTACK_SECRET

function paystackConfigured(): boolean {
  return Boolean(PAYSTACK_SECRET && PAYSTACK_SECRET.startsWith("sk_"))
}

function isStaff(role: string): boolean {
  return role === "admin" || role === "super-admin" || role === "staff"
}

// Get public key for the frontend Paystack popup
paymentRouter.get("/config", (_req: Request, res: Response) => {
  res.json({
    publicKey: process.env.PAYSTACK_PUBLIC_KEY || "",
    configured: paystackConfigured(),
  })
})

// Initialize a payment. The amount is always read from the stored order.
paymentRouter.post(
  "/initialize",
  authenticateToken,
  rateLimit({ windowMs: 60 * 1000, max: 15, bucket: "payment-init" }),
  async (req: Request, res: Response) => {
    try {
      const { orderId } = req.body || {}
      const user = req.user!

      if (!orderId || typeof orderId !== "string") {
        res.status(400).json({ error: "orderId is required" })
        return
      }

      const orderRes = await query(
        `SELECT id, order_number, customer_id, customer_email, total::float, payment_status, status
         FROM orders WHERE id::text = $1 OR order_number = $1 LIMIT 1;`,
        [orderId]
      )
      if (orderRes.rows.length === 0) {
        res.status(404).json({ error: "Order not found" })
        return
      }

      const order = orderRes.rows[0]

      if (!isStaff(user.role) && order.customer_id !== user.id) {
        res.status(403).json({ error: "You cannot pay for an order that is not yours" })
        return
      }
      if (order.payment_status === "PAID") {
        res.status(409).json({ error: "This order has already been paid" })
        return
      }
      if (order.status === "CANCELLED") {
        res.status(409).json({ error: "This order was cancelled and cannot be paid" })
        return
      }
      if (!paystackConfigured()) {
        res.status(503).json({ error: "Payment gateway is not configured. Please contact support." })
        return
      }

      const email = order.customer_email || user.email
      const amountInKobo = Math.round(Number(order.total) * 100)
      const reference = `fc_${order.order_number}_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`

      await query(
        `INSERT INTO payments (order_id, reference, amount, channel, status, metadata)
         VALUES ($1, $2, $3, 'card', 'pending', $4);`,
        [order.id, reference, order.total, JSON.stringify({ email, orderNumber: order.order_number })]
      )

      const response = await fetch("https://api.paystack.co/transaction/initialize", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${PAYSTACK_SECRET}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          amount: amountInKobo,
          reference,
          callback_url: `${(process.env.APP_URL || "http://localhost:3000").replace(/\/+$/, "")}/checkout?reference=${encodeURIComponent(reference)}`,
          metadata: {
            orderId: order.id,
            orderNumber: order.order_number,
            customerId: order.customer_id,
          },
        }),
      })

      const data = (await response.json().catch(() => ({}))) as any
      if (!response.ok || !data?.status || !data?.data?.authorization_url) {
        await query("UPDATE payments SET status = 'failed' WHERE reference = $1;", [reference])
        res.status(502).json({ error: data?.message || "Paystack could not initialize the payment" })
        return
      }

      res.json({
        authorization_url: data.data.authorization_url,
        access_code: data.data.access_code,
        reference,
        amount: order.total,
      })
    } catch (error: any) {
      console.error("Payment initialize error:", error)
      res.status(500).json({ error: "Failed to initialize payment" })
    }
  }
)

interface FulfilmentOutcome {
  alreadyPaid: boolean
  order: any
}

/**
 * Single authoritative fulfilment path for both verification and webhooks.
 * Must be called inside an open transaction.
 */
async function fulfilSuccessfulPayment(
  client: any,
  reference: string,
  paystackId: string | null,
  paidAmountKobo: number
): Promise<FulfilmentOutcome> {
  const paymentRes = await client.query("SELECT * FROM payments WHERE reference = $1 FOR UPDATE;", [reference])
  if (paymentRes.rows.length === 0) {
    throw Object.assign(new Error("Payment reference not found"), { code: "PAYMENT_NOT_FOUND" })
  }
  const payment = paymentRes.rows[0]

  const ordRes = await client.query("SELECT * FROM orders WHERE id = $1 FOR UPDATE;", [payment.order_id])
  if (ordRes.rows.length === 0) {
    throw Object.assign(new Error("Order not found for payment"), { code: "ORDER_NOT_FOUND" })
  }
  const order = ordRes.rows[0]

  // Validate the paid amount against the stored order total, not the client's claim.
  const expectedKobo = Math.round(Number(order.total) * 100)
  if (paidAmountKobo !== expectedKobo) {
    await client.query(
      `UPDATE payments SET status = 'failed', metadata = COALESCE(metadata, '{}'::jsonb) || $2::jsonb WHERE reference = $1;`,
      [reference, JSON.stringify({ mismatch: { expectedKobo, paidAmountKobo } })]
    )
    throw Object.assign(new Error("Payment amount does not match the order total"), { code: "AMOUNT_MISMATCH" })
  }

  if (order.status === "CANCELLED") {
    throw Object.assign(new Error("Order was cancelled before payment completed"), { code: "ORDER_CANCELLED" })
  }

  if (order.payment_status === "PAID" && payment.status === "success") {
    return { alreadyPaid: true, order }
  }

  await client.query(
    `UPDATE payments SET status = 'success', paid_at = NOW(), paystack_id = $1 WHERE reference = $2;`,
    [paystackId, reference]
  )

  const wasPending = order.status === "PENDING"
  await client.query(
    `UPDATE orders
     SET payment_status = 'PAID',
         payment_reference = $1,
         status = CASE WHEN status = 'PENDING' THEN 'CONFIRMED' ELSE status END,
         updated_at = NOW()
     WHERE id = $2;`,
    [reference, order.id]
  )

  // Idempotent: no-ops if the order already produced a SALE_REDUCTION.
  await deductStockForOrder(client, order)

  await appendTimeline(client, order.id, "Payment Confirmed", "Payment verified via Paystack")
  await recordStatusHistory(
    client,
    order.id,
    order.status,
    wasPending ? "CONFIRMED" : order.status,
    { id: "system", name: "Paystack" },
    "Payment verified"
  )
  await notifyCustomer(
    client,
    order.customer_id,
    "Payment Successful",
    `Payment of ₦${Number(order.total).toLocaleString()} for order #${order.order_number} was confirmed.`,
    `/orders/${order.order_number}`
  )

  return { alreadyPaid: false, order }
}

// Server-side payment verification
paymentRouter.get(
  "/verify/:reference",
  authenticateToken,
  rateLimit({ windowMs: 60 * 1000, max: 20, bucket: "payment-verify" }),
  async (req: Request, res: Response) => {
    try {
      const reference = String(req.params.reference)
      const user = req.user!

      const paymentRes = await query(
        `SELECT p.reference, p.status, p.order_id, o.customer_id, o.order_number, o.total::float, o.payment_status, o.status
         FROM payments p JOIN orders o ON o.id = p.order_id
         WHERE p.reference = $1;`,
        [reference]
      )
      if (paymentRes.rows.length === 0) {
        res.status(404).json({ error: "Payment transaction reference not found" })
        return
      }

      const payment = paymentRes.rows[0]
      if (!isStaff(user.role) && payment.customer_id !== user.id) {
        res.status(403).json({ error: "You cannot verify a payment for another customer's order" })
        return
      }

      if (payment.payment_status === "PAID" && payment.status === "success") {
        res.json({
          success: true,
          alreadyProcessed: true,
          orderNumber: payment.order_number,
          orderId: payment.order_id,
          total: payment.total,
          message: "Payment was already verified",
        })
        return
      }

      if (!paystackConfigured()) {
        res.status(503).json({ error: "Payment gateway is not configured" })
        return
      }

      const verifyRes = await fetch(
        `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
        { method: "GET", headers: { Authorization: `Bearer ${PAYSTACK_SECRET}` } }
      )
      const verifyData = (await verifyRes.json().catch(() => ({}))) as any

      if (!verifyRes.ok || !verifyData?.status || verifyData?.data?.status !== "success") {
        await query("UPDATE payments SET status = 'failed' WHERE reference = $1 AND status = 'pending';", [reference])
        res.status(400).json({ success: false, error: "Payment could not be verified on Paystack" })
        return
      }

      const data = verifyData.data
      if (data.reference !== reference) {
        res.status(400).json({ success: false, error: "Payment reference mismatch" })
        return
      }
      if ((data.currency || "NGN").toUpperCase() !== "NGN") {
        res.status(400).json({ success: false, error: "Unexpected payment currency" })
        return
      }

      const client = await getClient()
      try {
        await client.query("BEGIN")
        const outcome = await fulfilSuccessfulPayment(
          client,
          reference,
          data.id ? String(data.id) : null,
          Number(data.amount)
        )
        await client.query("COMMIT")

        if (!outcome.alreadyPaid) {
          sendPaymentReceivedEmail(
            outcome.order.customer_email,
            outcome.order.customer_name,
            outcome.order.order_number,
            outcome.order.total,
            reference
          ).catch((e) => console.warn("Payment email error:", e.message))
        }

        await writeAudit(user, "PAYMENT_VERIFIED", "orders", outcome.order.id, { reference })

        res.json({
          success: true,
          orderNumber: outcome.order.order_number,
          orderId: outcome.order.id,
          total: outcome.order.total,
          message: "Payment verified successfully",
        })
      } catch (err) {
        await client.query("ROLLBACK")
        throw err
      } finally {
        client.release()
      }
    } catch (error: any) {
      const code = error?.code
      if (code === "AMOUNT_MISMATCH") {
        res.status(400).json({ error: "Payment amount does not match the order total" })
        return
      }
      if (code === "ORDER_CANCELLED") {
        res.status(409).json({ error: "This order was cancelled before payment completed" })
        return
      }
      console.error("Payment verification error:", error)
      res.status(500).json({ error: "Payment verification failed" })
    }
  }
)

// Paystack webhook. Signature is mandatory and computed over the raw body.
paymentRouter.post("/webhook", async (req: Request, res: Response) => {
  try {
    const signature = req.headers["x-paystack-signature"] as string
    const rawBody = (req as any).rawBody as Buffer | undefined

    if (!PAYSTACK_WEBHOOK_SECRET) {
      console.error("Paystack webhook received but PAYSTACK_SECRET_KEY is not configured")
      res.status(503).send("Webhook secret not configured")
      return
    }
    if (!signature || !rawBody) {
      res.status(400).send("Missing webhook signature")
      return
    }

    const hash = crypto.createHmac("sha512", PAYSTACK_WEBHOOK_SECRET).update(rawBody).digest("hex")
    const signatureBuffer = Buffer.from(signature)
    const hashBuffer = Buffer.from(hash)
    if (signatureBuffer.length !== hashBuffer.length || !crypto.timingSafeEqual(signatureBuffer, hashBuffer)) {
      res.status(400).send("Invalid webhook signature")
      return
    }

    const event = req.body
    if (!event || typeof event.event !== "string") {
      res.status(400).send("Invalid webhook payload")
      return
    }

    if (event.event === "charge.success") {
      const reference = event.data?.reference
      if (!reference) {
        res.status(200).send("Ignored")
        return
      }

      const client = await getClient()
      try {
        await client.query("BEGIN")
        await fulfilSuccessfulPayment(
          client,
          reference,
          event.data?.id ? String(event.data.id) : null,
          Number(event.data?.amount)
        )
        await client.query("COMMIT")
      } catch (err: any) {
        await client.query("ROLLBACK")
        if (err?.code === "PAYMENT_NOT_FOUND") {
          // Unrelated charge — acknowledge so Paystack stops retrying.
          res.status(200).send("Ignored")
          return
        }
        if (err?.code === "AMOUNT_MISMATCH" || err?.code === "ORDER_CANCELLED") {
          console.warn(`[Paystack Webhook] Rejected ${reference}: ${err.message}`)
          res.status(200).send("Rejected")
          return
        }
        throw err
      } finally {
        client.release()
      }
    } else if (event.event === "charge.failed") {
      const reference = event.data?.reference
      if (reference) {
        const client = await getClient()
        try {
          await client.query("BEGIN")
          const paymentRes = await client.query("SELECT * FROM payments WHERE reference = $1 FOR UPDATE;", [reference])
          if (paymentRes.rows.length > 0) {
            const payment = paymentRes.rows[0]
            await client.query("UPDATE payments SET status = 'failed' WHERE reference = $1;", [reference])

            const ordRes = await client.query("SELECT * FROM orders WHERE id = $1 FOR UPDATE;", [payment.order_id])
            const order = ordRes.rows[0]
            if (order && order.payment_status !== "PAID" && ["PENDING", "CONFIRMED"].includes(order.status)) {
              await client.query(
                "UPDATE orders SET status = 'CANCELLED', payment_status = 'UNPAID', updated_at = NOW() WHERE id = $1;",
                [order.id]
              )
              await releaseStockForOrder(client, order)
              await appendTimeline(client, order.id, "Payment Failed", "The payment attempt failed; stock was released")
              await recordStatusHistory(client, order.id, order.status, "CANCELLED", undefined, "Payment failed")
              await notifyCustomer(
                client,
                order.customer_id,
                "Payment Failed",
                `We could not confirm payment for order #${order.order_number}. The order was cancelled and no stock was held.`,
                `/orders/${order.order_number}`
              )
            }
          }
          await client.query("COMMIT")
        } catch (err) {
          await client.query("ROLLBACK")
          throw err
        } finally {
          client.release()
        }
      }
    }

    res.status(200).send("Webhook received")
  } catch (error: any) {
    console.error("Webhook processing error:", error)
    res.status(500).send("Internal webhook error")
  }
})
