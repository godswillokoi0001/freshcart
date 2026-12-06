import * as React from "react"
import { Link } from "react-router-dom"
import { BadgePercent } from "lucide-react"
import { ProductGrid, ProductGridSkeleton } from "@/components/customer/ProductCard"
import { QuickAddButton } from "@/components/customer/QuickAddButton"
import { useApi } from "@services/api"
import { discountPercent, formatNaira } from "@lib/format"
import type { Product } from "@app-types/index"

export function DealsPage() {
  const { productApi } = useApi()
  const [dealProducts, setDealProducts] = React.useState<Product[]>([])
  const [loading, setLoading] = React.useState(true)

  React.useEffect(() => {
    let cancelled = false
    const fetchDeals = async () => {
      try {
        const res = await productApi.list({ deal: true, limit: 60 })
        if (!cancelled) setDealProducts((res.products || []) as Product[])
      } catch (err) {
        console.warn("Failed to fetch deals:", err)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    fetchDeals()
    return () => {
      cancelled = true
    }
  }, [productApi])

  const deepest = [...dealProducts]
    .sort((a, b) => discountPercent(b.price, b.compareAtPrice) - discountPercent(a.price, a.compareAtPrice))
    .slice(0, 3)

  return (
    <div>
      <header className="bg-fc-earth">
        <div className="container py-12 sm:py-16">
          <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-fc-amber">
            <BadgePercent className="h-3.5 w-3.5" /> Revised every morning
          </p>
          <h1 className="display mt-4 max-w-2xl text-fc-cream" style={{ fontSize: "clamp(2.2rem, 4.4vw, 3.4rem)" }}>
            Real savings on the
            <br />
            things you actually buy.
          </h1>
          <p className="mt-4 max-w-md text-[13px] leading-relaxed text-fc-cream/60">
            No inflated list prices. These are staples, marked down by the
            warehouse each morning while stock lasts.
          </p>
        </div>
      </header>

      {/* Headline savings — the three deepest cuts, laid out as a ledger */}
      {deepest.length > 0 && (
        <section className="border-b border-fc-cream-200 bg-fc-cream">
          <div className="container">
            <div className="grid divide-y divide-fc-cream-200 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              {deepest.map((p) => (
                <div key={p.id} className="group relative py-5 sm:px-6 sm:first:pl-0 sm:last:pr-0">
                  <Link to={`/products/${p.slug}`} className="absolute inset-0 z-10" aria-label={`View ${p.name}`} />
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-fc-market">
                      {discountPercent(p.price, p.compareAtPrice)}% off
                    </span>
                    <span className="shrink-0 text-[10px] text-fc-smoke">{p.unit}</span>
                  </div>
                  <p className="mt-2 line-clamp-1 text-[14px] font-semibold text-fc-earth transition-colors group-hover:text-fc-market">
                    {p.name}
                  </p>
                  <div className="mt-1.5 flex items-end justify-between gap-3">
                    <p className="tnum text-[13px] text-fc-smoke">
                      <span className="text-[16px] font-bold text-fc-earth">{formatNaira(p.price)}</span>{" "}
                      {p.compareAtPrice ? <span className="line-through">{formatNaira(p.compareAtPrice)}</span> : null}
                    </p>
                    <QuickAddButton product={p} className="z-20 shrink-0" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <div className="container py-10 sm:py-12">
        <nav className="mb-6 flex items-center gap-1.5 text-[11px] text-navy-500" aria-label="Breadcrumb">
          <Link to="/" className="hover:text-fc-earth">Home</Link>
          <span className="text-navy-300">/</span>
          <span className="font-semibold text-fc-earth">Deals</span>
        </nav>

        <div className="mb-6 flex items-baseline justify-between">
          <h2 className="text-[17px] font-bold tracking-tight text-fc-earth">
            {loading ? "Loading this morning's offers…" : `${dealProducts.length} products on offer`}
          </h2>
          <Link
            to="/shop?availability=on-sale&sort=discount"
            className="text-[11px] font-bold uppercase tracking-[0.08em] text-fc-earth underline decoration-navy-300 underline-offset-4 hover:decoration-fc-earth"
          >
            Sort by saving
          </Link>
        </div>

        {loading ? (
          <ProductGridSkeleton count={10} />
        ) : dealProducts.length === 0 ? (
          <div className="border border-dashed border-navy-200 px-6 py-16 text-center">
            <p className="text-[15px] font-semibold text-fc-earth">No offers running right now.</p>
            <p className="mx-auto mt-1.5 max-w-sm text-[13px] text-fc-smoke">
              The warehouse re-prices the deals list every morning. The full supermarket is still open.
            </p>
            <Link to="/shop" className="mt-5 inline-flex border border-fc-earth px-5 py-2.5 text-[11px] font-bold uppercase tracking-[0.08em] text-fc-earth hover:bg-fc-earth hover:text-fc-cream">
              Shop all products
            </Link>
          </div>
        ) : (
          <ProductGrid products={dealProducts} />
        )}
      </div>
    </div>
  )
}
