import { PoolClient } from "pg"
import { computeStockStatus } from "./orderLogic"

type Row = Record<string, any>

/**
 * Deducts stock exactly once per order. The unique reference + transaction log
 * row is the idempotency key, so webhook retries and verification requests
 * cannot double-deduct.
 */
export async function deductStockForOrder(client: PoolClient, order: Row): Promise<void> {
  const existing = await client.query(
    `SELECT 1 FROM inventory_transactions
     WHERE reference_id = $1 AND type = 'SALE_REDUCTION' LIMIT 1;`,
    [order.order_number]
  )
  if (existing.rows.length > 0) return

  const itemsRes = await client.query(
    "SELECT product_id, quantity FROM order_items WHERE order_id = $1 AND product_id IS NOT NULL;",
    [order.id]
  )

  for (const item of itemsRes.rows) {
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
      [item.quantity, item.product_id]
    )

    if (updated.rows.length === 0) {
      throw new Error(
        `Inventory for product ${item.product_id} is no longer sufficient to fulfil order ${order.order_number}`
      )
    }

    const newStock = updated.rows[0].stock
    await client.query(
      `INSERT INTO inventory_transactions (product_id, type, quantity, previous_stock, new_stock, reference_id, notes)
       VALUES ($1, 'SALE_REDUCTION', $2, $3, $4, $5, 'Order payment confirmed stock deduction');`,
      [item.product_id, item.quantity, newStock + item.quantity, newStock, order.order_number]
    )
  }
}

/**
 * Restores stock for an order exactly once. Used when an order is cancelled or
 * a pending payment fails.
 */
export async function releaseStockForOrder(client: PoolClient, order: Row): Promise<boolean> {
  const deducted = await client.query(
    `SELECT 1 FROM inventory_transactions
     WHERE reference_id = $1 AND type = 'SALE_REDUCTION' LIMIT 1;`,
    [order.order_number]
  )
  if (deducted.rows.length === 0) return false

  const restored = await client.query(
    `SELECT 1 FROM inventory_transactions
     WHERE reference_id = $1 AND type = 'ORDER_CANCEL_RESTORE' LIMIT 1;`,
    [order.order_number]
  )
  if (restored.rows.length > 0) return false

  const itemsRes = await client.query(
    "SELECT product_id, quantity FROM order_items WHERE order_id = $1 AND product_id IS NOT NULL;",
    [order.id]
  )

  for (const item of itemsRes.rows) {
    const updated = await client.query(
      `UPDATE products
       SET stock = stock + $1,
           stock_status = CASE
             WHEN stock + $1 <= 0 THEN 'OUT_OF_STOCK'
             WHEN stock + $1 <= low_stock_threshold THEN 'LOW_STOCK'
             ELSE 'IN_STOCK'
           END,
           updated_at = NOW()
       WHERE id = $2
       RETURNING stock;`,
      [item.quantity, item.product_id]
    )
    if (updated.rows.length === 0) continue
    const newStock = updated.rows[0].stock
    await client.query(
      `INSERT INTO inventory_transactions (product_id, type, quantity, previous_stock, new_stock, reference_id, notes)
       VALUES ($1, 'ORDER_CANCEL_RESTORE', $2, $3, $4, $5, 'Stock restored from cancelled or failed order');`,
      [item.product_id, item.quantity, newStock - item.quantity, newStock, order.order_number]
    )
  }
  return true
}

export async function appendTimeline(
  client: PoolClient,
  orderId: string,
  label: string,
  description: string
): Promise<void> {
  await client.query("UPDATE order_timeline SET current = false WHERE order_id = $1;", [orderId])
  await client.query(
    `INSERT INTO order_timeline (order_id, label, description, completed, current)
     VALUES ($1, $2, $3, true, true);`,
    [orderId, label, description]
  )
}

export async function recordStatusHistory(
  client: PoolClient,
  orderId: string,
  oldStatus: string | null,
  newStatus: string,
  actor: { id: string; name: string } | undefined,
  note?: string
): Promise<void> {
  await client.query(
    `INSERT INTO order_status_history (order_id, old_status, new_status, actor_id, actor_name, note)
     VALUES ($1, $2, $3, $4, $5, $6);`,
    [orderId, oldStatus, newStatus, actor?.id || null, actor?.name || null, note || null]
  )
}

export async function notifyCustomer(
  client: PoolClient,
  customerId: string | null,
  title: string,
  message: string,
  link: string,
  type: "ORDER" | "DELIVERY" | "PROMO" | "ACCOUNT" = "ORDER"
): Promise<void> {
  if (!customerId) return
  await client.query(
    `INSERT INTO notifications (user_id, title, message, type, read, link)
     VALUES ($1, $2, $3, $4, false, $5);`,
    [customerId, title, message, type, link]
  )
}

export function stockStatusFor(stock: number): string {
  return computeStockStatus(stock)
}
