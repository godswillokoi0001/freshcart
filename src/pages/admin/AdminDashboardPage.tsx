import * as React from "react"
import { Link } from "react-router-dom"
import { StatCard } from "@components/shared/StatCard"
import { Panel } from "@components/shared/Panel"
import { LineChart, DonutChart } from "@components/shared/Charts"
import { formatNaira, formatDate } from "@lib/format"
import { DollarSign, ShoppingBag, Clock, AlertTriangle, ArrowRight, RefreshCw } from "lucide-react"
import { OrderStatusBadge } from "@components/shared/StatusBadges"
import { adminApi, orderApi, productApi } from "@services/api"
import type { Order, Product } from "@app-types/index"

const palette = ["#2C5A3A", "#B23A14", "#D9A648", "#3A6670", "#8A7B66", "#204328"]

interface DashboardStats {
  revenue: number
  ordersCount: number
  customersCount: number
  productsCount: number
  lowStockCount: number
  topProducts: { id: string; name: string; brand: string; unit: string; totalSold: number }[]
  recentOrders: { id: string; orderNumber: string; customerName: string; total: number; status: Order["status"]; createdAt: string }[]
}

/** Bucket real orders into a daily revenue series — no synthetic trend line. */
function dailySeries(orders: Order[], days: number) {
  const buckets = new Map<string, { label: string; value: number }>()
  const now = new Date()
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now)
    d.setDate(d.getDate() - i)
    const key = d.toISOString().slice(0, 10)
    buckets.set(key, { label: d.toLocaleDateString("en-NG", { day: "numeric", month: "short" }), value: 0 })
  }
  orders.forEach((o) => {
    if (o.status === "CANCELLED") return
    const key = new Date(o.createdAt).toISOString().slice(0, 10)
    const bucket = buckets.get(key)
    if (bucket) bucket.value += Number(o.total || 0)
  })
  return Array.from(buckets.values())
}

export function AdminDashboardPage() {
  const [stats, setStats] = React.useState<DashboardStats | null>(null)
  const [orders, setOrders] = React.useState<Order[]>([])
  const [lowStock, setLowStock] = React.useState<Product[]>([])
  const [customers, setCustomers] = React.useState<any[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [reloadKey, setReloadKey] = React.useState(0)

  React.useEffect(() => {
    let cancelled = false
    const load = async () => {
      setLoading(true)
      setError(null)
      try {
        const [dash, orderList, productList, customerList] = await Promise.all([
          adminApi.getDashboard(),
          orderApi.list({ limit: 100 }),
          productApi.list({ status: "ALL", limit: 200 }),
          adminApi.getCustomers(),
        ])
        if (cancelled) return
        setStats(dash as DashboardStats)
        setOrders(Array.isArray(orderList) ? (orderList as Order[]) : [])
        const products = (productList.products || []) as Product[]
        setLowStock(
          products
            .filter((p) => p.stockStatus === "LOW_STOCK" || p.stockStatus === "OUT_OF_STOCK")
            .sort((a, b) => a.stock - b.stock)
            .slice(0, 5)
        )
        setCustomers(Array.isArray(customerList) ? customerList : [])
      } catch (err: any) {
        if (!cancelled) setError(err?.message || "Could not load dashboard data.")
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  const pendingOrders = (stats?.recentOrders ?? []).filter((o) => o.status === "PENDING" || o.status === "CONFIRMED")
  const paidOrders = orders.filter((o) => o.paymentStatus === "PAID")
  const totalRevenue = stats?.revenue ?? 0
  const averageOrder = stats?.ordersCount ? totalRevenue / stats.ordersCount : 0

  const revenueSeries = React.useMemo(() => dailySeries(orders, 14), [orders])
  const statusDistribution = React.useMemo(() => {
    const counts = new Map<string, number>()
    orders.forEach((o) => counts.set(o.status, (counts.get(o.status) ?? 0) + 1))
    return Array.from(counts.entries()).map(([label, value], i) => ({
      label: label.replace(/_/g, " ").toLowerCase(),
      value,
      color: palette[i % palette.length],
    }))
  }, [orders])

  if (error) {
    return (
      <div className="border border-danger-200 bg-danger-50/40 px-6 py-14 text-center">
        <p className="text-[14px] font-bold text-fc-earth">Dashboard unavailable</p>
        <p className="mx-auto mt-1.5 max-w-md text-[12px] leading-relaxed text-navy-600">{error}</p>
        <button
          type="button"
          onClick={() => setReloadKey((k) => k + 1)}
          className="mt-5 inline-flex items-center gap-2 bg-fc-earth px-4 py-2.5 text-[11px] font-bold uppercase tracking-[0.08em] text-fc-cream hover:bg-fc-earth-800"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Try again
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {/* Intro */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Operations overview</p>
          <p className="mt-1.5 max-w-xl text-[13px] leading-relaxed text-navy-500">
            {formatDate(new Date().toISOString())} — live trading position across
            the storefront, warehouse and dispatch.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            to="/admin/reports"
            className="text-[11px] font-bold uppercase tracking-[0.08em] text-fc-earth underline decoration-navy-300 underline-offset-4 hover:decoration-fc-earth"
          >
            Full report
          </Link>
          <Link
            to="/admin/orders"
            className="inline-flex items-center gap-2 bg-fc-earth px-4 py-2.5 text-[11px] font-bold uppercase tracking-[0.08em] text-fc-cream transition-colors hover:bg-fc-earth-800"
          >
            Manage orders <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Collected revenue"
          value={loading ? "—" : formatNaira(totalRevenue)}
          icon={DollarSign}
          accent="fresh"
          hint={loading ? "loading" : `${paidOrders.length} paid orders`}
        />
        <StatCard label="Orders" value={loading ? "—" : String(stats?.ordersCount ?? 0)} icon={ShoppingBag} accent="navy" hint="all channels" />
        <StatCard label="Awaiting action" value={loading ? "—" : String(pendingOrders.length)} icon={Clock} accent="warning" hint="pending or confirmed" />
        <StatCard label="Stock alerts" value={loading ? "—" : String(stats?.lowStockCount ?? 0)} icon={AlertTriangle} accent="danger" hint="at or below threshold" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.65fr_1fr]">
        <div className="space-y-5">
          <Panel
            title="Revenue, last 14 days"
            hint={`Average order ${formatNaira(averageOrder)} · all recorded orders`}
            action={<span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-navy-400">Daily</span>}
          >
            {loading ? (
              <div className="h-[240px] animate-pulse bg-navy-50" />
            ) : (
              <LineChart data={revenueSeries} height={240} stroke="#2C5A3A" />
            )}
          </Panel>

          <Panel
            title="Recent orders"
            hint="Newest first"
            flush
            action={<Link to="/admin/orders" className="text-[11px] font-semibold text-fc-leaf hover:underline">View all</Link>}
          >
            <div className="overflow-x-auto">
              <table className="data-table min-w-[560px]">
                <thead>
                  <tr>
                    <th className="pl-4 sm:pl-5">Order</th>
                    <th>Customer</th>
                    <th>Status</th>
                    <th className="text-right">Total</th>
                    <th className="pr-4 text-right sm:pr-5">Placed</th>
                  </tr>
                </thead>
                <tbody>
                  {(stats?.recentOrders ?? []).slice(0, 7).map((o) => (
                    <tr key={o.id}>
                      <td className="pl-4 sm:pl-5">
                        <Link to="/admin/orders" className="font-semibold text-fc-earth hover:text-fc-market">
                          #{o.orderNumber}
                        </Link>
                      </td>
                      <td className="max-w-[150px] truncate">{o.customerName}</td>
                      <td><OrderStatusBadge status={o.status} /></td>
                      <td className="tnum text-right font-semibold text-fc-earth">{formatNaira(o.total)}</td>
                      <td className="pr-4 text-right text-[11px] text-navy-400 sm:pr-5">{formatDate(o.createdAt)}</td>
                    </tr>
                  ))}
                  {!loading && (stats?.recentOrders ?? []).length === 0 && (
                    <tr><td colSpan={5} className="py-8 text-center text-fc-smoke">No orders recorded yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </Panel>

          <div className="grid gap-5 md:grid-cols-2">
            <Panel title="Order status" hint="Distribution across recent orders">
              {loading ? (
                <div className="h-[168px] animate-pulse bg-navy-50" />
              ) : statusDistribution.length === 0 ? (
                <p className="py-10 text-center text-[12px] text-fc-smoke">No orders to chart yet.</p>
              ) : (
                <DonutChart data={statusDistribution} size={168} />
              )}
            </Panel>
            <Panel title="Top products" hint="By units sold">
              {loading ? (
                <div className="space-y-2.5">
                  {[0, 1, 2, 3].map((i) => <div key={i} className="h-8 animate-pulse bg-navy-50" />)}
                </div>
              ) : (stats?.topProducts ?? []).length === 0 ? (
                <p className="py-10 text-center text-[12px] text-fc-smoke">No sales recorded yet.</p>
              ) : (
                <ol className="divide-y divide-navy-100">
                  {(stats?.topProducts ?? []).map((p, i) => (
                    <li key={p.id} className="flex items-baseline gap-3 py-2.5">
                      <span className="tnum w-4 shrink-0 text-[10px] font-bold text-navy-300">{String(i + 1).padStart(2, "0")}</span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12px] font-semibold text-fc-earth">{p.name}</p>
                        <p className="text-[10px] text-fc-smoke">{p.brand} · {p.unit}</p>
                      </div>
                      <span className="tnum shrink-0 text-[11px] font-bold text-fc-earth">{p.totalSold}</span>
                    </li>
                  ))}
                </ol>
              )}
            </Panel>
          </div>
        </div>

        {/* Side rail */}
        <div className="space-y-5">
          <Panel title="Needs attention" hint={`${pendingOrders.length} orders awaiting confirmation`}>
            {pendingOrders.length === 0 ? (
              <p className="py-4 text-center text-[12px] text-fc-smoke">Queue is clear.</p>
            ) : (
              <ul className="divide-y divide-navy-100">
                {pendingOrders.slice(0, 5).map((o) => (
                  <li key={o.id}>
                    <Link to="/admin/orders" className="-mx-2 flex items-center justify-between gap-3 px-2 py-2.5 transition-colors hover:bg-navy-50">
                      <div className="min-w-0">
                        <p className="text-[12px] font-semibold text-fc-earth">#{o.orderNumber}</p>
                        <p className="truncate text-[11px] text-fc-smoke">{o.customerName}</p>
                      </div>
                      <span className="tnum shrink-0 text-[12px] font-semibold text-fc-earth">{formatNaira(o.total)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel
            title="Inventory alerts"
            action={<Link to="/admin/inventory" className="text-[11px] font-semibold text-fc-leaf hover:underline">Manage</Link>}
          >
            <ul className="divide-y divide-navy-100">
              {lowStock.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-[12px] font-semibold text-fc-earth">{p.name}</p>
                    <p className="text-[11px] text-fc-smoke">{p.stock} left · {p.unit}</p>
                  </div>
                  <span className={`shrink-0 text-[10px] font-bold uppercase tracking-[0.06em] ${p.stockStatus === "OUT_OF_STOCK" ? "text-danger-600" : "text-warning-700"}`}>
                    {p.stockStatus === "OUT_OF_STOCK" ? "Out" : "Low"}
                  </span>
                </li>
              ))}
              {!loading && lowStock.length === 0 && <li className="py-3 text-center text-[12px] text-fc-smoke">All stock levels healthy.</li>}
            </ul>
          </Panel>

          <Panel
            title="New customers"
            action={<Link to="/admin/customers" className="text-[11px] font-semibold text-fc-leaf hover:underline">View all</Link>}
          >
            <ul className="divide-y divide-navy-100">
              {customers.slice(0, 5).map((c) => (
                <li key={c.id} className="flex items-center gap-2.5 py-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center bg-fc-cream text-[10px] font-bold text-fc-earth">
                    {(c.name || "?").split(" ").map((n: string) => n[0]).join("").slice(0, 2)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-semibold text-fc-earth">{c.name}</p>
                    <p className="text-[10px] text-fc-smoke">{c.ordersCount ?? 0} orders · {formatNaira(Number(c.totalSpent ?? 0))}</p>
                  </div>
                </li>
              ))}
              {!loading && customers.length === 0 && <li className="py-3 text-center text-[12px] text-fc-smoke">No customers yet.</li>}
            </ul>
          </Panel>
        </div>
      </div>
    </div>
  )
}
