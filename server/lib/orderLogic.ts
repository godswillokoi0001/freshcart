import crypto from "crypto"

export const ORDER_STATUSES = [
  "PENDING",
  "CONFIRMED",
  "PREPARING",
  "PACKED",
  "READY_FOR_PICKUP",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
] as const

export type OrderStatus = (typeof ORDER_STATUSES)[number]

// Forward-only fulfilment graph. Terminal states have no outgoing transitions.
const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PREPARING", "CANCELLED"],
  PREPARING: ["PACKED", "CANCELLED"],
  PACKED: ["READY_FOR_PICKUP", "CANCELLED"],
  READY_FOR_PICKUP: ["OUT_FOR_DELIVERY", "CANCELLED"],
  OUT_FOR_DELIVERY: ["DELIVERED", "CANCELLED"],
  DELIVERED: [],
  CANCELLED: [],
}

export function isValidOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === "string" && (ORDER_STATUSES as readonly string[]).includes(value)
}

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  if (from === to) return false
  return TRANSITIONS[from]?.includes(to) ?? false
}

/**
 * Role-specific transition permissions layered on top of the transition graph.
 * Customers never change status through this path (cancellation has its own route).
 */
export function roleCanTransition(role: string, from: OrderStatus, to: OrderStatus): boolean {
  if (!canTransition(from, to)) return false
  if (role === "admin" || role === "super-admin") return true
  if (role === "staff") return to !== "DELIVERED" && to !== "CANCELLED"
  if (role === "rider") return to === "OUT_FOR_DELIVERY"
  return false
}

export function computeStockStatus(stock: number, lowStockThreshold = 5): string {
  if (stock <= 0) return "OUT_OF_STOCK"
  if (stock <= lowStockThreshold) return "LOW_STOCK"
  return "IN_STOCK"
}

export interface CouponLike {
  status: string
  expires_at?: string | Date | null
  usage_limit: number
  used_count: number
  min_order: number | string
  discount_type: "PERCENTAGE" | "FIXED"
  discount_value: number | string
  max_discount?: number | string | null
}

export function calculateCouponDiscount(
  coupon: CouponLike,
  subtotal: number,
  now: Date = new Date()
): { valid: boolean; discount: number; error?: string } {
  if (coupon.status !== "ACTIVE") return { valid: false, discount: 0, error: "This coupon is no longer active" }
  if (coupon.expires_at && new Date(coupon.expires_at).getTime() <= now.getTime()) {
    return { valid: false, discount: 0, error: "This coupon has expired" }
  }
  if (coupon.usage_limit > 0 && coupon.used_count >= coupon.usage_limit) {
    return { valid: false, discount: 0, error: "This coupon has reached its maximum usage limit" }
  }
  const minOrder = Number(coupon.min_order) || 0
  if (subtotal < minOrder) {
    return { valid: false, discount: 0, error: `Minimum order of ₦${minOrder.toLocaleString()} required` }
  }

  let discount = 0
  if (coupon.discount_type === "PERCENTAGE") {
    discount = Math.round((subtotal * Number(coupon.discount_value)) / 100)
    const maxDiscount = coupon.max_discount != null ? Number(coupon.max_discount) : null
    if (maxDiscount != null && discount > maxDiscount) discount = maxDiscount
  } else {
    discount = Number(coupon.discount_value) || 0
  }

  discount = Math.max(0, Math.min(discount, subtotal))
  return { valid: true, discount }
}

/** Delivery pricing is decided server-side from the chosen slot. */
export const DELIVERY_SLOTS: Record<string, { label: string; fee: number }> = {
  express: { label: "Express (within 2 hours)", fee: 2000 },
  morning: { label: "Morning (8:00 – 12:00)", fee: 1500 },
  afternoon: { label: "Afternoon (12:00 – 16:00)", fee: 1500 },
  evening: { label: "Evening (16:00 – 20:00)", fee: 1500 },
  tomorrow: { label: "Tomorrow (first available slot)", fee: 1000 },
}

export const FREE_DELIVERY_THRESHOLD = 100000

export function calculateDeliveryFee(subtotal: number, slotId?: string): number {
  if (subtotal >= FREE_DELIVERY_THRESHOLD) return 0
  const slot = slotId ? DELIVERY_SLOTS[slotId] : undefined
  return slot ? slot.fee : 1500
}

/** Cryptographically random, human-readable, collision resistant order number. */
export function generateOrderNumber(now: Date = new Date()): string {
  const stamp = now.getTime().toString(36).toUpperCase().slice(-4)
  const random = crypto.randomInt(0, 36 ** 4)
  return `FC-${stamp}${random.toString(36).toUpperCase().padStart(4, "0")}`
}

export function normalizeCartItems(
  items: unknown
): { productId: string; quantity: number }[] | { error: string } {
  if (!Array.isArray(items) || items.length === 0) {
    return { error: "Checkout cart cannot be empty" }
  }

  const merged = new Map<string, number>()
  for (const raw of items) {
    if (!raw || typeof raw !== "object") return { error: "Invalid cart item" }
    const productId = (raw as any).productId
    const quantity = Number((raw as any).quantity)
    if (typeof productId !== "string" || !productId.trim()) return { error: "Invalid cart item" }
    if (!Number.isInteger(quantity) || quantity <= 0 || quantity > 99) {
      return { error: "Item quantities must be whole numbers between 1 and 99" }
    }
    merged.set(productId.trim(), (merged.get(productId.trim()) || 0) + quantity)
  }

  const normalized = [...merged.entries()].map(([productId, quantity]) => ({ productId, quantity }))
  if (normalized.some((i) => i.quantity > 99)) {
    return { error: "Item quantities must be whole numbers between 1 and 99" }
  }
  return normalized
}
