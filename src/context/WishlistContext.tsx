import * as React from "react"
import type { Product } from "@app-types/index"
import { useToast } from "./ToastContext"
import { useAuth } from "./AuthContext"
import { wishlistApi } from "../services/api"

interface WishlistContextValue {
  ids: string[]
  toggle: (product: Product) => void
  has: (productId: string) => boolean
  products: Product[]
  count: number
}

const WishlistContext = React.createContext<WishlistContextValue | null>(null)

const STORAGE_KEY = "freshcart-wishlist"
const STORAGE_ITEMS_KEY = "freshcart-wishlist-items"

function load(): Product[] {
  try {
    const raw = localStorage.getItem(STORAGE_ITEMS_KEY) || localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    // Backwards compatibility: older storage held only product ids.
    if (parsed.every((v) => typeof v === "string")) return []
    return parsed
  } catch {
    return []
  }
}

function mapWishlistItem(row: any): Product {
  return {
    id: row.productId,
    name: row.name,
    slug: row.slug || row.productId,
    description: row.description || "",
    categoryId: row.categoryId || "",
    categoryName: row.categoryName || "",
    brand: row.brand || "",
    unit: row.unit || "item",
    price: Number(row.price) || 0,
    compareAtPrice: row.compareAtPrice != null ? Number(row.compareAtPrice) : undefined,
    sku: row.sku || "",
    stock: Number(row.stock) || 0,
    stockStatus: row.stockStatus || "IN_STOCK",
    imageUrl: row.imageUrl || "",
    images: Array.isArray(row.images) ? row.images : [],
    rating: Number(row.rating) || 0,
    reviewCount: Number(row.reviewCount) || 0,
    status: "ACTIVE",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    details: Array.isArray(row.details) ? row.details : [],
  }
}

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const [products, setProducts] = React.useState<Product[]>(load)
  const { success, error: toastError } = useToast()
  const { isSignedIn, token } = useAuth()

  const productsRef = React.useRef(products)
  React.useEffect(() => {
    productsRef.current = products
  }, [products])

  React.useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ITEMS_KEY, JSON.stringify(products))
      localStorage.setItem(STORAGE_KEY, JSON.stringify(products.map((p) => p.id)))
    } catch {
      // ignore
    }
  }, [products])

  React.useEffect(() => {
    if (!isSignedIn || !token) return
    let cancelled = false
    wishlistApi
      .get()
      .then((res) => {
        if (cancelled || !Array.isArray(res?.items)) return
        setProducts(res.items.map(mapWishlistItem))
      })
      .catch((e) => {
        if (!cancelled) toastError("Wishlist", e.message || "Could not load your wishlist.")
      })
    return () => {
      cancelled = true
    }
  }, [isSignedIn, token, toastError])

  const toggle = React.useCallback(
    (product: Product) => {
      const prev = productsRef.current
      const exists = prev.some((p) => p.id === product.id)
      const next = exists ? prev.filter((p) => p.id !== product.id) : [...prev, product]

      setProducts(next)
      success(exists ? "Removed from wishlist" : "Saved to wishlist", product.name)

      if (isSignedIn) {
        wishlistApi
          .toggle(product.id)
          .then((res) => {
            // Reconcile with the authoritative result.
            if (res.inWishlist && !next.some((p) => p.id === product.id)) {
              setProducts((cur) => [...cur, product])
            } else if (!res.inWishlist && next.some((p) => p.id === product.id)) {
              setProducts((cur) => cur.filter((p) => p.id !== product.id))
            }
          })
          .catch((err: any) => {
            setProducts(prev)
            toastError("Wishlist not updated", err.message || "Could not update your wishlist.")
          })
      }
    },
    [success, toastError, isSignedIn]
  )

  const has = React.useCallback((productId: string) => products.some((p) => p.id === productId), [products])

  return (
    <WishlistContext.Provider
      value={{ ids: products.map((p) => p.id), toggle, has, products, count: products.length }}
    >
      {children}
    </WishlistContext.Provider>
  )
}

export function useWishlist() {
  const ctx = React.useContext(WishlistContext)
  if (!ctx) throw new Error("useWishlist must be used within WishlistProvider")
  return ctx
}
