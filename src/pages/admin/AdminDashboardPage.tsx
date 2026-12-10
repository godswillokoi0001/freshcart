import { Link } from "react-router-dom"
import * as React from "react"
import { StatCard } from "@components/shared/StatCard"
import { LineChart, DonutChart, BarChart } from "@components/shared/Charts"
import { formatNaira, formatDate } from "@lib/format"
import { DollarSign, ShoppingBag, Clock, AlertTriangle, ArrowRight, Loader2 } from "lucide-react"
import { OrderStatusBadge } from "@components/shared/StatusBadges"
import { useApi } from "@services/api"
import { useOrders } from "@context/OrdersContext"

function Panel({ title, hint, action, children, className = "" }: {
  title: string
  hint?: string
  action?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <section className={`border border-fc-cream-200 bg-white ${className}`}>
      <div className="flex items-start justify-between gap-4 border-b border-fc-cream-200 px-4 py-3.5 sm:px-5">
        <div>
          <h2 className="text-[13px] font-bold tracking-tight text-fc-earth">{title}</h2>
          {hint && <p className="mt-0.5 text-[10px] text-fc-smoke">{hint}</p>}
        </div>
        {action}
      </div>
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  )
}

const warmPalette = ["#2C5A3A", "#B23A14", "#D9A648", "#3A6670", "#8A7B66", "#204328"]

interface DashStats {
  revenue: number
  ordersCount: number
  customersCount: number
  productsCount: number
  lowStockCount: number
}

export function AdminDashboardPage() {
  const { adminApi, analyticsApi, productApi } = useApi()
  const { orders } = useOrders()

  const [stats, setStats] = React.useState<DashStats | null>(null)
  const [recentOrders, setRecentOrders] = React.useState<any[]>([])
  const [lowStock, setLowStock] = React.useState<any[]>([])
  const [customers, setCustomers] = React.useState<any[]>([])
  const [revenueSeries, setRevenueSeries] = React.useState<any[]>([])
  const [ordersSeries, setOrdersSeries] = React.useState<any[]>([])
  const [statusDistribution, setStatusDistribution] = React.useState<any[]>([])
  const [categoryRevenue, setCategoryRevenue] = React.useState<any[]>([])
  const [customerGrowth, setCustomerGrowth] = React.useState<any[]>([])
  const [loading, setLoading] = React.useState(true)

  React.useEffect(() => {
    let cancelled = false
    const init = async () => {
      const results = await Promise.allSettled([
        adminApi.getDashboard(),
        analyticsApi.getRevenue(),
        analyticsApi.getOrders(),
        analyticsApi.getStatusDistribution(),
        analyticsApi.getCategoryRevenue(),
        analyticsApi.getCustomerGrowth(),
        productApi.list({ status: "ALL", limit: 200 }),
        adminApi.getCustomers(),
      ])
      if (cancelled) return
      const [dash, rev, ord, status, cat, growth, prods, custs] = results
      if (dash.status === "fulfilled") {
        const d: any = dash.value
        setStats({
          revenue: Number(d.revenue || 0),
          ordersCount: Number(d.ordersCount || 0),
          customersCount: Number(d.customersCount || 0),
          productsCount: Number(d.productsCount || 0),
          lowStockCount: Number(d.lowStockCount || 0),
        })
        setRecentOrders(d.recentOrders || [])
      }
      if (rev.status === "fulfilled") setRevenueSeries((rev.value as any).data || [])
      if (ord.status === "fulfilled") setOrdersSeries((ord.value as any).data || [])
      if (status.status === "fulfilled") setStatusDistribution((status.value as any).data || [])
      if (cat.status === "fulfilled") setCategoryRevenue((cat.value as any).data || [])
      if (growth.status === "fulfilled") setCustomerGrowth((growth.value as any).data || [])
      if (prods.status === "fulfilled") {
        const list = (prods.value as any).products || []
        setLowStock(
          list
            .filter((p: any) => p.stockStatus === "LOW_STOCK" || p.stockStatus === "OUT_OF_STOCK")
            .slice(0, 5)
        )
      }
      if (custs.status === "fulfilled") setCustomers((custs.value as any[]).slice(0, 5))
      setLoading(false)
    }
    init()
    return () => {
      cancelled = true
    }
  }, [adminApi, analyticsApi, productApi])

  const pendingOrders = orders.filter((o) => o.status === "PENDING" || o.status === "CONFIRMED")
  const paidOrders = orders.filter((o) => o.paymentStatus === "PAID")
  const totalRevenue = paidOrders.reduce((sum, o) => sum + Number(o.total || 0), 0)
  const averageOrder = paidOrders.length ? totalRevenue / paidOrders.length : 0

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Operations overview</p>
          <p className="mt-1.5 max-w-xl text-[13px] leading-relaxed text-navy-500">
            {formatDate(new Date().toISOString())} — live trading position across
            the storefront, warehouse and dispatch in Owerri.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/admin/reports" className="text-[11px] font-bold uppercase tracking-[0.08em] text-fc-earth underline decoration-navy-300 underline-offset-4 hover:decoration-fc-earth">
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

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Collected revenue" value={formatNaira(totalRevenue)} icon={DollarSign} accent="fresh" hint={`${paidOrders.length} paid orders`} />
        <StatCard label="Orders" value={String(stats?.ordersCount ?? orders.length)} icon={ShoppingBag} accent="navy" hint="all channels" />
        <StatCard label="Awaiting action" value={String(pendingOrders.length)} icon={Clock} accent="warning" hint="pending or confirmed" />
        <StatCard label="Stock alerts" value={String(stats?.lowStockCount ?? lowStock.length)} icon={AlertTriangle} accent="danger" hint="low or out of stock" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.65fr_1fr]">
        <div className="space-y-5">
          <Panel
            title="Revenue, last 30 days"
            hint={`Average order ${formatNaira(averageOrder)}`}
            action={<span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-navy-400">Daily</span>}
          >
            {loading ? (
              <div className="flex h-[240px] items-center justify-center"><Loader2 className="h-5 w-5 animate-spin text-navy-300" /></div>
            ) : revenueSeries.length > 0 ? (
              <LineChart data={revenueSeries} height={240} stroke="#2C5A3A" />
            ) : (
              <p className="py-16 text-center text-[12px] text-fc-smoke">No recorded revenue yet.</p>
            )}
          </Panel>

          <Panel title="Recent orders" hint="Newest first" action={<Link to="/admin/orders" className="text-[11px] font-semibold text-fc-leaf hover:underline">View all</Link>}>
            <div className="-mx-4 overflow-x-auto sm:-mx-5">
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
                  {recentOrders.map((o) => (
                    <tr key={o.id}>
                      <td className="pl-4 sm:pl-5">
                        <Link to={`/admin/orders`} className="font-semibold text-fc-earth hover:text-fc-market">
                          #{o.orderNumber}
                        </Link>
                      </td>
                      <td className="max-w-[150px] truncate">{o.customerName}</td>
                      <td><OrderStatusBadge status={o.status} /></td>
                      <td className="tnum text-right font-semibold text-fc-earth">{formatNaira(o.total)}</td>
                      <td className="pr-4 text-right text-[11px] text-navy-400 sm:pr-5">{formatDate(o.createdAt)}</td>
                    </tr>
                  ))}
                  {recentOrders.length === 0 && (
                    <tr><td colSpan={5} className="py-8 text-center text-fc-smoke">No orders recorded yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </Panel>

          <div className="grid gap-5 md:grid-cols-2">
            <Panel title="Order status" hint="Current distribution">
              {statusDistribution.length > 0
                ? <DonutChart data={statusDistribution} size={168} />
                : <p className="py-12 text-center text-[12px] text-fc-smoke">No orders yet.</p>}
            </Panel>
            <Panel title="Revenue by category" hint="Share of sales">
              {categoryRevenue.length > 0 ? (
                <DonutChart
                  data={categoryRevenue.map((c, i) => ({ label: c.label, value: c.value, color: warmPalette[i % warmPalette.length] }))}
                  size={168}
                />
              ) : (
                <p className="py-12 text-center text-[12px] text-fc-smoke">No sales yet.</p>
              )}
            </Panel>
          </div>

          <Panel title="Daily order volume" hint="Last 30 days">
            {ordersSeries.length > 0
              ? <LineChart data={ordersSeries} height={180} stroke="#B23A14" />
              : <p className="py-10 text-center text-[12px] text-fc-smoke">No recorded order activity yet.</p>}
          </Panel>

          <Panel title="Customer growth" hint="New accounts, six months">
            {customerGrowth.length > 0
              ? <BarChart data={customerGrowth} horizontal color="#2C5A3A" />
              : <p className="py-10 text-center text-[12px] text-fc-smoke">No customer sign-ups yet.</p>}
          </Panel>
        </div>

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

          <Panel title="Inventory alerts" action={<Link to="/admin/inventory" className="text-[11px] font-semibold text-fc-leaf hover:underline">Manage</Link>}>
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
              {lowStock.length === 0 && <li className="py-3 text-center text-[12px] text-fc-smoke">All stock levels healthy.</li>}
            </ul>
          </Panel>

          <Panel title="New customers" action={<Link to="/admin/customers" className="text-[11px] font-semibold text-fc-leaf hover:underline">View all</Link>}>
            <ul className="divide-y divide-navy-100">
              {customers.map((c) => (
                <li key={c.id} className="flex items-center gap-2.5 py-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center bg-fc-cream text-[10px] font-bold text-fc-earth">
                    {c.name?.split(" ").map((n: string) => n[0]).join("").slice(0, 2)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-semibold text-fc-earth">{c.name}</p>
                    <p className="text-[10px] text-fc-smoke">{c.ordersCount} orders · {formatNaira(c.totalSpent)}</p>
                  </div>
                </li>
              ))}
              {customers.length === 0 && <li className="py-3 text-center text-[12px] text-fc-smoke">No customers yet.</li>}
            </ul>
          </Panel>
        </div>
      </div>
    </div>
  )
}
