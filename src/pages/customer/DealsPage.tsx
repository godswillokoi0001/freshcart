import * as React from "react"
import { Link } from "react-router-dom"
import { BadgePercent } from "lucide-react"
import { ProductGrid } from "@components/customer/ProductCard"
import { EmptyState } from "@components/ui/EmptyState"
import { useApi } from "@services/api"
import { products as catalogProducts } from "@data/products"
import { discountPercent, formatNaira } from "@lib/format"
import { ProductImage } from "@components/shared/ProductImage"

const catalogDeals = catalogProducts.filter((p) => p.compareAtPrice && p.categoryName !== "Beverages")

export function DealsPage() {
  const { productApi } = useApi()
  const [dealProducts, setDealProducts] = React.useState<any[]>([])

  React.useEffect(() => {
    const fetchDeals = async () => {
      try {
        const res = await productApi.list({ deal: true, limit: 100 })
        setDealProducts(res.products || [])
      } catch (err) {
        console.warn("Failed to fetch deals, using local catalogue:", err)
        setDealProducts(catalogDeals)
      }
    }
    fetchDeals()
  }, [productApi])

  const deepest = [...dealProducts]
    .sort((a, b) => (discountPercent(b.price, b.compareAtPrice) ?? 0) - (discountPercent(a.price, a.compareAtPrice) ?? 0))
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

      {deepest.length > 0 && (
        <section className="border-b border-fc-cream-200 bg-fc-cream">
          <div className="container">
            <div className="grid divide-y divide-fc-cream-200 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              {deepest.map((p) => (
                <Link key={p.id} to={`/products/${p.slug}`} className="group flex items-center gap-3 py-5 sm:gap-4 sm:px-6 sm:first:pl-0 sm:last:pr-0">
                  <div className="h-14 w-14 shrink-0 overflow-hidden bg-white">
                    <ProductImage productName={p.name} categoryName={p.categoryName} imageUrl={p.imageUrl} className="h-full w-full" size="sm" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-fc-market">
                        {discountPercent(p.price, p.compareAtPrice)}% off
                      </span>
                      <span className="shrink-0 text-[10px] text-fc-smoke">{p.unit}</span>
                    </div>
                    <p className="mt-1 line-clamp-1 text-[14px] font-semibold text-fc-earth transition-colors group-hover:text-fc-market">
                      {p.name}
                    </p>
                    <p className="tnum mt-1 text-[13px] text-fc-smoke">
                      <span className="text-[16px] font-bold text-fc-earth">{formatNaira(p.price)}</span>{" "}
                      {p.compareAtPrice && <span className="line-through">{formatNaira(p.compareAtPrice)}</span>}
                    </p>
                  </div>
                </Link>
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
            {dealProducts.length} product{dealProducts.length !== 1 ? "s" : ""} on offer
          </h2>
          <Link
            to="/shop?availability=on-sale&sort=discount"
            className="text-[11px] font-bold uppercase tracking-[0.08em] text-fc-earth underline decoration-navy-300 underline-offset-4 hover:decoration-fc-earth"
          >
            Sort by saving
          </Link>
        </div>

        {dealProducts.length === 0 ? (
          <EmptyState
            icon={BadgePercent}
            title="No markdowns right now."
            description="The warehouse revises prices each morning. Check back soon, or browse the full supermarket."
            action={{ label: "Shop all products", href: "/shop" }}
          />
        ) : (
          <ProductGrid products={dealProducts} />
        )}
      </div>
    </div>
  )
}
