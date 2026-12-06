import * as React from "react"
import { Link, useNavigate } from "react-router-dom"
import { ShoppingBag, ArrowRight, Trash2, ShieldCheck } from "lucide-react"
import { Button } from "@components/ui/Button"
import { EmptyState } from "@components/ui/EmptyState"
import { CartItemRow } from "@components/customer/CartItemRow"
import { CheckoutSummary } from "@components/customer/CheckoutSummary"
import { ProductCard } from "@components/customer/ProductCard"
import { useCart, FREE_DELIVERY_THRESHOLD } from "@context/CartContext"
import { useApi } from "@services/api"
import { ProductGridSkeleton } from "@components/customer/ProductCard"
import { PageHeader } from "@components/shared/PageHeader"
import type { Product } from "@app-types/index"

export function CartPage() {
  const { lines, subtotal, deliveryFee, discount, total, couponCode, applyCoupon, removeCoupon, clearCart } = useCart()
  const { productApi } = useApi()
  const navigate = useNavigate()
  const [popular, setPopular] = React.useState<Product[]>([])
  const [popularLoading, setPopularLoading] = React.useState(true)

  React.useEffect(() => {
    let cancelled = false
    productApi
      .list({ featured: true, limit: 5 })
      .then((res) => {
        if (!cancelled) setPopular((res.products || []) as Product[])
      })
      .catch((err) => console.warn("Popular products fetch failed:", err))
      .finally(() => {
        if (!cancelled) setPopularLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [productApi])

  if (lines.length === 0) {
    return (
      <div>
        <PageHeader
          title="Your cart"
          description="Nothing in the basket yet. The aisles are one click away."
          breadcrumb={[{ label: "Home", to: "/" }, { label: "Cart" }]}
        />
        <div className="container py-4">
        <EmptyState
          icon={ShoppingBag}
          title="Your cart is empty."
          description="Browse the aisles and add what you need — it will wait for you here."
          action={{ label: "Start shopping", href: "/shop" }}
          secondaryAction={{ label: "See today's deals", href: "/deals" }}
        />
        {popular.length > 0 && (
          <section className="mt-6 border-t border-fc-cream-200 pt-8">
            <h2 className="mb-4 text-[13px] font-bold uppercase tracking-[0.12em] text-fc-smoke">Popular this week</h2>
            {popularLoading ? (
              <ProductGridSkeleton count={5} className="sm:grid-cols-3 lg:grid-cols-5" />
            ) : (
              <div className="grid grid-cols-2 gap-px border border-fc-cream-200 bg-fc-cream-200 sm:grid-cols-3 lg:grid-cols-5">
                {popular.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
            )}
          </section>
        )}
        </div>
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title="Your cart"
        description={`${lines.length} item${lines.length !== 1 ? "s" : ""} · ${lines.reduce((s, l) => s + l.quantity, 0)} unit${lines.reduce((s, l) => s + l.quantity, 0) !== 1 ? "s" : ""} · delivery calculated at checkout`}
        breadcrumb={[{ label: "Home", to: "/" }, { label: "Cart" }]}
        actions={
          <button
            type="button"
            onClick={clearCart}
            className="inline-flex items-center gap-1.5 border border-navy-300 px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.06em] text-navy-600 transition-colors hover:border-danger-500 hover:text-danger-600"
          >
            <Trash2 className="h-3.5 w-3.5" /> Empty cart
          </button>
        }
      />

      <div className="container grid gap-10 py-8 sm:py-10 lg:grid-cols-[1fr_360px]">
        <div>
          <div>
            {lines.map((l) => (
              <CartItemRow key={l.productId} productId={l.productId} />
            ))}
          </div>
          <Link
            to="/shop"
            className="mt-5 inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-fc-earth underline decoration-navy-300 underline-offset-4 hover:decoration-fc-earth"
          >
            Continue shopping
          </Link>
        </div>

        <div className="lg:sticky lg:top-28 lg:self-start">
          <CheckoutSummary
            subtotal={subtotal}
            deliveryFee={deliveryFee}
            discount={discount}
            total={total}
            freeDeliveryThreshold={FREE_DELIVERY_THRESHOLD}
            itemCount={lines.reduce((s, l) => s + l.quantity, 0)}
          >
            {couponCode ? (
              <div className="flex items-center justify-between bg-fc-leaf-50 px-3 py-2.5">
                <span className="text-[12px] font-semibold text-fc-leaf-700">Coupon {couponCode} applied</span>
                <button type="button" onClick={removeCoupon} className="text-[11px] font-semibold text-danger-600 hover:underline">
                  Remove
                </button>
              </div>
            ) : (
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault()
                  const input = e.currentTarget.elements.namedItem("coupon") as HTMLInputElement
                  if (input.value) applyCoupon(input.value)
                }}
              >
                <input
                  name="coupon"
                  placeholder="Coupon code"
                  aria-label="Coupon code"
                  className="h-10 min-w-0 flex-1 border border-navy-300 bg-white px-3 text-[13px] uppercase text-fc-earth outline-none transition-colors placeholder:normal-case placeholder:text-navy-400 focus:border-fc-earth"
                />
                <button
                  type="submit"
                  className="h-10 shrink-0 border border-fc-earth px-3.5 text-[11px] font-bold uppercase tracking-[0.06em] text-fc-earth transition-colors hover:bg-fc-earth hover:text-fc-cream"
                >
                  Apply
                </button>
              </form>
            )}

            <Button
              size="lg"
              className="mt-3 w-full rounded-none uppercase tracking-[0.06em]"
              onClick={() => navigate("/checkout")}
            >
              Checkout <ArrowRight className="h-4 w-4" />
            </Button>
            <p className="mt-3 flex items-center justify-center gap-1.5 text-[10px] text-navy-400">
              <ShieldCheck className="h-3 w-3" /> Secure checkout · Paystack encrypted
            </p>
          </CheckoutSummary>
        </div>
      </div>
    </div>
  )
}
