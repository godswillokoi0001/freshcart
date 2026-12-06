import { Router, Request, Response } from "express"
import { query } from "../db"
import { authenticateToken, optionalToken, requireRole } from "../auth"
import { calculateCouponDiscount } from "../lib/orderLogic"
import { writeAudit } from "../lib/audit"

export const couponRouter = Router()

// Validate a coupon and calculate the discount authoritatively (per-customer limits included).
couponRouter.post("/validate", optionalToken, async (req: Request, res: Response) => {
  try {
    const { code, subtotal } = req.body || {}
    if (typeof code !== "string" || !code.trim()) {
      res.status(400).json({ valid: false, error: "Coupon code is required" })
      return
    }

    const cleanCode = code.toUpperCase().trim()
    const couponRes = await query(
      `SELECT id, code, discount_type, discount_value, min_order, max_discount,
              expires_at, usage_limit, used_count, status
       FROM coupons WHERE code = $1;`,
      [cleanCode]
    )

    if (couponRes.rows.length === 0) {
      res.status(404).json({ valid: false, error: "Invalid coupon code" })
      return
    }

    const c = couponRes.rows[0]
    const orderSubtotal = Number(subtotal) || 0
    const result = calculateCouponDiscount(c, orderSubtotal)
    if (!result.valid) {
      res.status(400).json({ valid: false, error: result.error })
      return
    }

    if (req.user) {
      const usage = await query(
        "SELECT COUNT(*)::int AS count FROM coupon_usage WHERE coupon_id = $1 AND user_id = $2;",
        [c.id, req.user.id]
      )
      if (usage.rows[0].count > 0) {
        res.status(400).json({ valid: false, error: "You have already used this coupon" })
        return
      }
    }

    res.json({
      valid: true,
      code: c.code,
      discount: result.discount,
      discountType: c.discount_type,
      discountValue: Number(c.discount_value),
      message: `Coupon ${c.code} applied: save ₦${result.discount.toLocaleString()}`,
    })
  } catch (error: any) {
    console.error("Validate coupon error:", error)
    res.status(500).json({ valid: false, error: "Failed to validate coupon" })
  }
})

// List coupons (Admin)
couponRouter.get("/", authenticateToken, requireRole("admin"), async (_req: Request, res: Response) => {
  try {
    const result = await query(
      `SELECT id, code, discount_type as "discountType", discount_value::float as "discountValue",
              min_order::float as "minOrder", max_discount::float as "maxDiscount",
              expires_at as "expiresAt", usage_limit as "usageLimit", used_count as "usedCount",
              status, created_at as "createdAt"
       FROM coupons ORDER BY created_at DESC;`
    )
    res.json(result.rows)
  } catch (error: any) {
    console.error("Fetch coupons error:", error)
    res.status(500).json({ error: "Failed to fetch coupons" })
  }
})

// Create coupon (Admin)
couponRouter.post("/", authenticateToken, requireRole("admin"), async (req: Request, res: Response) => {
  try {
    const { code, discountType, discountValue, minOrder = 0, maxDiscount, expiresAt, usageLimit = 1000 } = req.body || {}

    if (typeof code !== "string" || !code.trim()) {
      res.status(400).json({ error: "Coupon code is required" })
      return
    }
    if (!["PERCENTAGE", "FIXED"].includes(discountType)) {
      res.status(400).json({ error: "discountType must be PERCENTAGE or FIXED" })
      return
    }
    const value = Number(discountValue)
    if (!Number.isFinite(value) || value <= 0) {
      res.status(400).json({ error: "discountValue must be greater than zero" })
      return
    }
    if (discountType === "PERCENTAGE" && value > 100) {
      res.status(400).json({ error: "Percentage discount cannot exceed 100" })
      return
    }
    const min = Number(minOrder)
    if (!Number.isFinite(min) || min < 0) {
      res.status(400).json({ error: "minOrder must be zero or more" })
      return
    }
    const limit = Number(usageLimit)
    if (!Number.isInteger(limit) || limit < 0) {
      res.status(400).json({ error: "usageLimit must be a whole number" })
      return
    }

    const cleanCode = code.toUpperCase().trim()
    const id = `cpn-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e4)}`

    const insertRes = await query(
      `INSERT INTO coupons (id, code, discount_type, discount_value, min_order, max_discount, expires_at, usage_limit, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'ACTIVE')
       RETURNING id, code, discount_type as "discountType", discount_value::float as "discountValue",
                 min_order::float as "minOrder", status;`,
      [id, cleanCode, discountType, value, min, maxDiscount != null ? Number(maxDiscount) : null, expiresAt || null, limit]
    )

    await writeAudit(req.user, "COUPON_CREATED", "coupons", id, { code: cleanCode })
    res.status(201).json(insertRes.rows[0])
  } catch (error: any) {
    if (error?.code === "23505") {
      res.status(409).json({ error: "A coupon with this code already exists" })
      return
    }
    console.error("Create coupon error:", error)
    res.status(500).json({ error: "Failed to create coupon" })
  }
})
