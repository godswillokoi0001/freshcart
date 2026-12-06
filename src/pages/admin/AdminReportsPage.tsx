import * as React from "react"
import { Download, DollarSign, ShoppingBag, Users, Package, TrendingUp, RefreshCw } from "lucide-react"
import { Button } from "@components/ui/Button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@components/ui/Select"
import { LineChart, BarChart, DonutChart } from "@components/shared/Charts"
import { StatCard } from "@components/shared/StatCard"
import { Panel } from "@components/shared/Panel"
import { formatNaira, formatDate } from "@lib/format"
import { adminApi, orderApi, productApi } from "@services/api"
import type { Order, Product } from "@app-types/index"

const periods = ["7d", "30d", "90d"] as const
type Period = (typeof periods)[number]
const reportTypes = ["revenue", "orders", "products", "customers", "inventory", "deliveries"] as const
type ReportType = (typeof reportTypes)[number]

const periodDays: Record<Period, number> = { "7d": 7, "30d": 30, "90d": 90 }
const palette = ["#2C5A3A", "#B23A14", "#D9A648", "#3A6670", "#8A7B66", "#204328"]

function dayKey(d: string | Date) {
  return new Date(d).toISOString().slice(0, 10)
}

function bucketOrders(orders: Order[], days: number, metric: "revenue" | "orders") {
  const buckets = new Map<string, { label: string; value: number }>()
  const now = new Date()
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now)
    d.setDate(d.getDate() - i)
    buckets.set(dayKey(d), { label: d.toLocaleDateString("en-NG", { day: "numeric", month: "short" }), value: 0 })
  }
  orders.forEach((o) => {
    if (o.status === "CANCELLED") return
    const bucket = buckets.get(dayKey(o.createdAt))
    if (!bucket) return
    bucket.value += metric === "revenue" ? Number(o.total || 0) : 1
  })
  return Array.from(buckets.values())
}

function downloadCsv(name: string, rows: (string | number)[][]) {
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n")
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }))
  const a = document.createElement("a")
  a.href = url
  a.download = `${name}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

export function AdminReportsPage() {
  const [orders, setOrders] = React.useState<Order[]>([])
  const [products, setProducts] = React.useState<Product[]>([])
  const [customers, setCustomers] = React.useState<any[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [reloadKey, setReloadKey] = React.useState(0)
  const [period, setPeriod] = React.useState<Period>("30d")
  const [type, setType] = React.useState<ReportType>("revenue")

  React.useEffect(() => {
    let cancelled = false
    const load = async () => {
      setLoading(true)
      setError(null)
      try {
        const [orderList, productList, customerList] = await Promise.all([
          orderApi.list({ limit: 100 }),
          productApi.list({ status: "ALL", limit: 200 }),
          adminApi.getCustomers(),
        ])
        if (cancelled) return
        setOrders(Array.isArray(orderList) ? (orderList as Order[]) : [])
        setProducts((productList.products || []) as Product[])
        setCustomers(Array.isArray(customerList) ? customerList : [])
      } catch (err: any) {
        if (!cancelled) setError(err?.message || "Could not load report data.")
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  const days = periodDays[period]
  const scopedOrders = React.useMemo(() => {
    const cutoff = Date.now() - days * 86400000
    return orders.filter((o) => new Date(o.createdAt).getTime() >= cutoff)
  }, [orders, days])

  const revenueSeries = React.useMemo(() => bucketOrders(scopedOrders, days, "revenue"), [scopedOrders, days])
  const ordersSeries = React.useMemo(() => bucketOrders(scopedOrders, days, "orders"), [scopedOrders, days])

  const paid = scopedOrders.filter((o) => o.paymentStatus === "PAID" && o.status !== "CANCELLED")
  const totalRevenue = paid.reduce((s, o) => s + Number(o.total || 0), 0)
  const averageOrder = paid.length ? totalRevenue / paid.length : 0

  const statusDistribution = React.useMemo(() => {
    const counts = new Map<string, number>()
    scopedOrders.forEach((o) => counts.set(o.status, (counts.get(o.status) ?? 0) + 1))
    return Array.from(counts.entries()).map(([label, value], i) => ({
      label: label.replace(/_/g, " ").toLowerCase(),
      value,
      color: palette[i % palette.length],
    }))
  }, [scopedOrders])

  const topProducts = React.useMemo(() => {
    const map = new Map<string, { name: string; category: string; units: number; revenue: number }>()
    scopedOrders.forEach((o) => {
      if (o.status === "CANCELLED") return
      ;(o.items || []).forEach((it) => {
        const current = map.get(it.productId) ?? { name: it.name, category: it.brand, units: 0, revenue: 0 }
        current.units += it.quantity
        current.revenue += it.price * it.quantity
        map.set(it.productId, current)
      })
    })
    return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 10)
  }, [scopedOrders])

  const lowStock = products.filter((p) => p.stockStatus === "LOW_STOCK" || p.stockStatus === "OUT_OF_STOCK")

  const exportCurrent = () => {
    if (type === "products") {
      downloadCsv("top-products", [["Product", "Brand", "Units", "Revenue"], ...topProducts.map((p) => [p.name, p.category, p.units, p.revenue])])
    } else if (type === "customers") {
      downloadCsv("customers", [["Name", "Email", "Orders", "Spent", "Joined"], ...customers.map((c) => [c.name, c.email, c.ordersCount ?? 0, c.totalSpent ?? 0, c.joinedAt ?? ""])])
    } else if (type === "inventory") {
      downloadCsv("inventory-alerts", [["Product", "SKU", "Stock", "Status"], ...lowStock.map((p) => [p.name, p.sku, p.stock, p.stockStatus])])
    } else if (type === "orders" || type === "deliveries") {
      downloadCsv("orders-trend", [["Period", "Orders"], ...ordersSeries.map((d) => [d.label, d.value])])
    } else {
      downloadCsv("revenue-trend", [["Period", "Revenue"], ...revenueSeries.map((d) => [d.label, d.value])])
    }
  }

  if (error) {
    return (
      <div className="border border-danger-200 bg-danger-50/40 px-6 py-14 text-center">
        <p className="text-[14px] font-bold text-fc-earth">Reports unavailable</p>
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
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-baseline gap-x-4">
          <p className="text-[13px] font-semibold text-fc-earth">Business analytics</p>
          <p className="text-[11px] text-fc-smoke">Computed from recorded orders and catalogue data</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={period} onValueChange={(v) => setPeriod(v as Period)}>
            <SelectTrigger className="w-[140px]" aria-label="Report period"><SelectValue placeholder="Period" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="7d">Last 7 days</SelectItem>
              <SelectItem value="30d">Last 30 days</SelectItem>
              <SelectItem value="90d">Last 90 days</SelectItem>
            </SelectContent>
          </Select>
          <Select value={type} onValueChange={(v) => setType(v as ReportType)}>
            <SelectTrigger className="w-[150px]" aria-label="Report type"><SelectValue placeholder="Report" /></SelectTrigger>
            <SelectContent>
              {reportTypes.map((t) => (
                <SelectItem key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={exportCurrent}>
            <Download className="h-3.5 w-3.5" /> Export CSV
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Revenue" value={loading ? "—" : formatNaira(totalRevenue)} icon={DollarSign} accent="fresh" hint={`${period} window · paid`} />
        <StatCard label="Orders" value={loading ? "—" : scopedOrders.length.toLocaleString()} icon={ShoppingBag} accent="navy" hint={`${period} window`} />
        <StatCard label="Average order" value={loading ? "—" : formatNaira(averageOrder)} icon={TrendingUp} accent="info" hint="revenue ÷ paid orders" />
        <StatCard label="Customers" value={loading ? "—" : customers.length.toLocaleString()} icon={Users} accent="warning" hint="registered accounts" />
      </div>

      {type === "revenue" && (
        <>
          <Panel title="Revenue trend" hint={`Daily collected revenue · last ${period}`}>
            {loading ? <div className="h-[300px] animate-pulse bg-navy-50" /> : <LineChart data={revenueSeries} height={300} stroke="#2C5A3A" />}
          </Panel>
          <div className="grid gap-5 lg:grid-cols-2">
            <Panel title="Top products by revenue" hint="From order lines in this window">
              <BarChart data={topProducts.slice(0, 6).map((p) => ({ label: p.name, value: p.revenue }))} horizontal color="#2C5A3A" />
            </Panel>
            <Panel title="Payment mix" hint="Collected vs outstanding">
              <DonutChart
                data={[
                  { label: "paid", value: scopedOrders.filter((o) => o.paymentStatus === "PAID").length, color: palette[0] },
                  { label: "pending", value: scopedOrders.filter((o) => o.paymentStatus === "PENDING").length, color: palette[2] },
                  { label: "unpaid", value: scopedOrders.filter((o) => o.paymentStatus === "UNPAID").length, color: palette[1] },
                  { label: "refunded", value: scopedOrders.filter((o) => o.paymentStatus === "REFUNDED").length, color: palette[4] },
                ].filter((d) => d.value > 0)}
                size={200}
              />
            </Panel>
          </div>
        </>
      )}

      {type === "orders" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Panel title="Order volume" hint={`Orders placed · last ${period}`}>
            {loading ? <div className="h-[300px] animate-pulse bg-navy-50" /> : <LineChart data={ordersSeries} height={300} stroke="#B23A14" />}
          </Panel>
          <Panel title="Status distribution" hint="Where orders currently sit">
            {statusDistribution.length === 0 ? (
              <p className="py-16 text-center text-[12px] text-fc-smoke">No orders in this window.</p>
            ) : (
              <DonutChart data={statusDistribution} size={220} className="mt-2" />
            )}
          </Panel>
        </div>
      )}

      {type === "products" && (
        <Panel title="Top products by revenue" hint="Ranked from order lines in this window" flush>
          <ul className="divide-y divide-navy-100">
            {topProducts.map((p, i) => (
              <li key={p.name} className="flex items-center gap-4 px-4 py-3.5">
                <span className="tnum w-5 shrink-0 text-[11px] font-semibold text-navy-300">{String(i + 1).padStart(2, "0")}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold text-fc-earth">{p.name}</p>
                  <p className="text-[11px] text-fc-smoke">{p.category} · {p.units.toLocaleString()} units</p>
                </div>
                <span className="tnum shrink-0 text-[13px] font-bold text-fc-earth">{formatNaira(p.revenue)}</span>
              </li>
            ))}
            {!loading && topProducts.length === 0 && (
              <li className="px-4 py-12 text-center text-[12px] text-fc-smoke">No product sales in this window.</li>
            )}
          </ul>
        </Panel>
      )}

      {type === "customers" && (
        <Panel title="Customer directory" hint={`${customers.length} registered accounts`} flush>
          <div className="overflow-x-auto">
            <table className="data-table min-w-[600px]">
              <thead>
                <tr><th className="pl-4">Customer</th><th>Joined</th><th className="text-right">Orders</th><th className="pr-4 text-right">Lifetime spend</th></tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c.id}>
                    <td className="pl-4">
                      <p className="font-semibold text-fc-earth">{c.name}</p>
                      <p className="text-[11px] text-navy-400">{c.email}</p>
                    </td>
                    <td className="text-[12px] text-navy-500">{c.joinedAt ? formatDate(c.joinedAt) : "—"}</td>
                    <td className="tnum text-right">{c.ordersCount ?? 0}</td>
                    <td className="tnum pr-4 text-right font-semibold text-fc-earth">{formatNaira(Number(c.totalSpent ?? 0))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!loading && customers.length === 0 && <p className="py-10 text-center text-[12px] text-fc-smoke">No customer accounts yet.</p>}
          </div>
        </Panel>
      )}

      {type === "inventory" && (
        <Panel title="Stock requiring attention" hint={`${lowStock.length} items at or below threshold`} flush>
          <div className="overflow-x-auto">
            <table className="data-table min-w-[520px]">
              <thead>
                <tr><th className="pl-4">Product</th><th>SKU</th><th className="text-center">Stock</th><th className="pr-4 text-right">Status</th></tr>
              </thead>
              <tbody>
                {lowStock.map((p) => (
                  <tr key={p.id}>
                    <td className="pl-4 font-semibold text-fc-earth">{p.name}</td>
                    <td className="font-mono text-[11px] text-navy-400">{p.sku}</td>
                    <td className="tnum text-center">{p.stock}</td>
                    <td className="pr-4 text-right text-[11px] font-semibold text-danger-600">
                      {p.stockStatus === "OUT_OF_STOCK" ? "Out of stock" : "Low stock"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!loading && lowStock.length === 0 && <p className="py-8 text-center text-[12px] text-fc-smoke">All stock levels healthy.</p>}
          </div>
        </Panel>
      )}

      {type === "deliveries" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Panel title="Delivery pipeline" hint="Orders out for delivery or delivered">
            {statusDistribution.length === 0 ? (
              <p className="py-16 text-center text-[12px] text-fc-smoke">No deliveries in this window.</p>
            ) : (
              <DonutChart data={statusDistribution} size={220} className="mt-2" />
            )}
          </Panel>
          <Panel title="Delivery load by rider" hint="Assigned orders in this window">
            <BarChart
              data={Object.entries(
                scopedOrders.reduce<Record<string, number>>((acc, o) => {
                  const key = o.riderName || "Unassigned"
                  acc[key] = (acc[key] ?? 0) + 1
                  return acc
                }, {})
              ).map(([label, value]) => ({ label, value }))}
              horizontal
              color="#3A6670"
            />
          </Panel>
        </div>
      )}

      <p className="flex items-center gap-1.5 text-[10px] text-navy-400">
        <Package className="h-3 w-3" /> Exports include only the report currently on screen.
      </p>
    </div>
  )
}
