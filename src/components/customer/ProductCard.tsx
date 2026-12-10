import { Link } from "react-router-dom"
import { Heart, Plus, Minus } from "lucide-react"
import type { Product } from "@app-types/index"
import { formatNaira, discountPercent } from "@lib/format"
import { ProductImage } from "@components/shared/ProductImage"
import { RatingStars } from "@components/shared/RatingStars"
import { useCart } from "@context/CartContext"
import { useWishlist } from "@context/WishlistContext"
import { cn } from "@lib/utils"

/**
 * ProductCard — a shelf label with room to breathe.
 * Large photography, strict type hierarchy, and an add control that is
 * always visible (never hover-only).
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
        "group relative flex flex-col border border-fc-cream-200 bg-white transition-all duration-200 hover:border-fc-earth/25 hover:shadow-[0_10px_30px_-18px_rgba(27,21,14,0.35)]",
        className
      )}
    >
      <div className="relative overflow-hidden bg-[#F6F1E7]">
        <Link to={`/products/${product.slug}`} className="block" tabIndex={-1} aria-hidden="true">
          <ProductImage
            productName={product.name}
            categoryName={product.categoryName}
            imageUrl={product.imageUrl}
            className="aspect-[4/5] w-full transition-transform duration-500 ease-out group-hover:scale-[1.04]"
            size="lg"
          />
        </Link>

        {discount && discount > 0 && (
          <span className="absolute left-3 top-3 bg-fc-market px-2 py-1 text-[10px] font-bold uppercase tracking-[0.06em] text-white">
            −{discount}%
          </span>
        )}
        {lowStock && (
          <span className="absolute bottom-3 left-3 bg-fc-earth/90 px-2 py-1 text-[9px] font-bold uppercase tracking-[0.08em] text-fc-cream">
            {product.stock} left
          </span>
        )}

        <button
          type="button"
          aria-label={has(product.id) ? "Remove from wishlist" : "Save to wishlist"}
          aria-pressed={has(product.id)}
          onClick={() => toggle(product)}
          className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center border border-fc-cream-200 bg-white/90 text-fc-earth backdrop-blur-sm transition-colors hover:bg-white"
        >
          <Heart
            className={cn(
              "h-4 w-4 transition-colors",
              has(product.id) ? "fill-fc-market text-fc-market" : "text-navy-500"
            )}
          />
        </button>

        {outOfStock && (
          <div className="absolute inset-0 flex items-center justify-center bg-fc-chalk/70 backdrop-blur-[1px]">
            <span className="bg-fc-earth px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-fc-cream">
              Sold out
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-3.5 sm:p-4">
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate text-[10px] font-bold uppercase tracking-[0.12em] text-fc-leaf">
            {product.brand}
          </span>
          <span className="shrink-0 text-[10px] text-fc-smoke">{product.unit}</span>
        </div>

        <Link
          to={`/products/${product.slug}`}
          className="mt-1.5 line-clamp-2 min-h-[2.6em] text-[14px] font-semibold leading-snug text-fc-earth transition-colors hover:text-fc-market"
        >
          {product.name}
        </Link>

        <div className="mt-2">
          <RatingStars rating={product.rating} count={product.reviewCount} />
        </div>

        <div className="mt-auto pt-4">
          <div className="flex items-baseline gap-2">
            <p className="tnum text-[17px] font-bold leading-none tracking-tight text-fc-earth">{formatNaira(product.price)}</p>
            {product.compareAtPrice && product.compareAtPrice > product.price && (
              <p className="tnum text-[11px] leading-none text-fc-smoke line-through">
                {formatNaira(product.compareAtPrice)}
              </p>
            )}
          </div>

          <div className="mt-3">
            {outOfStock ? (
              <span className="flex h-10 w-full items-center justify-center border border-fc-cream-200 text-[11px] font-semibold text-navy-400">
                Unavailable
              </span>
            ) : inCartQty > 0 ? (
              <div className="flex h-10 w-full items-center justify-between border border-fc-leaf bg-fc-leaf-50">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setQuantity(product.id, inCartQty - 1)}
                  className="flex h-full w-11 items-center justify-center text-fc-leaf transition-colors hover:bg-fc-leaf hover:text-white"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="tnum text-[12px] font-bold text-fc-leaf-700">{inCartQty} in cart</span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  disabled={inCartQty >= product.stock}
                  onClick={() => addItem(product, 1)}
                  className="flex h-full w-11 items-center justify-center text-fc-leaf transition-colors hover:bg-fc-leaf hover:text-white disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => addItem(product)}
                className="flex h-10 w-full items-center justify-center gap-1.5 bg-fc-earth text-[11px] font-bold uppercase tracking-[0.08em] text-fc-cream transition-colors hover:bg-fc-market"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
                Add to cart
              </button>
            )}
          </div>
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
        "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4",
        className
      )}
    >
      {products.map((p) => (
        <ProductCard key={p.id} product={p} />
      ))}
    </div>
  )
}
