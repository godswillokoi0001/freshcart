import * as React from "react"
import { Link, useParams, useNavigate } from "react-router-dom"
import {
  ChevronRight,
  MapPin,
  CreditCard,
  Truck,
  AlertCircle,
  RotateCcw,
  XCircle,
  FileText,
  Loader2,
} from "lucide-react"
import { Button } from "@components/ui/Button"
import { EmptyState } from "@components/ui/EmptyState"
import { OrderTimeline } from "@components/customer/OrderTimeline"
import { RealtimeOrderTracker } from "@components/customer/RealtimeOrderTracker"
import { CheckoutSummary } from "@components/customer/CheckoutSummary"
import { OrderStatusBadge, PaymentStatusBadge } from "@components/shared/StatusBadges"
import { ProductImage } from "@components/shared/ProductImage"
import { useCart } from "@context/CartContext"
import { useOrders } from "@context/OrdersContext"
import { useToast } from "@context/ToastContext"
import { productApi } from "@services/api"
import { formatNaira, formatDate } from "@lib/format"
import { cn } from "@lib/utils"
import type { Order, OrderStatus } from "@app-types/index"

export function OrderDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { addItem } = useCart()
  const { getOrder, fetchOrderById, cancelOrder, updateOrderStatus } = useOrders()
  const { success, error } = useToast()

  const cachedOrder = getOrder(id ?? "")
  const [order, setOrder] = React.useState<Order | null>(cachedOrder || null)
  const [isLoading, setIsLoading] = React.useState<boolean>(!cachedOrder)

  React.useEffect(() => {
    if (cachedOrder) {
      setOrder(cachedOrder)
      setIsLoading(false)
      return
    }

    let isMounted = true
    if (id) {
      setIsLoading(true)
      fetchOrderById(id)
        .then((found) => {
          if (isMounted) {
            if (found) setOrder(found)
          }
        })
        .finally(() => {
          if (isMounted) setIsLoading(false)
        })
    }

    return () => {
      isMounted = false
    }
  }, [id, cachedOrder, fetchOrderById])

  const handleLiveStatusChange = React.useCallback((newStatus: OrderStatus) => {
    setOrder((prev) => (prev ? { ...prev, status: newStatus } : null))
  }, [])

  if (isLoading) {
    return (
      <div className="container py-24 text-center">
        <Loader2 className="mx-auto h-8 w-8 animate-spin text-fc-leaf" />
        <p className="mt-3 text-sm font-medium text-navy-500">Connecting to order tracking system...</p>
      </div>
    )
  }

  if (!order) {
    return (
      <div className="container py-16">
        <EmptyState
          icon={AlertCircle}
          title="Order not found"
          description="We couldn't locate this order in your FreshCart account. It may have been placed under another ID or session."
          action={{ label: "View all orders", href: "/orders" }}
        />
      </div>
    )
  }

  const handleReorder = async () => {
    let count = 0
    for (const item of order.items) {
      try {
        const res = await productApi.get(item.productId)
        const product = res?.product || res
        if (product?.id) {
          addItem(product, item.quantity)
          count++
        }
      } catch {
        // Skip products that are no longer in the catalogue.
      }
    }
    if (count > 0) {
      success("Items added", `${count} item${count !== 1 ? "s" : ""} from ${order.orderNumber} are in your cart.`)
      navigate("/cart")
    } else {
      error("Nothing to reorder", "These products are no longer available.")
    }
  }

  const handleCancel = () => {
    if (confirm("Are you sure you want to cancel this order?")) {
      cancelOrder(order.id, "Customer requested cancellation before dispatch.")
    }
  }

  const riderInfo = order.riderName ? (
    <section className="flex items-center justify-between gap-4 border border-fc-cream-200 bg-white p-5">
      <div className="flex items-center gap-3.5">
        <div className="flex h-10 w-10 items-center justify-center bg-fc-leaf text-white">
          <Truck className="h-4 w-4" strokeWidth={1.6} />
        </div>
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-fc-smoke">Dispatch rider</p>
          <p className="mt-0.5 text-[13px] font-bold text-fc-earth">{order.riderName}</p>
          <p className="text-[11px] text-fc-smoke">FreshCart Express · motorcycle unit</p>
        </div>
      </div>
      <span className="shrink-0 border border-fc-leaf-100 bg-fc-leaf-50 px-2 py-1 text-[9px] font-bold uppercase tracking-[0.1em] text-fc-leaf-700">
        En route
      </span>
    </section>
  ) : null

  return (
    <div>
      <header className="border-b border-fc-cream-200 bg-fc-cream">
        <div className="container py-6 sm:py-8">
          <nav className="mb-4 flex flex-wrap items-center gap-1.5 text-[11px] text-navy-500" aria-label="Breadcrumb">
            <Link to="/" className="hover:text-fc-earth">Home</Link>
            <ChevronRight className="h-3 w-3 text-navy-300" />
            <Link to="/orders" className="hover:text-fc-earth">Orders</Link>
            <ChevronRight className="h-3 w-3 text-navy-300" />
            <span className="font-semibold text-fc-earth">{order.orderNumber}</span>
          </nav>
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-[22px] font-bold tracking-tight text-fc-earth sm:text-[26px]">{order.orderNumber}</h1>
                <OrderStatusBadge status={order.status} />
              </div>
              <p className="mt-1.5 text-[11px] text-fc-smoke">
                Placed {formatDate(order.createdAt)} · Delivery {order.deliverySlot}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {order.status !== "DELIVERED" && order.status !== "CANCELLED" && (
                <Button variant="outline" size="sm" onClick={handleCancel}>
                  <XCircle className="h-3.5 w-3.5 text-danger-500" /> Cancel order
                </Button>
              )}
              <Button size="sm" onClick={handleReorder}>
                <RotateCcw className="h-3.5 w-3.5" /> Re-order
              </Button>
            </div>
          </div>
        </div>
      </header>

      <div className="container grid gap-7 py-7 lg:grid-cols-[1fr_360px]">
        {/* Main tracking & items column */}
        <div className="space-y-6">
          {/* Real-time Order Tracking Status Component */}
          <RealtimeOrderTracker
            orderId={order.id}
            orderNumber={order.orderNumber}
            initialStatus={order.status}
            initialRiderName={order.riderName}
            deliverySlot={order.deliverySlot}
            deliveryAddress={order.address?.line1 ? `${order.address.line1}, ${order.address.city}` : undefined}
            createdAt={order.createdAt}
            onStatusChange={handleLiveStatusChange}
          />

          {/* Detailed Timeline Events */}
          <section className="border border-fc-cream-200 bg-white p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3 border-b border-fc-cream-200 pb-3.5">
              <div>
                <h2 className="text-[13px] font-bold text-fc-earth">Milestone log</h2>
                <p className="mt-0.5 text-[11px] text-fc-smoke">From our warehouse to your door</p>
              </div>
              <span className="shrink-0 text-[9px] font-bold uppercase tracking-[0.12em] text-fc-leaf-700">
                {order.status.replace(/_/g, " ").toLowerCase()}
              </span>
            </div>
            <OrderTimeline events={order.timeline} className="mt-5" />
          </section>

          {/* Rider Info if available */}
          {riderInfo}

          {/* Ordered Groceries List with Real Images */}
          <section className="border border-fc-cream-200 bg-white p-5 sm:p-6">
            <h2 className="flex items-baseline justify-between text-[13px] font-bold text-fc-earth">
              Items ordered <span className="tnum text-[11px] font-normal text-fc-smoke">{order.items.length}</span>
            </h2>
            <div className="mt-3 divide-y divide-navy-100">
              {order.items.map((it, idx) => (
                <div key={idx} className="flex items-center justify-between gap-4 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="h-12 w-12 shrink-0 overflow-hidden border border-fc-cream-200 bg-fc-chalk">
                      <ProductImage
                        productName={it.name}
                        imageUrl={it.imageUrl}
                        className="h-full w-full object-cover"
                        size="sm"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[12px] font-semibold text-fc-earth">{it.name}</p>
                      <p className="text-[11px] text-fc-smoke">
                        {it.unit} · {it.brand}
                      </p>
                      {it.substitutionNote && (
                        <p className="mt-0.5 text-[10px] text-warning-700">
                          Note: {it.substitutionNote}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="tnum text-[13px] font-bold text-fc-earth">
                      {formatNaira(it.price * it.quantity)}
                    </p>
                    <p className="tnum text-[10px] text-navy-400">
                      {formatNaira(it.price)} × {it.quantity}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Address & Payment cards */}
          <div className="grid gap-4 sm:grid-cols-2">
            <section className="border border-fc-cream-200 bg-white p-5">
              <h3 className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.12em] text-fc-smoke">
                <MapPin className="h-3 w-3 text-fc-leaf" /> Delivery address
              </h3>
              <div className="mt-3 text-[12px] leading-relaxed text-navy-600">
                <p className="font-semibold text-fc-earth">{order.address.fullName}</p>
                <p>{order.address.phone}</p>
                <p className="mt-1.5">{order.address.line1}</p>
                {order.address.line2 && <p>{order.address.line2}</p>}
                <p>{order.address.city}, {order.address.state}</p>
              </div>
            </section>

            <section className="border border-fc-cream-200 bg-white p-5">
              <h3 className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.12em] text-fc-smoke">
                <CreditCard className="h-3 w-3 text-fc-leaf" /> Payment
              </h3>
              <dl className="mt-3 space-y-2.5 text-[12px]">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-navy-500">Method</dt>
                  <dd className="font-semibold text-fc-earth">{order.paymentMethod}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-navy-500">Status</dt>
                  <dd><PaymentStatusBadge status={order.paymentStatus} /></dd>
                </div>
                {order.couponCode && (
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-navy-500">Promo code</dt>
                    <dd className="font-mono text-[11px] font-semibold text-fc-leaf-700">{order.couponCode}</dd>
                  </div>
                )}
              </dl>
            </section>
          </div>

          {order.deliveryNotes && (
            <section className="border-l-2 border-fc-cream-300 bg-fc-cream/60 px-5 py-4">
              <h3 className="text-[9px] font-bold uppercase tracking-[0.12em] text-fc-smoke">Delivery instructions</h3>
              <p className="mt-1.5 text-[12px] leading-relaxed text-navy-600">{order.deliveryNotes}</p>
            </section>
          )}
        </div>

        {/* Sidebar Summary */}
        <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <section className="border border-fc-cream-200 bg-white p-5">
            <h3 className="border-b border-fc-cream-200 pb-3 text-[9px] font-bold uppercase tracking-[0.12em] text-fc-smoke">
              Receipt
            </h3>
            <div className="mt-4">
              <CheckoutSummary
                subtotal={order.subtotal}
                deliveryFee={order.deliveryFee}
                discount={order.discount}
                total={order.total}
                itemCount={order.items.reduce((s, i) => s + i.quantity, 0)}
              />
            </div>

            <div className="mt-5 space-y-2">
              <Button
                variant="outline"
                className="w-full"
                onClick={() => {
                  success("Receipt Ready", "Print receipt prepared.")
                  window.print()
                }}
              >
                <FileText className="h-3.5 w-3.5" />
                Print receipt
              </Button>
              <Button
                variant="ghost"
                className="w-full"
                onClick={() => navigate("/account")}
              >
                Return to account
              </Button>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
