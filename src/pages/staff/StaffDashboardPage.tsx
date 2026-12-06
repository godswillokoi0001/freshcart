import * as React from "react"
import { Link } from "react-router-dom"
import { Package, Truck, Clock, AlertTriangle, CheckCircle2, ArrowRight } from "lucide-react"
import { StatCard } from "@components/shared/StatCard"
import { useOrders } from "@context/OrdersContext"
import { useAuth } from "@context/AuthContext"
import { OrderStatusBadge } from "@components/shared/StatusBadges"
import { productApi } from "@services/api"
import { formatNaira } from "@lib/format"
import type { Order, Product } from "@app-types/index"

function Queue({ title, hint, orders, empty }: { title: string; hint: string; orders: Order[]; empty: string }) {
  return (
    <section className="border border-fc-cream-200 bg-white">
      <div className="flex items-center justify-between gap-3 border-b border-fc-cream-200 px-4 py-3.5">
        <div>
          <h2 className="text-[13px] font-bold tracking-tight text-fc-earth">{title}</h2>
          <p className="mt-0.5 text-[10px] text-fc-smoke">{hint}</p>
        </div>
        <span className="tnum text-[11px] font-bold text-navy-400">{orders.length}</span>
      </div>
      {orders.length === 0 ? (
        <p className="px-4 py-8 text-center text-[12px] text-fc-smoke">{empty}</p>
      ) : (
        <ul className="divide-y divide-navy-100">
          {orders.slice(0, 5).map((o) => (
            <li key={o.id}>
              <Link to={`/staff/orders/${o.id}`} className="group flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-navy-50/70">
                <div className="min-w-0">
                  <p className="text-[12px] font-bold text-fc-earth">#{o.orderNumber}</p>
                  <p className="truncate text-[11px] text-fc-smoke">
                    {o.customerName} · {o.items?.length || 0} items
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2.5">
                  <span className="tnum text-[11px] font-semibold text-fc-earth">{formatNaira(o.total)}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-navy-300 transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export function StaffDashboardPage() {
  const { user } = useAuth()
  const { orders } = useOrders()
  const [products, setProducts] = React.useState<Product[]>([])

  React.useEffect(() => {
    let cancelled = false
    productApi
      .list({ status: "ALL", limit: 200 })
      .then((res) => {
        if (!cancelled) setProducts((res.products || []) as Product[])
      })
      .catch((err) => console.warn("Staff stock fetch failed:", err))
    return () => {
      cancelled = true
    }
  }, [])

  const newOrders = orders.filter((o) => o.status === "PENDING" || o.status === "CONFIRMED")
  const processing = orders.filter((o) => o.status === "PREPARING")
  const ready = orders.filter((o) => o.status === "READY_FOR_PICKUP" || o.status === "PACKED")
  const completed = orders.filter((o) => o.status === "DELIVERED")
  const lowStock = products
    .filter((p) => p.stockStatus === "LOW_STOCK" || p.stockStatus === "OUT_OF_STOCK")
    .slice(0, 6)

  return (
    <div className="space-y-5">
      <div>
        <p className="eyebrow">Warehouse floor</p>
        <h1 className="mt-1.5 text-[20px] font-bold tracking-tight text-fc-earth sm:text-[24px]">
          Good to see you, {user?.name?.split(" ")[0] || "team"}.
        </h1>
        <p className="mt-1 text-[12px] text-navy-500">
          The picking queue, dispatch staging and stock warnings in one place.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="To verify" value={String(newOrders.length)} icon={Package} accent="fresh" hint="new orders" />
        <StatCard label="Picking" value={String(processing.length)} icon={Clock} accent="warning" hint="on the floor" />
        <StatCard label="Ready to dispatch" value={String(ready.length)} icon={Truck} accent="info" hint="staged" />
        <StatCard label="Fulfilled" value={String(completed.length)} icon={CheckCircle2} accent="success" hint="delivered" />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Queue title="Incoming orders" hint="Awaiting verification and picking" orders={newOrders} empty="Nothing waiting to be picked." />
        <Queue title="Active preparation" hint="Currently on the packing tables" orders={processing} empty="No orders in preparation." />
        <Queue title="Staged for dispatch" hint="Packed and waiting for a rider" orders={ready} empty="Nothing staged for pickup." />

        <section className="border border-fc-cream-200 bg-white">
          <div className="flex items-center justify-between gap-3 border-b border-fc-cream-200 px-4 py-3.5">
            <div>
              <h2 className="text-[13px] font-bold tracking-tight text-fc-earth">Low stock</h2>
              <p className="mt-0.5 text-[10px] text-fc-smoke">Replenishment thresholds</p>
            </div>
            <Link to="/staff/inventory" className="text-[11px] font-semibold text-fc-leaf hover:underline">
              Inventory
            </Link>
          </div>
          <ul className="divide-y divide-navy-100">
            {lowStock.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <AlertTriangle className={`h-3.5 w-3.5 shrink-0 ${p.stockStatus === "OUT_OF_STOCK" ? "text-danger-500" : "text-warning-500"}`} />
                  <div className="min-w-0">
                    <p className="truncate text-[12px] font-semibold text-fc-earth">{p.name}</p>
                    <p className="text-[10px] text-fc-smoke">{p.categoryName} · {p.stock} {p.unit}</p>
                  </div>
                </div>
                <span className={`shrink-0 text-[10px] font-bold uppercase tracking-[0.06em] ${p.stockStatus === "OUT_OF_STOCK" ? "text-danger-600" : "text-warning-700"}`}>
                  {p.stockStatus === "OUT_OF_STOCK" ? "Out" : "Low"}
                </span>
              </li>
            ))}
            {lowStock.length === 0 && <li className="px-4 py-8 text-center text-[12px] text-fc-smoke">All stock levels healthy.</li>}
          </ul>
        </section>
      </div>
    </div>
  )
}
