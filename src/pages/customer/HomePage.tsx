import * as React from "react"
import { Link, useNavigate } from "react-router-dom"
import { ShoppingBag, Truck, ShieldCheck, Clock, ArrowRight, Search, Leaf } from "lucide-react"
import { ProductGrid } from "@components/customer/ProductCard"
import { categories } from "@data/categories"
import { dealProducts, featuredProducts } from "@data/products"
import { discountPercent, formatNaira } from "@lib/format"
import { ProductImage } from "@components/shared/ProductImage"

const WITHOUT_DRINKS = (p: { categoryName: string }) => p.categoryName !== "Beverages"

const deals = dealProducts.filter(WITHOUT_DRINKS).slice(0, 4)
const freshPicks = featuredProducts.filter(WITHOUT_DRINKS).slice(0, 8)

const aisleIds = ["vegetables", "fruits", "rice", "meat", "milk", "bread", "eggs", "cooking-oil"]

/* ── Hero ─────────────────────────────────────────────────────────
   Big produce photography, short headline, three concrete promises.
   One primary action. No floating glass panels.
*/
function Hero() {
  const navigate = useNavigate()
  const [q, setQ] = React.useState("")

  return (
    <section className="bg-fc-chalk">
      <div className="container py-6 lg:py-10">
        <div className="grid overflow-hidden border border-fc-cream-200 bg-fc-earth lg:grid-cols-[1.05fr_1fr]">
          {/* Copy side */}
          <div className="relative z-10 flex flex-col justify-center px-6 py-10 sm:px-10 lg:px-14 lg:py-14">
            <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-fc-amber">
              <Leaf className="h-3.5 w-3.5" /> FreshCart · Owerri
            </p>
            <h1
              className="mt-4 font-display font-bold italic leading-[1.02] text-fc-cream"
              style={{ fontSize: "clamp(2.2rem, 4vw, 3.4rem)" }}
            >
              Your supermarket,
              <br />
              at your door today.
            </h1>
            <p className="mt-4 max-w-md text-[14px] leading-relaxed text-fc-cream/65">
              Rice, beans, tomatoes, fresh chicken, bread, milk and home
              essentials. Sorted at our Owerri store, delivered the same day.
            </p>

            {/* Search straight into the shop */}
            <form
              className="mt-6 flex max-w-md bg-white p-1"
              onSubmit={(e) => {
                e.preventDefault()
                navigate(q.trim() ? `/shop?q=${encodeURIComponent(q.trim())}` : "/shop")
              }}
            >
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-400" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search rice, tomatoes…"
                  aria-label="Search groceries"
                  className="h-11 w-full bg-transparent pl-9 pr-2 text-[13px] text-fc-earth outline-none placeholder:text-navy-400"
                />
              </div>
              <button
                type="submit"
                className="h-11 shrink-0 bg-fc-amber px-5 text-[11px] font-bold uppercase tracking-[0.08em] text-fc-earth transition-colors hover:bg-fc-cream"
              >
                Search
              </button>
            </form>

            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] font-semibold text-fc-cream/60">
              <Link to="/shop" className="inline-flex items-center gap-1.5 text-fc-cream hover:text-fc-amber">
                Shop all groceries <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <span className="hidden h-3 w-px bg-fc-cream/15 sm:block" />
              <Link to="/deals" className="hover:text-fc-amber">Today's deals</Link>
            </div>
          </div>

          {/* Photography side — leads on mobile so the shop is visible at once */}
          <div className="relative order-first min-h-[240px] sm:min-h-[300px] lg:order-none lg:min-h-[480px]">
            <img
              src="/hero-aisle.jpg"
              alt="Fresh produce, fruit and groceries at the FreshCart supermarket"
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-fc-earth/55 via-transparent to-transparent lg:bg-gradient-to-r" />

            {/* Real shelf labels, not decoration */}
            <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-3">
              <div className="bg-fc-cream/95 px-3.5 py-2.5 backdrop-blur-sm">
                <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-fc-smoke">Farm fresh</p>
                <p className="mt-0.5 text-[13px] font-bold text-fc-earth">Tomatoes · ₦3,500 /kg</p>
              </div>
              <div className="hidden bg-fc-amber px-3.5 py-2.5 sm:block">
                <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-fc-earth/60">Bakery</p>
                <p className="mt-0.5 text-[13px] font-bold text-fc-earth">Bread · ₦1,800</p>
              </div>
            </div>
          </div>
        </div>

        {/* Service strip */}
        <div className="grid gap-px border-x border-b border-fc-cream-200 bg-fc-cream-200 sm:grid-cols-3">
          {[
            { icon: Truck, title: "Same-day delivery", copy: "Across Owerri, Mon–Sat" },
            { icon: Clock, title: "Order before 2 PM", copy: "For dispatch today" },
            { icon: ShieldCheck, title: "Freshness guarantee", copy: "Replaced or refunded" },
          ].map((item) => (
            <div key={item.title} className="flex items-center gap-3 bg-fc-chalk px-5 py-3.5">
              <item.icon className="h-4 w-4 shrink-0 text-fc-leaf" strokeWidth={1.7} />
              <div>
                <p className="text-[12px] font-bold text-fc-earth">{item.title}</p>
                <p className="text-[10px] text-fc-smoke">{item.copy}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ── Aisles ───────────────────────────────────────────────────────
   Photo tiles with the aisle name laid over the image.
*/
function AisleRail() {
  const aisles = aisleIds
    .map((id) => categories.find((c) => c.id === id))
    .filter(Boolean) as typeof categories

  return (
    <section className="border-y border-fc-cream-200 bg-fc-cream">
      <div className="container py-10 lg:py-12">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Shop by aisle</p>
            <h2 className="mt-1.5 text-[24px] font-bold tracking-tight text-fc-earth sm:text-[30px]">
              Everything for the kitchen
            </h2>
          </div>
          <Link to="/categories" className="shrink-0 text-[11px] font-bold uppercase tracking-[0.08em] text-fc-earth underline decoration-navy-300 underline-offset-4 hover:decoration-fc-earth">
            All aisles
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-8">
          {aisles.map((c) => (
            <Link key={c.id} to={`/categories/${c.slug}`} className="group relative overflow-hidden bg-fc-earth">
              <img
                src={c.imageUrl}
                alt={c.name}
                loading="lazy"
                className="aspect-[4/5] w-full object-cover opacity-95 transition-transform duration-500 group-hover:scale-[1.06]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-fc-earth/85 via-fc-earth/10 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-3">
                <p className="text-[12px] font-bold leading-tight text-fc-cream">{c.name}</p>
                <p className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.1em] text-fc-cream/55">
                  {c.productCount} items
                </p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ── Fresh picks ────────────────────────────────────────────────── */
function FreshPicks() {
  return (
    <section className="bg-fc-chalk">
      <div className="container py-10 lg:py-14">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow">On the shelf</p>
            <h2 className="mt-1.5 text-[24px] font-bold tracking-tight text-fc-earth sm:text-[30px]">
              Fresh picks this week
            </h2>
            <p className="mt-1.5 text-[13px] text-fc-smoke">Everyday groceries, stocked and ready today.</p>
          </div>
          <Link to="/shop" className="hidden shrink-0 text-[11px] font-bold uppercase tracking-[0.08em] text-fc-earth underline decoration-navy-300 underline-offset-4 hover:decoration-fc-earth sm:block">
            Shop all
          </Link>
        </div>

        <ProductGrid products={freshPicks} />

        <Link to="/shop" className="mt-6 flex h-11 w-full items-center justify-center border border-fc-earth text-[11px] font-bold uppercase tracking-[0.1em] text-fc-earth sm:hidden">
          Shop all groceries
        </Link>
      </div>
    </section>
  )
}

/* ── Deals ──────────────────────────────────────────────────────── */
function DealStrip() {
  return (
    <section className="border-y border-fc-cream-200 bg-fc-cream">
      <div className="container py-10 lg:py-12">
        <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="eyebrow text-fc-market">Price cuts</p>
            <h2 className="mt-1.5 text-[24px] font-bold tracking-tight text-fc-earth sm:text-[30px]">
              Today's best prices
            </h2>
          </div>
          <Link to="/deals" className="shrink-0 text-[11px] font-bold uppercase tracking-[0.08em] text-fc-earth underline decoration-navy-300 underline-offset-4 hover:decoration-fc-earth">
            See all deals
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {deals.map((p) => {
            const discount = discountPercent(p.price, p.compareAtPrice)
            return (
              <Link key={p.id} to={`/products/${p.slug}`} className="group flex flex-col border border-fc-cream-200 bg-white transition-colors hover:border-fc-earth/25">
                <div className="relative aspect-[4/3] overflow-hidden bg-[#F6F1E7]">
                  <ProductImage
                    productName={p.name}
                    categoryName={p.categoryName}
                    imageUrl={p.imageUrl}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                    size="md"
                  />
                  {discount && (
                    <span className="absolute left-3 top-3 bg-fc-market px-2 py-1 text-[10px] font-bold text-white">
                      −{discount}%
                    </span>
                  )}
                </div>
                <div className="flex flex-1 flex-col p-3.5">
                  <span className="line-clamp-1 text-[10px] font-bold uppercase tracking-[0.1em] text-fc-leaf">{p.brand}</span>
                  <p className="mt-1 line-clamp-2 text-[13px] font-semibold text-fc-earth group-hover:text-fc-market">{p.name}</p>
                  <div className="mt-auto flex items-baseline gap-2 pt-3">
                    <span className="tnum text-[16px] font-bold text-fc-earth">{formatNaira(p.price)}</span>
                    {p.compareAtPrice && (
                      <span className="tnum text-[11px] text-fc-smoke line-through">{formatNaira(p.compareAtPrice)}</span>
                    )}
                  </div>
                </div>
              </Link>
            )
          })}
        </div>
      </div>
    </section>
  )
}

/* ── Promo ──────────────────────────────────────────────────────── */
function PromoBand() {
  return (
    <section className="bg-fc-leaf">
      <div className="container grid gap-8 py-12 lg:grid-cols-[1.3fr_1fr] lg:items-center lg:py-14">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-fc-cream/55">First shop offer</p>
          <h2 className="mt-3 font-display italic font-bold text-fc-cream" style={{ fontSize: "clamp(1.9rem, 3.2vw, 2.6rem)", lineHeight: 1.06 }}>
            ₦500 off your first grocery run.
          </h2>
          <p className="mt-3 max-w-md text-[13px] leading-relaxed text-fc-cream/70">
            Stock the kitchen with fresh Nigerian staples. Works on orders above ₦5,000.
          </p>
          <Link to="/shop" className="mt-6 inline-flex items-center gap-2 bg-fc-cream px-6 py-3 text-[12px] font-bold uppercase tracking-[0.08em] text-fc-leaf transition-colors hover:bg-fc-amber">
            Start shopping <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="justify-self-start lg:justify-self-end">
          <div className="fc-ticket inline-block">
            <div className="border-2 border-dashed border-fc-leaf-700 bg-fc-amber px-8 py-5 text-center">
              <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-fc-earth/60">Promo code</p>
              <p className="font-display text-3xl font-bold italic text-fc-earth">FRESH500</p>
              <p className="mt-1 text-[11px] text-fc-earth/70">New customers · Min. order ₦5,000</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export function HomePage() {
  return (
    <div>
      <Hero />
      <AisleRail />
      <FreshPicks />
      <DealStrip />
      <PromoBand />
    </div>
  )
}
