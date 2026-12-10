import * as React from "react"
import type { Product } from "@app-types/index"
import { useToast } from "./ToastContext"
import { useAuth } from "./AuthContext"
import { cartApi, couponApi } from "../services/api"

export interface CartLine {
  productId: string
  name: string
  brand: string
  unit: string
  price: number
  compareAtPrice?: number
  imageUrl: string
  stock: number
  categoryName: string
  quantity: number
}

interface CartContextValue {
  lines: CartLine[]
  itemCount: number
  subtotal: number
  deliveryFee: number
  discount: number
  total: number
  couponCode: string | null
  addItem: (product: Product, quantity?: number) => void
  removeItem: (productId: string) => void
  setQuantity: (productId: string, quantity: number) => void
  clearCart: () => void
  applyCoupon: (code: string) => Promise<boolean>
  removeCoupon: () => void
  isInCart: (productId: string) => boolean
  getQuantity: (productId: string) => number
}

const CartContext = React.createContext<CartContextValue | null>(null)

const STORAGE_KEY = "freshcart-cart"
const FREE_DELIVERY_THRESHOLD = 100000

function loadCart(): CartLine[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function mapServerCart(items: any[]): CartLine[] {
  return items.map((itm) => ({
    productId: itm.productId,
    name: itm.name,
    brand: itm.brand || "",
    unit: itm.unit || "item",
    price: Number(itm.price),
    compareAtPrice: itm.compareAtPrice != null ? Number(itm.compareAtPrice) : undefined,
    imageUrl: itm.imageUrl,
    stock: Number(itm.stock) || 0,
    categoryName: itm.categoryName || "",
    quantity: Number(itm.quantity),
  }))
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = React.useState<CartLine[]>(loadCart)
  const [couponCode, setCouponCode] = React.useState<string | null>(null)
  const [serverDiscount, setServerDiscount] = React.useState<number>(0)
  const { success, error: toastError } = useToast()
  const { isSignedIn } = useAuth()

  const linesRef = React.useRef(lines)
  React.useEffect(() => {
    linesRef.current = lines
  }, [lines])

  React.useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lines))
    } catch {
      // ignore storage failures
    }
  }, [lines])

  // On sign-in, merge the guest cart into the account and then adopt the
  // server cart as the single source of truth (including an empty cart).
  React.useEffect(() => {
    if (!isSignedIn) return
    let cancelled = false

    async function syncWithBackend() {
      try {
        const guestLines = linesRef.current
        if (guestLines.length > 0) {
          const mergeRes = await cartApi.merge(
            guestLines.map((l) => ({ productId: l.productId, quantity: l.quantity }))
          )
          const adjustments = mergeRes.adjustments || []
          if (adjustments.length > 0) {
            toastError(
              "Cart updated",
              "Some quantities were limited by available stock while merging your guest cart."
            )
          }
        }
        const backendCart = await cartApi.get()
        if (!cancelled) {
          setLines(mapServerCart(backendCart.items || []))
        }
      } catch {
        // The account cart could not be reached. The guest cart stays intact and
        // the shopper is not interrupted with an error they cannot act on.
        if (!cancelled) console.warn("Account cart could not be synced.")
      }
    }

    syncWithBackend()
    return () => {
      cancelled = true
    }
  }, [isSignedIn, toastError])

  const addItem = React.useCallback(
    (product: Product, quantity = 1) => {
      if (product.stockStatus === "OUT_OF_STOCK" || product.stockStatus === "DISCONTINUED") {
        toastError("Out of stock", `${product.name} is currently unavailable.`)
        return
      }

      const prev = linesRef.current
      const existing = prev.find((l) => l.productId === product.id)
      const desired = (existing?.quantity || 0) + quantity
      const nextQty = Math.min(desired, product.stock)

      if (nextQty <= 0) {
        toastError("Out of stock", `${product.name} is currently unavailable.`)
        return
      }
      if (nextQty === existing?.quantity) return

      const next = existing
        ? prev.map((l) =>
            l.productId === product.id
              ? { ...l, price: product.price, compareAtPrice: product.compareAtPrice, stock: product.stock, quantity: nextQty }
              : l
          )
        : [
            ...prev,
            {
              productId: product.id,
              name: product.name,
              brand: product.brand,
              unit: product.unit,
              price: product.price,
              compareAtPrice: product.compareAtPrice,
              imageUrl: product.imageUrl,
              stock: product.stock,
              categoryName: product.categoryName,
              quantity: nextQty,
            },
          ]

      setLines(next)
      success("Added to cart", `${product.name} (${product.unit})`)

      if (isSignedIn) {
        cartApi.updateItem(product.id, nextQty).catch((err: any) => {
          setLines(prev)
          toastError("Cart not updated", err.message || "Could not save this item to your cart.")
        })
      }
    },
    [success, toastError, isSignedIn]
  )

  const removeItem = React.useCallback(
    (productId: string) => {
      const prev = linesRef.current
      setLines(prev.filter((l) => l.productId !== productId))
      if (isSignedIn) {
        cartApi.removeItem(productId).catch((err: any) => {
          setLines(prev)
          toastError("Cart not updated", err.message || "Could not remove this item.")
        })
      }
    },
    [isSignedIn, toastError]
  )

  const setQuantity = React.useCallback(
    (productId: string, quantity: number) => {
      const prev = linesRef.current
      const line = prev.find((l) => l.productId === productId)
      if (!line) return

      if (quantity <= 0) {
        removeItem(productId)
        return
      }

      const capped = Math.min(quantity, line.stock)
      if (capped !== quantity) {
        toastError("Stock limit", `Only ${line.stock} units of ${line.name} are available.`)
      }
      if (capped === line.quantity) return

      setLines(prev.map((l) => (l.productId === productId ? { ...l, quantity: capped } : l)))
      if (isSignedIn) {
        cartApi.updateItem(productId, capped).catch((err: any) => {
          setLines(prev)
          toastError("Cart not updated", err.message || "Could not update this item.")
        })
      }
    },
    [isSignedIn, removeItem, toastError]
  )

  const clearCart = React.useCallback(() => {
    setLines([])
    setCouponCode(null)
    setServerDiscount(0)
    if (isSignedIn) {
      cartApi.clear().catch((err: any) => {
        toastError("Cart not cleared", err.message || "Could not clear the cart on the server.")
      })
    }
  }, [isSignedIn, toastError])

  const subtotal = React.useMemo(() => lines.reduce((s, l) => s + l.price * l.quantity, 0), [lines])

  const applyCoupon = React.useCallback(
    async (code: string) => {
      const normalized = code.trim().toUpperCase()
      if (!normalized) {
        toastError("Coupon required", "Enter a coupon code first.")
        return false
      }
      try {
        const res = await couponApi.validate(normalized, subtotal)
        if (res.valid) {
          setCouponCode(res.code)
          setServerDiscount(res.discount)
          success("Coupon applied", res.message)
          return true
        }
        toastError("Invalid coupon", "Coupon could not be applied.")
        return false
      } catch (err: any) {
        toastError("Invalid coupon", err.message || `"${code}" is not valid.`)
        return false
      }
    },
    [subtotal, success, toastError]
  )

  const removeCoupon = React.useCallback(() => {
    setCouponCode(null)
    setServerDiscount(0)
  }, [])

  const itemCount = React.useMemo(() => lines.reduce((s, l) => s + l.quantity, 0), [lines])
  const deliveryFee = subtotal === 0 ? 0 : subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : 1500

  const discount = React.useMemo(() => {
    if (!couponCode) return 0
    return Math.min(serverDiscount, subtotal)
  }, [couponCode, serverDiscount, subtotal])

  const total = Math.max(0, subtotal + deliveryFee - discount)

  const isInCart = React.useCallback((productId: string) => lines.some((l) => l.productId === productId), [lines])
  const getQuantity = React.useCallback(
    (productId: string) => lines.find((l) => l.productId === productId)?.quantity ?? 0,
    [lines]
  )

  const value: CartContextValue = {
    lines,
    itemCount,
    subtotal,
    deliveryFee,
    discount,
    total,
    couponCode,
    addItem,
    removeItem,
    setQuantity,
    clearCart,
    applyCoupon,
    removeCoupon,
    isInCart,
    getQuantity,
  }

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const ctx = React.useContext(CartContext)
  if (!ctx) throw new Error("useCart must be used within CartProvider")
  return ctx
}

export { FREE_DELIVERY_THRESHOLD }
