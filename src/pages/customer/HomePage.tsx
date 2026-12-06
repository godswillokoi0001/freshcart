import * as React from "react"
import { Link } from "react-router-dom"
import { ArrowRight, ArrowUpRight, ShoppingBag } from "lucide-react"
import { ProductGrid } from "@components/customer/ProductCard"
import { QuickAddButton } from "@components/customer/QuickAddButton"
import { CategoryCard } from "@components/customer/CategoryCard"
import { ProductImage } from "@components/shared/ProductImage"
import { categories } from "@data/categories"
import { dealProducts, featuredProducts, products } from "@data/products"
import { formatNaira } from "@lib/format"

/* ────────────────────────────────────────────────────────────────────────────
 * HOMEPAGE
 *
 * Five bands, each with its own geometry:
 *   1. Hero          — ink, split, one photograph, one action
 *   2. Promise strip — paper, hairline rules, plain claims
 *   3. Aisles        — paper, photographic tiles, small counts
 *   4. Ledger        — cream, numbered price list + one photographic spotlight
 *   5. Featured      — paper, standard product grid
 *
 * Nothing repeats. Motion is limited to the initial hero reveal.
 * ──────────────────────────────────────────────────────────────────────────── */

function Hero() {
  return (
    <section className="bg-fc-earth">
      <div className="container">
        <div className="grid items-center gap-10 py-12 lg:grid-cols-12 lg:gap-8 lg:py-16">
          <div className="lg:col-span-6 xl:col-span-5">
            <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-fc-amber">
              <span className="h-1 w-1 bg-fc-amber" /> Lagos · same-day delivery
            </p>

            <h1
              className="display mt-5 text-fc-cream"
              style={{ fontSize: "clamp(2.4rem, 5.2vw, 3.8rem)" }}
            >
              The whole market,
              <br />
              <span className="text-fc-amber">one basket.</span>
            </h1>

            <p className="mt-5 max-w-md text-[14px] leading-relaxed text-fc-cream/60">
              Rice by the bag, tomatoes by the kilo, chicken cleaned and cut.
              Sorted at our Lagos warehouse, packed with care, and at your door
              the same day.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
              <Link
                to="/shop"
                className="group inline-flex items-center gap-2.5 bg-fc-cream px-6 py-3.5 text-[13px] font-bold text-fc-earth transition-colors hover:bg-fc-amber"
              >
                <ShoppingBag className="h-4 w-4" strokeWidth={2} />
                Shop the supermarket
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <Link
                to="/deals"
                className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-fc-cream/70 underline decoration-fc-cream/25 underline-offset-[6px] transition-colors hover:text-fc-amber hover:decoration-fc-amber"
              >
                Today&rsquo;s markdowns
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <dl className="mt-10 grid max-w-md grid-cols-3 gap-6 border-t border-white/10 pt-7">
              {[
                { term: "Same day", label: "Dispatch across Lagos" },
                { term: "7 days", label: "Delivery windows" },
                { term: "At the door", label: "Refund on freshness" },
              ].map((item) => (
                <div key={item.term}>
                  <dt className="text-[15px] font-bold leading-none text-fc-cream">{item.term}</dt>
                  <dd className="mt-1.5 text-[11px] leading-snug text-fc-cream/45">{item.label}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="lg:col-span-6 lg:col-start-7 xl:col-span-7">
            <div className="relative">
              <div className="relative aspect-[4/3] w-full overflow-hidden lg:aspect-[5/4]">
                <img
                  src="https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=1400&q=80"
                  alt="Produce aisle at the FreshCart market"
                  className="h-full w-full object-cover"
                  fetchPriority="high"
                />
              </div>

              {/* One floating evidence label — a price ticket, not a glass card */}
              <div className="absolute -bottom-4 left-4 hidden w-56 border border-fc-cream-200 bg-fc-chalk p-4 sm:block lg:-left-6">
                <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-fc-smoke">
                  This week at the warehouse
                </p>
                <p className="mt-2 text-[13px] font-bold leading-snug text-fc-earth">
                  Tomatoes, 1kg
                </p>
                <p className="tnum mt-1 text-[18px] font-bold leading-none text-fc-earth">
                  {formatNaira(3500)}
                </p>
                <p className="mt-1.5 text-[10px] text-fc-leaf">Sorted this morning</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function PromiseStrip() {
  const claims = [
    { title: "Packed the same day", copy: "Order before 2 PM, Monday to Saturday." },
    { title: "Graded, not guessed", copy: "Produce is checked before it is bagged." },
    { title: "Pay how you like", copy: "Card, bank transfer or cash on delivery." },
  ]
  return (
    <section className="border-b border-fc-cream-200 bg-fc-chalk">
      <div className="container">
        <div className="grid divide-y divide-fc-cream-200 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {claims.map((c, i) => (
            <div key={c.title} className="flex items-baseline gap-3 py-4 sm:px-6 sm:first:pl-0 sm:last:pr-0">
              <span className="tnum text-[10px] font-bold text-navy-300">{String(i + 1).padStart(2, "0")}</span>
              <div>
                <p className="text-[12px] font-bold text-fc-earth">{c.title}</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-fc-smoke">{c.copy}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function AisleGrid() {
  return (
    <section className="bg-fc-chalk">
      <div className="container py-12 sm:py-14">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Aisles</p>
            <h2 className="display mt-2 text-fc-earth" style={{ fontSize: "clamp(1.6rem, 3vw, 2.2rem)" }}>
              Walk the shop
            </h2>
          </div>
          <Link
            to="/categories"
            className="group hidden shrink-0 items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-fc-earth sm:inline-flex"
          >
            All {categories.length} aisles
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-px bg-fc-cream-200 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {categories.slice(0, 12).map((c) => (
            <CategoryCard key={c.id} category={c} />
          ))}
        </div>
      </div>
    </section>
  )
}

function DealLedger() {
  const deals = dealProducts.slice(0, 6)
  const spotlight = deals[0]
  const rest = deals.slice(1, 6)

  if (!spotlight) return null

  return (
    <section className="border-y border-fc-cream-200 bg-fc-cream">
      <div className="container py-12 sm:py-14">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Marked down this morning</p>
            <h2 className="display mt-2 text-fc-earth" style={{ fontSize: "clamp(1.6rem, 3vw, 2.2rem)" }}>
              Today&rsquo;s price list
            </h2>
          </div>
          <Link
            to="/deals"
            className="group inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-fc-earth"
          >
            All offers
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>

        <div className="mt-7 grid gap-px bg-fc-cream-200 lg:grid-cols-12">
          {/* Spotlight — editorial, image-forward */}
          <div className="group relative flex flex-col justify-end overflow-hidden bg-fc-earth lg:col-span-4">
            <Link
              to={`/products/${spotlight.slug}`}
              className="absolute inset-0 z-10"
              aria-label={`View ${spotlight.name}`}
            />
            <ProductImage
              productName={spotlight.name}
              categoryName={spotlight.categoryName}
              imageUrl={spotlight.imageUrl}
              className="absolute inset-0 h-full w-full opacity-80 transition-transform duration-700 group-hover:scale-[1.03]"
              size="xl"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-fc-earth via-fc-earth/30 to-transparent" />
            <div className="relative p-5">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-fc-amber">
                Biggest cut today
              </p>
              <p className="mt-2 text-[17px] font-bold leading-snug text-fc-cream">{spotlight.name}</p>
              <p className="mt-1 text-[11px] text-fc-cream/60">{spotlight.unit} · {spotlight.brand}</p>
              <div className="mt-3 flex items-baseline gap-2.5">
                <span className="tnum text-[20px] font-bold text-fc-cream">{formatNaira(spotlight.price)}</span>
                {spotlight.compareAtPrice && (
                  <span className="tnum text-[12px] text-fc-cream/45 line-through">
                    {formatNaira(spotlight.compareAtPrice)}
                  </span>
                )}
              </div>
            </div>
            <QuickAddButton product={spotlight} tone="dark" className="absolute right-4 top-4 z-20" />
          </div>

          {/* Ledger rows — a price list, not another card grid */}
          <div className="bg-white lg:col-span-8">
            <ul className="divide-y divide-fc-cream-200">
              {rest.map((p) => {
                const saving = p.compareAtPrice ? p.compareAtPrice - p.price : 0
                return (
                  <li key={p.id} className="group relative">
                    <Link
                      to={`/products/${p.slug}`}
                      className="absolute inset-0 z-10"
                      aria-label={`View ${p.name}`}
                    />
                    <div className="flex items-center gap-4 px-4 py-4 transition-colors group-hover:bg-fc-chalk sm:px-5">
                      <ProductImage
                        productName={p.name}
                        categoryName={p.categoryName}
                        imageUrl={p.imageUrl}
                        className="h-14 w-14 shrink-0 bg-fc-cream"
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-fc-leaf">{p.brand}</p>
                        <p className="truncate text-[13px] font-semibold text-fc-earth transition-colors group-hover:text-fc-market">
                          {p.name}
                        </p>
                        <p className="text-[11px] text-fc-smoke">{p.unit}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="tnum text-[14px] font-bold text-fc-earth">{formatNaira(p.price)}</p>
                        {saving > 0 && (
                          <p className="tnum text-[10px] font-semibold text-fc-market">
                            save {formatNaira(saving)}
                          </p>
                        )}
                      </div>
                      <QuickAddButton product={p} className="z-20 shrink-0" />
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}

function ShelfSpotlight() {
  const shelf = products
    .filter((p) => p.categoryName === "FreshCart Farms" || p.categoryName === "Vegetables" || p.categoryName === "Fruits")
    .slice(0, 3)
  if (shelf.length === 0) return null

  return (
    <section className="bg-fc-chalk">
      <div className="container py-12 sm:py-14">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5">
            <p className="eyebrow">From the farm side</p>
            <h2 className="display mt-2 text-fc-earth" style={{ fontSize: "clamp(1.6rem, 3vw, 2.2rem)" }}>
              Picked, weighed,
              <br />
              and on the shelf.
            </h2>
            <p className="mt-4 max-w-md text-[13px] leading-relaxed text-fc-smoke">
              Fruit and vegetables come in from our farm partners each morning.
              What doesn&rsquo;t meet the grade never reaches your basket — and if
              something slips through, we replace or refund it at the door.
            </p>
            <Link
              to="/categories/vegetables"
              className="mt-6 inline-flex items-center gap-1.5 border border-fc-earth px-5 py-2.5 text-[11px] font-bold uppercase tracking-[0.08em] text-fc-earth transition-colors hover:bg-fc-earth hover:text-fc-cream"
            >
              Shop the farm side
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-3 gap-px bg-fc-cream-200 lg:col-span-7">
            {shelf.map((p) => (
              <div key={p.id} className="group relative bg-white">
                <Link to={`/products/${p.slug}`} className="absolute inset-0 z-10" aria-label={`View ${p.name}`} />
                <div className="aspect-square overflow-hidden bg-fc-cream">
                  <ProductImage
                    productName={p.name}
                    categoryName={p.categoryName}
                    imageUrl={p.imageUrl}
                    className="h-full w-full transition-transform duration-500 group-hover:scale-[1.04]"
                    size="md"
                  />
                </div>
                <div className="flex items-end justify-between gap-2 p-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-[12px] font-semibold text-fc-earth">{p.name}</p>
                    <p className="tnum mt-0.5 text-[11px] text-fc-smoke">{formatNaira(p.price)}</p>
                  </div>
                  <QuickAddButton product={p} className="z-20 shrink-0" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

function PromoBand() {
  return (
    <section className="bg-fc-leaf">
      <div className="container">
        <div className="flex flex-col gap-8 py-12 sm:flex-row sm:items-center sm:justify-between sm:py-14">
          <div className="max-w-lg">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-fc-cream/60">
              First order
            </p>
            <h2 className="display mt-3 text-fc-cream" style={{ fontSize: "clamp(1.9rem, 3.4vw, 2.6rem)" }}>
              ₦500 off the first grocery run.
            </h2>
            <p className="mt-3 text-[13px] leading-relaxed text-fc-cream/70">
              On orders above ₦5,000. Free delivery over ₦50,000, every day of the week.
            </p>
            <Link
              to="/shop"
              className="mt-6 inline-flex items-center gap-2 bg-fc-cream px-5 py-3 text-[12px] font-bold text-fc-leaf transition-colors hover:bg-fc-amber hover:text-fc-earth"
            >
              Start shopping <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="shrink-0 border border-dashed border-fc-cream/40 px-8 py-5 text-center">
            <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-fc-cream/60">Promo code</p>
            <p className="mt-1.5 font-display text-[28px] font-bold italic leading-none text-fc-cream">
              FRESH500
            </p>
            <p className="mt-2 text-[10px] text-fc-cream/60">New customers · min. ₦5,000</p>
          </div>
        </div>
      </div>
    </section>
  )
}

function FeaturedShelf() {
  return (
    <section className="bg-fc-chalk">
      <div className="container py-12 sm:py-14">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow">On the shelf</p>
            <h2 className="display mt-2 text-fc-earth" style={{ fontSize: "clamp(1.6rem, 3vw, 2.2rem)" }}>
              What Lagos is buying
            </h2>
          </div>
          <Link
            to="/shop"
            className="group hidden shrink-0 items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-fc-earth sm:inline-flex"
          >
            Full supermarket
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
        <ProductGrid products={featuredProducts.slice(0, 10)} />
      </div>
    </section>
  )
}

export function HomePage() {
  return (
    <>
      <Hero />
      <PromiseStrip />
      <AisleGrid />
      <DealLedger />
      <ShelfSpotlight />
      <PromoBand />
      <FeaturedShelf />
    </>
  )
}
