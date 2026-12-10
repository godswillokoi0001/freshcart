import { Router, Request, Response } from "express"
import { query } from "../db"
import { authenticateToken, requireRole } from "../auth"

/**
 * Read-only analytics for the admin reporting surfaces.
 * Every figure is aggregated from recorded orders, products and users.
 */
export const analyticsRouter = Router()

analyticsRouter.use(authenticateToken, requireRole("admin", "super-admin"))

const statusColors: Record<string, string> = {
  PENDING: "#D9A648",
  CONFIRMED: "#B23A14",
  PREPARING: "#8A7B66",
  PACKED: "#3A6670",
  READY_FOR_PICKUP: "#5E8C60",
  OUT_FOR_DELIVERY: "#2C5A3A",
  DELIVERED: "#204328",
  CANCELLED: "#B3301F",
}

analyticsRouter.get("/revenue", async (_req: Request, res: Response) => {
  try {
    const result = await query(
      `SELECT TO_CHAR(d.day, 'DD Mon') as label, COALESCE(SUM(o.total), 0)::float as value
       FROM generate_series(CURRENT_DATE - INTERVAL '29 days', CURRENT_DATE, INTERVAL '1 day') AS d(day)
       LEFT JOIN orders o ON DATE(o.created_at) = d.day AND o.status != 'CANCELLED'
       GROUP BY d.day
       ORDER BY d.day ASC;`
    )
    res.json({ data: result.rows })
  } catch (error: any) {
    console.error("Analytics revenue error:", error)
    res.status(500).json({ error: "Failed to fetch revenue analytics" })
  }
})

analyticsRouter.get("/orders", async (_req: Request, res: Response) => {
  try {
    const result = await query(
      `SELECT TO_CHAR(d.day, 'DD Mon') as label, COUNT(o.id)::int as value
       FROM generate_series(CURRENT_DATE - INTERVAL '29 days', CURRENT_DATE, INTERVAL '1 day') AS d(day)
       LEFT JOIN orders o ON DATE(o.created_at) = d.day
       GROUP BY d.day
       ORDER BY d.day ASC;`
    )
    res.json({ data: result.rows })
  } catch (error: any) {
    console.error("Analytics orders error:", error)
    res.status(500).json({ error: "Failed to fetch order analytics" })
  }
})

analyticsRouter.get("/status-distribution", async (_req: Request, res: Response) => {
  try {
    const result = await query(
      `SELECT status as label, COUNT(*)::int as value FROM orders GROUP BY status ORDER BY value DESC;`
    )
    res.json({
      data: result.rows.map((r: any) => ({
        ...r,
        label: String(r.label).replace(/_/g, " "),
        color: statusColors[r.label] || "#8A7B66",
      })),
    })
  } catch (error: any) {
    console.error("Analytics status error:", error)
    res.status(500).json({ error: "Failed to fetch status distribution" })
  }
})

analyticsRouter.get("/category-revenue", async (_req: Request, res: Response) => {
  try {
    const result = await query(
      `SELECT COALESCE(p.category_name, 'Other') as label, COALESCE(SUM(oi.quantity * oi.price), 0)::float as value
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id AND o.status != 'CANCELLED'
       LEFT JOIN products p ON p.id = oi.product_id
       GROUP BY p.category_name
       ORDER BY value DESC
       LIMIT 8;`
    )
    res.json({ data: result.rows })
  } catch (error: any) {
    console.error("Analytics category error:", error)
    res.status(500).json({ error: "Failed to fetch category revenue" })
  }
})

analyticsRouter.get("/customer-growth", async (_req: Request, res: Response) => {
  try {
    const result = await query(
      `SELECT TO_CHAR(d.month, 'Mon YY') as label, COUNT(u.id)::int as value
       FROM generate_series(date_trunc('month', CURRENT_DATE) - INTERVAL '5 months', date_trunc('month', CURRENT_DATE), INTERVAL '1 month') AS d(month)
       LEFT JOIN users u ON date_trunc('month', u.created_at) = d.month AND u.role = 'customer'
       GROUP BY d.month
       ORDER BY d.month ASC;`
    )
    res.json({ data: result.rows })
  } catch (error: any) {
    console.error("Analytics customer growth error:", error)
    res.status(500).json({ error: "Failed to fetch customer growth" })
  }
})

// Review moderation queue (read-only list)
analyticsRouter.get("/reviews", async (_req: Request, res: Response) => {
  try {
    const result = await query(
      `SELECT r.id, r.product_id as "productId", p.name as "productName",
              r.customer_name as "customerName", r.rating, r.title, r.comment,
              r.created_at as "date", r.verified_purchase as "verifiedPurchase",
              r.helpful_count as "helpfulCount", r.status
       FROM reviews r
       LEFT JOIN products p ON p.id = r.product_id
       ORDER BY r.created_at DESC
       LIMIT 200;`
    )
    res.json({ reviews: result.rows })
  } catch (error: any) {
    console.error("Admin reviews error:", error)
    res.status(500).json({ error: "Failed to fetch reviews" })
  }
})
