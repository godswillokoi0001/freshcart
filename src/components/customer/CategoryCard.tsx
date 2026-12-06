import * as React from "react"
import { Link } from "react-router-dom"
import { ChevronRight, Package } from "lucide-react"
import type { Category } from "@app-types/index"
import { categoryVisual } from "@lib/catalog"
import { cn } from "@lib/utils"

export function CategoryCard({ category, className }: { category: Category; className?: string }) {
  const visual = categoryVisual(category.name)
  const [imgError, setImgError] = React.useState(false)

  return (
    <Link
      to={`/categories/${category.slug}`}
      className={cn("group flex flex-col overflow-hidden bg-white", className)}
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-fc-cream">
        {category.imageUrl && !imgError ? (
          <img
            src={category.imageUrl}
            alt={category.name}
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
            loading="lazy"
            onError={() => setImgError(true)}
          />
        ) : (
          <div
            className="flex h-full w-full items-center justify-center"
            style={{ backgroundColor: visual.tint, color: visual.accent }}
          >
            <Package className="h-7 w-7 opacity-50" strokeWidth={1.4} />
          </div>
        )}
      </div>

      <div className="flex items-baseline justify-between gap-2 px-3 py-2.5">
        <span className="truncate text-[13px] font-semibold text-fc-earth transition-colors group-hover:text-fc-market">
          {category.name}
        </span>
        <span className="tnum shrink-0 text-[10px] text-navy-400">{category.productCount}</span>
      </div>
    </Link>
  )
}

export function CategoryBanner({ category }: { category: Category }) {
  const visual = categoryVisual(category.name)
  const [imgError, setImgError] = React.useState(false)

  return (
    <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-xl">
        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-fc-leaf">Aisle</p>
        <h1 className="display mt-2 text-fc-earth" style={{ fontSize: "clamp(2.1rem, 4vw, 3rem)" }}>
          {category.name}
        </h1>
        <p className="mt-3 max-w-md text-[13px] leading-relaxed text-fc-smoke">{category.description}</p>
        <Link
          to="/categories"
          className="mt-4 inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-[0.08em] text-fc-earth underline decoration-navy-300 underline-offset-4 transition-colors hover:decoration-fc-earth"
        >
          All aisles <ChevronRight className="h-3 w-3" />
        </Link>
      </div>

      {category.imageUrl && !imgError ? (
        <div className="hidden h-32 w-44 shrink-0 overflow-hidden bg-fc-cream sm:block">
          <img
            src={category.imageUrl}
            alt={category.name}
            className="h-full w-full object-cover"
            onError={() => setImgError(true)}
          />
        </div>
      ) : (
        <div
          className="hidden h-32 w-44 shrink-0 items-center justify-center sm:flex"
          style={{ backgroundColor: visual.tint, color: visual.accent }}
        >
          <Package className="h-10 w-10 opacity-50" strokeWidth={1.2} />
        </div>
      )}
    </div>
  )
}
