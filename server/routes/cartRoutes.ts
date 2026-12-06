import { Router, Request, Response } from "express"
import { query, getClient } from "../db"
import { authenticateToken } from "../auth"

export const cartRouter = Router()

// Get customer's cart with authoritative DB prices and current stock
cartRouter.get("/", authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id
    const cartRes = await query(
      `SELECT ci.product_id as "productId", ci.quantity,
              p.name, p.brand, p.unit, p.price::float, p.compare_at_price::float as "compareAtPrice",
              p.image_url as "imageUrl", p.stock, p.stock_status as "stockStatus", p.slug,
              p.category_name as "categoryName"
       FROM cart_items ci
       JOIN products p ON p.id = ci.product_id
       WHERE ci.user_id = $1 AND p.status = 'ACTIVE'
       ORDER BY ci.created_at ASC;`,
      [userId]
    )

    const items = cartRes.rows
    const subtotal = items.reduce((acc, item) => acc + item.price * item.quantity, 0)
    const totalItems = items.reduce((acc, item) => acc + item.quantity, 0)

    res.json({ items, subtotal, totalItems })
  } catch (error: any) {
    console.error("Fetch cart error:", error)
    res.status(500).json({ error: "Failed to fetch cart" })
  }
})

// Add or update cart item
cartRouter.post("/", authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id
    const { productId, quantity } = req.body || {}

    if (!productId || typeof productId !== "string" || !Number.isInteger(quantity) || quantity <= 0) {
      res.status(400).json({ error: "Valid productId and positive whole quantity are required" })
      return
    }

    const productRes = await query(
      "SELECT id, name, stock, stock_status FROM products WHERE id = $1 AND status = 'ACTIVE';",
      [productId]
    )

    if (productRes.rows.length === 0) {
      res.status(404).json({ error: "Product not found or unavailable" })
      return
    }

    const product = productRes.rows[0]
    if (product.stock_status === "OUT_OF_STOCK" || product.stock < quantity) {
      res.status(400).json({
        error: `Only ${product.stock} units of ${product.name} are available in stock.`,
        availableStock: product.stock,
      })
      return
    }

    await query(
      `INSERT INTO cart_items (user_id, product_id, quantity, updated_at)
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT (user_id, product_id) DO UPDATE SET
         quantity = EXCLUDED.quantity,
         updated_at = NOW();`,
      [userId, productId, quantity]
    )

    res.json({ success: true, message: "Cart updated" })
  } catch (error: any) {
    console.error("Update cart error:", error)
    res.status(500).json({ error: "Failed to update cart" })
  }
})

// Remove single product from cart
cartRouter.delete("/:productId", authenticateToken, async (req: Request, res: Response) => {
  try {
    await query("DELETE FROM cart_items WHERE user_id = $1 AND product_id = $2", [req.user!.id, req.params.productId])
    res.json({ success: true, message: "Item removed from cart" })
  } catch (error: any) {
    console.error("Remove cart item error:", error)
    res.status(500).json({ error: "Failed to remove item from cart" })
  }
})

// Clear entire cart
cartRouter.delete("/", authenticateToken, async (req: Request, res: Response) => {
  try {
    await query("DELETE FROM cart_items WHERE user_id = $1", [req.user!.id])
    res.json({ success: true, message: "Cart cleared" })
  } catch (error: any) {
    console.error("Clear cart error:", error)
    res.status(500).json({ error: "Failed to clear cart" })
  }
})

// Merge guest cart items into the account cart: quantities are summed (never
// silently take an arbitrary maximum) and clamped to live stock with a report.
cartRouter.post("/merge", authenticateToken, async (req: Request, res: Response) => {
  const client = await getClient()
  try {
    const userId = req.user!.id
    const { items } = req.body || {}

    if (!Array.isArray(items) || items.length === 0) {
      res.json({ success: true, message: "No items to merge", adjustments: [] })
      return
    }

    const adjustments: { productId: string; requested: number; applied: number; reason?: string }[] = []

    await client.query("BEGIN")

    for (const item of items) {
      const productId = item?.productId
      const requestedQty = Number(item?.quantity)
      if (typeof productId !== "string" || !Number.isInteger(requestedQty) || requestedQty <= 0) continue

      const productRes = await client.query(
        "SELECT stock, stock_status, name FROM products WHERE id = $1 AND status = 'ACTIVE' FOR UPDATE;",
        [productId]
      )
      if (productRes.rows.length === 0) {
        adjustments.push({ productId, requested: requestedQty, applied: 0, reason: "unavailable" })
        continue
      }

      const product = productRes.rows[0]
      const existing = await client.query(
        "SELECT quantity FROM cart_items WHERE user_id = $1 AND product_id = $2;",
        [userId, productId]
      )
      const existingQty = existing.rows[0]?.quantity || 0
      const desired = existingQty + requestedQty
      const applied = Math.min(desired, product.stock)

      if (applied !== desired) {
        adjustments.push({ productId, requested: desired, applied, reason: "stock_limit" })
      }
      if (applied <= 0) continue

      await client.query(
        `INSERT INTO cart_items (user_id, product_id, quantity, updated_at)
         VALUES ($1, $2, $3, NOW())
         ON CONFLICT (user_id, product_id) DO UPDATE SET quantity = EXCLUDED.quantity, updated_at = NOW();`,
        [userId, productId, applied]
      )
    }

    await client.query("COMMIT")
    res.json({ success: true, message: "Guest cart merged into account", adjustments })
  } catch (error: any) {
    await client.query("ROLLBACK").catch(() => {})
    console.error("Merge cart error:", error)
    res.status(500).json({ error: "Failed to merge cart" })
  } finally {
    client.release()
  }
})
