import { Minus, Plus, Trash2, Heart } from "lucide-react"
import { Link } from "react-router-dom"
import type { Product } from "@app-types/index"
import { formatNaira } from "@lib/format"
import { ProductImage } from "@components/shared/ProductImage"
import { useCart } from "@context/CartContext"
import { useWishlist } from "@context/WishlistContext"
import { cn } from "@lib/utils"

export function QuantityStepper({
  value,
  onChange,
  max = 99,
  size = "md",
  className,
}: {
  value: number
  onChange: (v: number) => void
  max?: number
  size?: "sm" | "md"
  className?: string
}) {
  const btn = size === "sm" ? "h-7 w-7" : "h-9 w-9"
  return (
    <div className={cn("inline-flex items-center border border-navy-300", className)}>
      <button
        type="button"
        aria-label="Decrease quantity"
        className={cn("flex items-center justify-center text-navy-600 transition-colors hover:bg-fc-cream disabled:opacity-30", btn)}
        onClick={() => onChange(Math.max(1, value - 1))}
        disabled={value <= 1}
      >
        <Minus className="h-3.5 w-3.5" />
      </button>
      <span className={cn("tnum min-w-9 text-center text-[13px] font-bold text-fc-earth", size === "sm" && "min-w-7 text-[11px]")}>
        {value}
      </span>
      <button
        type="button"
        aria-label="Increase quantity"
        className={cn("flex items-center justify-center text-navy-600 transition-colors hover:bg-fc-cream disabled:opacity-30", btn)}
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}

export function CartItemRow({ productId }: { productId: string; onNavigate?: () => void }) {
  const { lines, setQuantity, removeItem } = useCart()
  const { has, toggle, products } = useWishlist()
  const line = lines.find((l) => l.productId === productId)
  const product: Product | undefined = products.find((p) => p.id === productId)
  const fallback = lines.find((l) => l.productId === productId)!

  const name = product?.name ?? fallback.name
  const categoryName = product?.categoryName ?? "Household"
  const imageUrl = product?.imageUrl ?? fallback.imageUrl
  const stock = product?.stock ?? fallback.stock
  const outOfStock = product ? product.stockStatus === "OUT_OF_STOCK" : false

  if (!line) return null

  return (
    <div className={cn("flex gap-4 border-b border-fc-cream-200 py-5 first:pt-0", outOfStock && "opacity-60")}>
      <Link to={`/products/${product?.slug ?? ""}`} className="shrink-0">
        <ProductImage
          productName={name}
          categoryName={categoryName}
          imageUrl={imageUrl}
          className="h-[86px] w-[86px] sm:h-[104px] sm:w-[104px]"
          size="sm"
        />
      </Link>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-fc-leaf">{line.brand}</p>
            <Link
              to={`/products/${product?.slug ?? ""}`}
              className="mt-0.5 line-clamp-2 text-[14px] font-semibold leading-snug text-fc-earth transition-colors hover:text-fc-market"
            >
              {name}
            </Link>
            <p className="mt-0.5 text-[11px] text-fc-smoke">
              {line.unit} · {formatNaira(line.price)} each
            </p>
            {outOfStock && (
              <p className="mt-1 text-[11px] font-semibold text-danger-600">
                Out of stock — remove to continue checkout
              </p>
            )}
          </div>
          <div className="shrink-0 text-right">
            <p className="tnum text-[15px] font-bold text-fc-earth">{formatNaira(line.price * line.quantity)}</p>
            {line.quantity > 1 && (
              <p className="tnum mt-0.5 text-[10px] text-navy-400">×{line.quantity}</p>
            )}
          </div>
        </div>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
          <QuantityStepper
            value={line.quantity}
            onChange={(v) => setQuantity(line.productId, v)}
            max={stock}
            size="sm"
          />
          <div className="flex items-center gap-4">
            <button
              type="button"
              className="inline-flex items-center gap-1 text-[11px] font-medium text-navy-500 transition-colors hover:text-fc-earth"
              onClick={() => {
                if (!has(line.productId) && product) toggle(product)
                removeItem(line.productId)
              }}
            >
              <Heart className="h-3 w-3" /> Save
            </button>
            <button
              type="button"
              className="inline-flex items-center gap-1 text-[11px] font-medium text-navy-500 transition-colors hover:text-danger-600"
              onClick={() => removeItem(line.productId)}
            >
              <Trash2 className="h-3 w-3" /> Remove
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
