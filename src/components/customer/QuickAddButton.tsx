import * as React from "react"
import { Check, Plus } from "lucide-react"
import { useCart } from "@context/CartContext"
import { cn } from "@lib/utils"
import type { Product } from "@app-types/index"

interface QuickAddButtonProps {
  product: Product
  /** "dark" sits on photography, "light" on paper surfaces */
  tone?: "light" | "dark"
  className?: string
}

/**
 * QuickAddButton — the one-tap add used in compact listings (price lists,
 * spotlights, ledger rows) where a full ProductCard would be too heavy.
 * Confirms in place instead of relying on a toast alone.
 */
export function QuickAddButton({ product, tone = "light", className }: QuickAddButtonProps) {
  const { addItem } = useCart()
  const [added, setAdded] = React.useState(false)
  const timer = React.useRef<number | undefined>(undefined)

  React.useEffect(() => () => window.clearTimeout(timer.current), [])

  const outOfStock = (product.stock ?? 0) <= 0

  const handleClick = (event: React.MouseEvent) => {
    event.preventDefault()
    event.stopPropagation()
    if (outOfStock) return
    addItem(product, 1)
    setAdded(true)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setAdded(false), 1400)
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={outOfStock}
      aria-label={outOfStock ? `${product.name} is out of stock` : `Add ${product.name} to cart`}
      title={outOfStock ? "Out of stock" : "Add to cart"}
      className={cn(
        "flex h-8 w-8 items-center justify-center border transition-colors",
        tone === "dark"
          ? "border-fc-cream/40 bg-fc-earth/70 text-fc-cream hover:border-fc-amber hover:bg-fc-amber hover:text-fc-earth"
          : "border-navy-200 bg-white text-fc-earth hover:border-fc-earth hover:bg-fc-earth hover:text-fc-cream",
        "disabled:cursor-not-allowed disabled:opacity-40",
        className
      )}
      style={{ borderRadius: 1 }}
    >
      {added ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} /> : <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />}
      <span className="sr-only" role="status">
        {added ? "Added to cart" : ""}
      </span>
    </button>
  )
}
