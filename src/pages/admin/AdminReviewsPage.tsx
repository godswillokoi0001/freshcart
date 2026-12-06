import * as React from "react"
import { Search, Star, BadgeCheck, RefreshCw } from "lucide-react"
import { Input } from "@components/ui/Input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@components/ui/Select"
import { Panel } from "@components/shared/Panel"
import { RatingStars } from "@components/shared/RatingStars"
import { useApi, reviewApi } from "@services/api"
import { formatDate } from "@lib/format"
import type { Product, Review } from "@app-types/index"

const ratingFilters = ["all", "5", "4", "3", "2", "1"] as const

interface ReviewWithProduct extends Review {
  productName: string
}

export function AdminReviewsPage() {
  const { productApi } = useApi()
  const [reviews, setReviews] = React.useState<ReviewWithProduct[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [reloadKey, setReloadKey] = React.useState(0)
  const [search, setSearch] = React.useState("")
  const [ratingFilter, setRatingFilter] = React.useState<(typeof ratingFilters)[number]>("all")

  React.useEffect(() => {
    let cancelled = false
    const init = async () => {
      setLoading(true)
      setError(null)
      try {
        const productRes = await productApi.list({ status: "ALL", limit: 30 })
        const products = (productRes.products || []) as Product[]
        // The API exposes approved reviews per product; aggregate the newest set.
        const results = await Promise.allSettled(
          products.map(async (p) => {
            const list = (await reviewApi.getProductReviews(p.id)) as Review[]
            return (Array.isArray(list) ? list : []).map((r) => ({ ...r, productName: p.name }))
          })
        )
        if (cancelled) return
        const merged = results
          .flatMap((r) => (r.status === "fulfilled" ? r.value : []))
          .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
        setReviews(merged)
      } catch (err: any) {
        if (!cancelled) setError(err?.message || "Could not load reviews.")
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    init()
    return () => {
      cancelled = true
    }
  }, [productApi, reloadKey])

  const filtered = React.useMemo(() => {
    let list = [...reviews]
    if (search) {
      const q = search.toLowerCase()
      list = list.filter(
        (r) =>
          (r.title || "").toLowerCase().includes(q) ||
          (r.comment || "").toLowerCase().includes(q) ||
          (r.customerName || "").toLowerCase().includes(q) ||
          (r.productName || "").toLowerCase().includes(q)
      )
    }
    if (ratingFilter !== "all") list = list.filter((r) => r.rating === Number(ratingFilter))
    return list
  }, [reviews, search, ratingFilter])

  const average = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <p className="text-[13px] font-semibold text-fc-earth">{filtered.length} review{filtered.length !== 1 ? "s" : ""}</p>
          <span className="flex items-center gap-2 text-[11px] text-fc-smoke">
            <RatingStars rating={average} showValue /> average across the newest approved reviews
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="relative min-w-0 flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-400" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search reviews, products or customers…" className="h-10 pl-9" aria-label="Search reviews" />
          </div>
          <Select value={ratingFilter} onValueChange={(v) => setRatingFilter(v as typeof ratingFilter)}>
            <SelectTrigger className="w-36" aria-label="Filter by rating"><SelectValue placeholder="Rating" /></SelectTrigger>
            <SelectContent>
              {ratingFilters.map((r) => (
                <SelectItem key={r} value={r}>{r === "all" ? "All ratings" : `${r} stars`}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {error && (
        <div className="flex flex-col items-center gap-3 border border-danger-200 bg-danger-50/40 px-6 py-8 text-center sm:flex-row sm:justify-between sm:text-left">
          <p className="text-[12px] text-navy-600">{error}</p>
          <button type="button" onClick={() => setReloadKey((k) => k + 1)} className="inline-flex items-center gap-1.5 text-[11px] font-bold text-fc-earth hover:underline">
            <RefreshCw className="h-3.5 w-3.5" /> Retry
          </button>
        </div>
      )}

      <Panel flush>
        {loading ? (
          <div className="divide-y divide-navy-100">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="space-y-2 px-4 py-4">
                <div className="h-3 w-1/3 animate-pulse bg-navy-50" />
                <div className="h-3 w-4/5 animate-pulse bg-navy-50" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-4 py-14 text-center">
            <p className="text-[13px] font-semibold text-fc-earth">No reviews to show.</p>
            <p className="mx-auto mt-1 max-w-sm text-[12px] text-fc-smoke">
              Reviews appear here once customers who received an order submit them.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-navy-100">
            {filtered.map((r) => (
              <li key={r.id} className="px-4 py-4 sm:px-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-fc-earth">{r.title}</p>
                    <p className="mt-0.5 text-[11px] text-fc-smoke">
                      {r.customerName} · {r.productName} · {formatDate(r.date)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {r.verifiedPurchase && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.06em] text-fc-leaf">
                        <BadgeCheck className="h-3 w-3" /> Verified
                      </span>
                    )}
                    <span className="tnum inline-flex items-center gap-1 text-[11px] font-bold text-fc-earth">
                      {r.rating} <Star className="h-3 w-3 fill-fc-amber text-fc-amber" />
                    </span>
                  </div>
                </div>
                <p className="mt-2 max-w-3xl text-[12px] leading-relaxed text-navy-600">{r.comment}</p>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  )
}
