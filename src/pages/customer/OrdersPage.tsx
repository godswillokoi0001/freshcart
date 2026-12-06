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
import { PageHeader } from "@components/shared/PageHeader"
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
  const { success, error: toastError } = useToast()
  const { productApi } = useApi()
  const navigate = useNavigate()
  const [reordering, setReordering] = React.useState<string | null>(null)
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

  const handleReorder = async (e: React.MouseEvent, orderId: string, orderItems: any[]) => {
    e.preventDefault()
    e.stopPropagation()
    setReordering(orderId)
    try {
      let count = 0
      let skipped = 0
      for (const it of orderItems) {
        try {
          const prod = await productApi.get(it.productId)
          if (prod) {
            addItem(prod, it.quantity)
            count++
          }
        } catch {
          skipped++
        }
      }
      if (count === 0) {
        toastError("Nothing to reorder", "None of these products are available in the catalogue any more.")
        return
      }
      success(
        "Added to cart",
        skipped
          ? `${count} item${count === 1 ? "" : "s"} added. ${skipped} no longer available.`
          : `${count} item${count === 1 ? "" : "s"} from this order are in your basket.`
      )
      navigate("/cart")
    } finally {
      setReordering(null)
    }
  }

  return (
    <div>
      <PageHeader
        title="Your orders"
        description="Track live dispatches and revisit past receipts."
        breadcrumb={[{ label: "Home", to: "/" }, { label: "Orders" }]}
        actions={
          <Button variant="outline" asChild>
            <Link to="/shop"><ShoppingBag className="h-4 w-4" /> Continue shopping</Link>
          </Button>
        }
      />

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
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={reordering === order.id}
                        onClick={(e) => handleReorder(e, order.id, order.items)}
                      >
                        {reordering === order.id ? "Adding…" : "Reorder"}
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
