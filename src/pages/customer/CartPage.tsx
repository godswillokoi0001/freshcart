import { Link, useNavigate } from "react-router-dom"
import { ShoppingBag, ArrowRight, Trash2, ShieldCheck } from "lucide-react"
import { Button } from "@components/ui/Button"
import { EmptyState } from "@components/ui/EmptyState"
import { CartItemRow } from "@components/customer/CartItemRow"
import { CheckoutSummary } from "@components/customer/CheckoutSummary"
import { ProductGrid } from "@components/customer/ProductCard"
import { useCart, FREE_DELIVERY_THRESHOLD } from "@context/CartContext"
import { useApi } from "@services/api"
import * as React from "react"

export function CartPage() {
  const { lines, subtotal, deliveryFee, discount, total, couponCode, applyCoupon, removeCoupon, clearCart } = useCart()
  const navigate = useNavigate()
  const { productApi } = useApi()
  const [suggestions, setSuggestions] = React.useState<any[]>([])

  React.useEffect(() => {
    productApi
      .list({ featured: true, limit: 5 })
      .then((res) => setSuggestions((res.products || []).filter((p: any) => p.categoryName !== "Beverages").slice(0, 4)))
      .catch((err) => console.warn("Cart suggestions failed:", err))
  }, [productApi])

  if (lines.length === 0) {
    return (
      <div className="container py-10">
        <h1 className="display text-fc-earth" style={{ fontSize: "clamp(1.9rem, 3.4vw, 2.6rem)" }}>Your cart</h1>
        <EmptyState
          icon={ShoppingBag}
          title="Your cart is empty."
          description="Browse the aisles and add what you need — it will wait for you here."
          action={{ label: "Start shopping", href: "/shop" }}
          secondaryAction={{ label: "See today's deals", href: "/deals" }}
        />
        <section className="mt-10 border-t border-fc-cream-200 pt-8">
          <h2 className="mb-4 text-[13px] font-bold uppercase tracking-[0.12em] text-fc-smoke">Popular this week</h2>
          <ProductGrid products={suggestions} />
        </section>
      </div>
    )
  }

  return (
    <div className="container py-8 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-fc-cream-200 pb-5">
        <div>
          <nav className="mb-3 flex items-center gap-1.5 text-[11px] text-navy-500" aria-label="Breadcrumb">
            <Link to="/" className="hover:text-fc-earth">Home</Link>
            <span className="text-navy-300">/</span>
            <span className="font-semibold text-fc-earth">Cart</span>
          </nav>
          <h1 className="display text-fc-earth" style={{ fontSize: "clamp(1.9rem, 3.4vw, 2.6rem)" }}>
            Your cart
          </h1>
          <p className="mt-1.5 text-[13px] text-fc-smoke">
            {lines.length} item{lines.length !== 1 ? "s" : ""} ·{" "}
            {lines.reduce((s, l) => s + l.quantity, 0)} unit
            {lines.reduce((s, l) => s + l.quantity, 0) !== 1 ? "s" : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={clearCart}
          className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-navy-500 transition-colors hover:text-danger-600"
        >
          <Trash2 className="h-3.5 w-3.5" /> Clear cart
        </button>
      </div>

      <div className="mt-6 grid gap-10 lg:grid-cols-[1fr_360px]">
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
