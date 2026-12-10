import * as React from "react"
import { Package } from "lucide-react"
import { categoryVisual } from "@lib/catalog"
import { categories } from "@data/categories"
import { cn } from "@lib/utils"

interface ProductImageProps {
  productName: string
  categoryName?: string
  imageUrl?: string
  alt?: string
  className?: string
  size?: "sm" | "md" | "lg" | "xl"
}

/**
 * ProductImage — consistent 1:1 photographic presentation with a warm,
 * branded fallback. No icons competing with real photography.
 */
export function ProductImage({ productName, categoryName = "Groceries", imageUrl, alt, className, size = "md" }: ProductImageProps) {
  const visual = categoryVisual(categoryName)
  // If a product photo is missing, borrow the aisle's own photograph instead
  // of showing an icon — the shelf should always look like food.
  const aisleImage = categories.find((c) => c.name === categoryName)?.imageUrl
  const [imgError, setImgError] = React.useState(false)
  const [loaded, setLoaded] = React.useState(false)

  React.useEffect(() => {
    setImgError(false)
    setLoaded(false)
  }, [imageUrl])


  const initials = productName
    .replace(/[^a-zA-Z0-9 ]/g, "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase()

  const iconSizes = {
    sm: "h-4 w-4",
    md: "h-6 w-6",
    lg: "h-8 w-8",
    xl: "h-10 w-10",
  }

  // A broken product URL falls back to the aisle photo before we ever show an icon.
  // If the aisle photo is the same broken URL, fall through to the branded icon.
  const fallback = aisleImage && aisleImage !== imageUrl ? aisleImage : undefined
  const src = imageUrl && !imgError ? imageUrl : fallback
  const showImage = Boolean(src)

  return (
    <div
      className={cn("relative flex items-center justify-center overflow-hidden", className)}
      style={{ backgroundColor: showImage ? "var(--color-navy-100)" : visual.tint }}
    >
      {showImage ? (
        <>
          {!loaded && <div className="absolute inset-0 animate-pulse bg-navy-100" />}
          <img
            src={src}
            alt={alt ?? productName}
            className={cn(
              "h-full w-full object-cover transition-opacity duration-500",
              loaded ? "opacity-100" : "opacity-0"
            )}
            loading="lazy"
            onLoad={() => setLoaded(true)}
            onError={() => setImgError(true)}
          />
        </>
      ) : (
        <div className="flex h-full w-full select-none flex-col items-center justify-center gap-1.5 p-3 text-center">
          <Package className={cn("opacity-50", iconSizes[size])} style={{ color: visual.accent }} strokeWidth={1.4} />
          {size !== "sm" && (
            <span className="max-w-full truncate text-[10px] font-bold uppercase tracking-[0.14em] text-fc-earth/40">
              {initials || categoryName}
            </span>
          )}
        </div>
      )}
    </div>
  )
}
