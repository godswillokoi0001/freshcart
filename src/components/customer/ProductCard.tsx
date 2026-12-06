import { Link } from "react-router-dom"
import { Heart, Plus, Minus, Check } from "lucide-react"
import type { Product } from "@app-types/index"
import { formatNaira, discountPercent } from "@lib/format"
import { ProductImage } from "@components/shared/ProductImage"
import { RatingStars } from "@components/shared/RatingStars"
import { useCart } from "@context/CartContext"
import { useWishlist } from "@context/WishlistContext"
import { cn } from "@lib/utils"

/**
 * ProductCard — a shelf label, not a marketing tile.
 * Brand, name, unit, rating and price in strict hierarchy.
 * The add action stays visible and honest on every breakpoint.
 */
export function ProductCard({ product, className }: { product: Product; className?: string }) {
  const { addItem, setQuantity, getQuantity } = useCart()
  const { has, toggle } = useWishlist()
  const discount = discountPercent(product.price, product.compareAtPrice)
  const outOfStock = product.stockStatus === "OUT_OF_STOCK"
  const lowStock = !outOfStock && (product.stockStatus === "LOW_STOCK" || (product.stock > 0 && product.stock <= 5))
  const inCartQty = getQuantity(product.id)

  return (
    <div
      className={cn(
        "group relative flex flex-col bg-white transition-colors duration-200 hover:bg-[#FFFDF9]",
        className
      )}
    >
      {/* Image */}
      <div className="relative overflow-hidden bg-fc-chalk">
        <Link to={`/products/${product.slug}`} className="block overflow-hidden" tabIndex={-1} aria-hidden="true">
          <ProductImage
            productName={product.name}
            categoryName={product.categoryName}
            imageUrl={product.imageUrl}
            className="aspect-square w-full transition-transform duration-500 ease-out group-hover:scale-[1.03]"
            size="md"
          />
        </Link>

        {discount && discount > 0 && (
          <span className="absolute left-0 top-0 bg-fc-market px-2 py-1 text-[10px] font-bold tracking-[0.04em] text-white">
            −{discount}%
          </span>
        )}
        {lowStock && (
          <span className="absolute bottom-2 left-2 bg-fc-earth/90 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.06em] text-fc-cream">
            {product.stock} left
          </span>
        )}

        <button
          type="button"
          aria-label={has(product.id) ? "Remove from wishlist" : "Save to wishlist"}
          aria-pressed={has(product.id)}
          onClick={() => toggle(product)}
          className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center bg-white/85 text-fc-earth opacity-100 backdrop-blur-sm transition-all hover:bg-white sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
        >
          <Heart
            className={cn(
              "h-3.5 w-3.5 transition-colors",
              has(product.id) ? "fill-fc-market text-fc-market" : "text-navy-500"
            )}
          />
        </button>

        {outOfStock && (
          <div className="absolute inset-0 flex items-center justify-center bg-fc-chalk/75 backdrop-blur-[1px]">
            <span className="bg-fc-earth px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-fc-cream">
              Sold out
            </span>
          </div>
        )}
      </div>

      {/* Details */}
      <div className="flex flex-1 flex-col p-3 sm:p-3.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate text-[10px] font-bold uppercase tracking-[0.1em] text-fc-leaf">
            {product.brand}
          </span>
          <span className="shrink-0 text-[10px] text-fc-smoke">{product.unit}</span>
        </div>

        <Link
          to={`/products/${product.slug}`}
          className="mt-1 line-clamp-2 min-h-[2.5em] text-[13px] font-semibold leading-snug text-fc-earth transition-colors hover:text-fc-market"
        >
          {product.name}
        </Link>

        <div className="mt-1.5">
          <RatingStars rating={product.rating} count={product.reviewCount} />
        </div>

        <div className="mt-auto flex items-end justify-between gap-2 pt-3">
          <div className="min-w-0">
            <p className="tnum text-[15px] font-bold leading-none text-fc-earth">{formatNaira(product.price)}</p>
            {product.compareAtPrice && product.compareAtPrice > product.price && (
              <p className="tnum mt-1 text-[10px] leading-none text-fc-smoke line-through">
                {formatNaira(product.compareAtPrice)}
              </p>
            )}
          </div>

          {outOfStock ? (
            <span className="shrink-0 border border-fc-cream-200 px-2.5 py-1.5 text-[10px] font-semibold text-navy-400">
              Unavailable
            </span>
          ) : inCartQty > 0 ? (
            <div className="flex shrink-0 items-center border border-fc-leaf bg-fc-leaf-50">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => setQuantity(product.id, inCartQty - 1)}
                className="flex h-8 w-7 items-center justify-center text-fc-leaf transition-colors hover:bg-fc-leaf hover:text-white"
              >
                <Minus className="h-3 w-3" />
              </button>
              <span className="tnum flex h-8 w-6 items-center justify-center text-[11px] font-bold text-fc-leaf-700">
                {inCartQty}
              </span>
              <button
                type="button"
                aria-label="Increase quantity"
                disabled={inCartQty >= product.stock}
                onClick={() => addItem(product, 1)}
                className="flex h-8 w-7 items-center justify-center text-fc-leaf transition-colors hover:bg-fc-leaf hover:text-white disabled:opacity-40"
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => addItem(product)}
              className="flex h-8 shrink-0 items-center gap-1 bg-fc-earth px-2.5 text-[10px] font-bold uppercase tracking-[0.06em] text-fc-cream transition-colors hover:bg-fc-market"
            >
              <Plus className="h-3 w-3" strokeWidth={2.5} />
              Add
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

/** Loading placeholder that matches the product grid geometry exactly. */
export function ProductGridSkeleton({ count = 10, className }: { count?: number; className?: string }) {
  return (
    <div
      className={cn(
        "grid grid-cols-2 gap-px border border-fc-cream-200 bg-fc-cream-200 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5",
        className
      )}
      aria-hidden="true"
    >
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex flex-col bg-white">
          <div className="aspect-square w-full animate-pulse bg-navy-100" />
          <div className="flex flex-1 flex-col gap-2 p-3.5">
            <div className="h-2 w-1/3 animate-pulse bg-navy-100" />
            <div className="h-3 w-4/5 animate-pulse bg-navy-100" />
            <div className="h-3 w-1/2 animate-pulse bg-navy-100" />
            <div className="mt-auto flex items-end justify-between pt-3">
              <div className="h-4 w-16 animate-pulse bg-navy-100" />
              <div className="h-8 w-14 animate-pulse bg-navy-100" />
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

export function ProductGrid({ products, className }: { products: Product[]; className?: string }) {
  return (
    <div
      className={cn(
        "grid grid-cols-2 gap-px border border-fc-cream-200 bg-fc-cream-200 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5",
        className
      )}
    >
      {products.map((p) => (
        <ProductCard key={p.id} product={p} />
      ))}
    </div>
  )
}

/** Compact checkmark used by confirmation states */
export function AddedCheck() {
  return <Check className="h-3.5 w-3.5" />
}
