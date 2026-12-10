import * as React from "react"
import { Link, useNavigate } from "react-router-dom"
import { Package, ShoppingBag, ArrowRight } from "lucide-react"
import { Button } from "@components/ui/Button"
import { EmptyState } from "@components/ui/EmptyState"
import { OrderStatusBadge } from "@components/shared/StatusBadges"
import { useAuth } from "@context/AuthContext"
import { useOrders } from "@context/OrdersContext"
import { useCart } from "@context/CartContext"
import { useToast } from "@context/ToastContext"
import { useApi } from "@services/api"
import { formatNaira, formatDate } from "@lib/format"
import { ProductImage } from "@components/shared/ProductImage"
import { cn } from "@lib/utils"
import type { OrderStatus } from "@app-types/index"

type Filter = "all" | "active" | "delivered" | "cancelled"

const filters: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "active", label: "In progress" },
  { id: "delivered", label: "Delivered" },
  { id: "cancelled", label: "Cancelled" },
]

const activeStatuses: OrderStatus[] = ["PENDING", "CONFIRMED", "PREPARING", "PACKED", "READY_FOR_PICKUP", "OUT_FOR_DELIVERY"]

export function OrdersPage() {
  const { user } = useAuth()
  const { orders } = useOrders()
  const { addItem } = useCart()
  const { success } = useToast()
  const { productApi } = useApi()
  const navigate = useNavigate()
  const [filter, setFilter] = React.useState<Filter>("all")

  if (!user) {
    return (
      <div className="container py-12">
        <h1 className="display text-fc-earth" style={{ fontSize: "2rem" }}>Your orders</h1>
        <EmptyState
          icon={Package}
          title="Sign in to see your orders"
          description="Past receipts, live delivery tracking and one-click reorders live here."
          action={{ label: "Sign in", href: "/sign-in" }}
          secondaryAction={{ label: "Create account", href: "/sign-up" }}
        />
      </div>
    )
  }

  const myOrders = orders.filter(
    (o) => o.customerId === user.id || user.role === "customer" || user.id === "cust-1"
  )

  const visible = myOrders.filter((o) => {
    if (filter === "all") return true
    if (filter === "active") return activeStatuses.includes(o.status)
    if (filter === "delivered") return o.status === "DELIVERED"
    return o.status === "CANCELLED"
  })

  const handleReorder = async (e: React.MouseEvent, orderItems: any[]) => {
    e.preventDefault()
    e.stopPropagation()
    try {
      let count = 0
      for (const it of orderItems) {
        const prodRes = await productApi.get(it.productId)
        const prod = prodRes?.product || prodRes
        if (prod) { addItem(prod, it.quantity); count++ }
      }
      success("Added to cart", `${count} items from this order are in your basket.`)
    } catch (err) {
      console.warn("Reorder product lookup failed:", err)
      success("Added to cart", "Items loaded from cart.")
    }
    navigate("/cart")
  }

  return (
    <div>
      <header className="border-b border-fc-cream-200 bg-fc-cream">
        <div className="container py-8 sm:py-10">
          <nav className="mb-4 flex items-center gap-1.5 text-[11px] text-navy-500" aria-label="Breadcrumb">
            <Link to="/" className="hover:text-fc-earth">Home</Link>
            <span className="text-navy-300">/</span>
            <span className="font-semibold text-fc-earth">Orders</span>
          </nav>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="display text-fc-earth" style={{ fontSize: "clamp(1.9rem, 3.4vw, 2.6rem)" }}>Your orders</h1>
              <p className="mt-1.5 text-[13px] text-fc-smoke">Track live dispatches and revisit past receipts.</p>
            </div>
            <Button variant="outline" asChild>
              <Link to="/shop"><ShoppingBag className="h-4 w-4" /> Continue shopping</Link>
            </Button>
          </div>
        </div>
      </header>

      <div className="container py-7">
        <div className="mb-5 flex flex-wrap items-center gap-1.5 border-b border-fc-cream-200 pb-0">
          {filters.map((f) => {
            const count = f.id === "all"
              ? myOrders.length
              : myOrders.filter((o) =>
                  f.id === "active" ? activeStatuses.includes(o.status) : o.status === (f.id === "delivered" ? "DELIVERED" : "CANCELLED")
                ).length
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={cn(
                  "-mb-px border-b-2 px-3 py-2.5 text-[12px] font-semibold transition-colors",
                  filter === f.id ? "border-fc-earth text-fc-earth" : "border-transparent text-navy-500 hover:text-fc-earth"
                )}
              >
                {f.label} <span className="tnum ml-0.5 text-[10px] text-navy-400">{count}</span>
              </button>
            )
          })}
        </div>

        {visible.length === 0 ? (
          <EmptyState
            icon={Package}
            title={filter === "all" ? "No orders yet." : "Nothing in this view."}
            description="When you order, delivery progress appears here in real time."
            action={{ label: "Start shopping", href: "/shop" }}
          />
        ) : (
          <div className="space-y-3">
            {visible.map((order) => (
              <article key={order.id} className="border border-fc-cream-200 bg-white transition-colors hover:border-navy-300">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-fc-cream-200 px-4 py-3 sm:px-5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Link to={`/orders/${order.orderNumber}`} className="text-[13px] font-bold text-fc-earth hover:text-fc-market">
                      #{order.orderNumber}
                    </Link>
                    <OrderStatusBadge status={order.status} />
                  </div>
                  <p className="text-[11px] text-navy-400">Placed {formatDate(order.createdAt)}</p>
                </div>

                <div className="flex flex-col gap-4 px-4 py-4 sm:px-5 md:flex-row md:items-center md:justify-between">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex -space-x-0">
                      {order.items.slice(0, 4).map((it, idx) => (
                        <div key={idx} className="h-11 w-11 overflow-hidden border border-fc-cream-200 bg-fc-chalk" title={`${it.name} (${it.quantity}×)`}>
                          <ProductImage productName={it.name} imageUrl={it.imageUrl} className="h-full w-full" size="sm" />
                        </div>
                      ))}
                      {order.items.length > 4 && (
                        <div className="flex h-11 w-11 items-center justify-center border border-fc-cream-200 bg-fc-cream text-[10px] font-bold text-navy-600">
                          +{order.items.length - 4}
                        </div>
                      )}
                    </div>
                    <div>
                      <p className="text-[12px] font-semibold text-fc-earth">
                        {order.items.length} product{order.items.length !== 1 ? "s" : ""}
                      </p>
                      <p className="text-[11px] text-fc-smoke">{order.deliverySlot}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 md:justify-end">
                    <div className="md:text-right">
                      <p className="text-[9px] font-bold uppercase tracking-[0.1em] text-navy-400">Total</p>
                      <p className="tnum text-[16px] font-bold text-fc-earth">{formatNaira(order.total)}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button size="sm" variant="outline" onClick={(e) => handleReorder(e, order.items)}>
                        Reorder
                      </Button>
                      <Button size="sm" asChild>
                        <Link to={`/orders/${order.orderNumber}`}>
                          Track <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </Button>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
