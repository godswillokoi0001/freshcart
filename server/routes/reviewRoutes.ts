import { Router, Request, Response } from "express"
import { query, getClient } from "../db"
import { authenticateToken } from "../auth"

export const reviewRouter = Router()

// List reviews for a product
reviewRouter.get("/product/:productId", async (req: Request, res: Response) => {
  try {
    const result = await query(
      `SELECT id, product_id as "productId", customer_name as "customerName",
              rating, title, comment, created_at as "date",
              verified_purchase as "verifiedPurchase", helpful_count as "helpfulCount"
       FROM reviews
       WHERE product_id = $1 AND status = 'APPROVED'
       ORDER BY created_at DESC;`,
      [req.params.productId]
    )
    res.json(result.rows)
  } catch (error: any) {
    console.error("Fetch reviews error:", error)
    res.status(500).json({ error: "Failed to fetch reviews" })
  }
})

// Submit a product review (verified purchasers only, one review per product).
reviewRouter.post("/", authenticateToken, async (req: Request, res: Response) => {
  const client = await getClient()
  try {
    const { productId, rating, title, comment } = req.body || {}
    const user = req.user!

    const ratingNum = parseInt(rating, 10)
    if (
      typeof productId !== "string" ||
      isNaN(ratingNum) ||
      ratingNum < 1 ||
      ratingNum > 5 ||
      typeof title !== "string" ||
      !title.trim() ||
      typeof comment !== "string" ||
      !comment.trim()
    ) {
      res.status(400).json({ error: "Valid productId, rating (1-5), title, and comment are required" })
      return
    }

    await client.query("BEGIN")

    const purchaseCheck = await client.query(
      `SELECT 1 FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE oi.product_id = $1 AND o.customer_id = $2 AND o.status = 'DELIVERED'
       LIMIT 1;`,
      [productId, user.id]
    )
    if (purchaseCheck.rows.length === 0) {
      await client.query("ROLLBACK")
      res.status(403).json({ error: "Only customers who have received this product can review it" })
      return
    }

    const existing = await client.query(
      "SELECT id FROM reviews WHERE product_id = $1 AND user_id = $2 LIMIT 1;",
      [productId, user.id]
    )
    if (existing.rows.length > 0) {
      await client.query("ROLLBACK")
      res.status(409).json({ error: "You have already reviewed this product" })
      return
    }

    const insertRes = await client.query(
      `INSERT INTO reviews (product_id, user_id, customer_name, rating, title, comment, verified_purchase, status)
       VALUES ($1, $2, $3, $4, $5, $6, true, 'APPROVED')
       RETURNING id, product_id as "productId", customer_name as "customerName", rating, title, comment,
                 created_at as "date", verified_purchase as "verifiedPurchase", helpful_count as "helpfulCount";`,
      [productId, user.id, user.name, ratingNum, title.trim().slice(0, 120), comment.trim().slice(0, 2000)]
    )

    const statsRes = await client.query(
      `SELECT COUNT(*)::int AS count, COALESCE(AVG(rating), 5.0)::numeric(3, 2) AS avg
       FROM reviews WHERE product_id = $1 AND status = 'APPROVED';`,
      [productId]
    )
    await client.query("UPDATE products SET rating = $1, review_count = $2, updated_at = NOW() WHERE id = $3;", [
      statsRes.rows[0].avg,
      statsRes.rows[0].count,
      productId,
    ])

    await client.query("COMMIT")
    res.status(201).json(insertRes.rows[0])
  } catch (error: any) {
    await client.query("ROLLBACK").catch(() => {})
    if (error?.code === "23505") {
      res.status(409).json({ error: "You have already reviewed this product" })
      return
    }
    console.error("Submit review error:", error)
    res.status(500).json({ error: "Failed to submit review" })
  } finally {
    client.release()
  }
})
