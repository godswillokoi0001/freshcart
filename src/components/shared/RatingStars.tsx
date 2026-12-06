import { Star } from "lucide-react"
import { cn } from "@lib/utils"

export function RatingStars({ rating, className, showValue = false, count }: { rating: number; className?: string; showValue?: boolean; count?: number }) {
  return (
    <div className={cn("flex items-center gap-1.5", className)}>
      <div className="flex items-center gap-[1px]" aria-label={`${rating.toFixed(1)} out of 5 stars`}>
        {[1, 2, 3, 4, 5].map((i) => (
          <Star
            key={i}
            className={cn(
              "h-3 w-3",
              i <= Math.round(rating) ? "fill-fc-amber text-fc-amber" : "fill-navy-200 text-navy-200"
            )}
          />
        ))}
      </div>
      {showValue && <span className="tnum text-[11px] font-bold text-fc-earth">{rating.toFixed(1)}</span>}
      {count !== undefined && <span className="tnum text-[11px] text-fc-smoke">({count})</span>}
    </div>
  )
}
