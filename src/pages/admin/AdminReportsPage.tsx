import * as React from "react"
import { Download } from "lucide-react"
import { Button } from "@components/ui/Button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@components/ui/Select"
import { LineChart, BarChart, DonutChart } from "@components/shared/Charts"
import { StatCard } from "@components/shared/StatCard"
import { formatNaira } from "@lib/format"
import { DollarSign, ShoppingBag, Users, Package, TrendingUp } from "lucide-react"
import { useApi } from "@services/api"

const periods = ["7d", "30d", "90d", "1y"] as const
const reportTypes = ["revenue", "orders", "products", "customers", "inventory", "deliveries"] as const

const palette = ["#2C5A3A", "#B23A14", "#D9A648", "#3A6670", "#8A7B66", "#204328"]
const periodDays: Record<typeof periods[number], number> = { "7d": 7, "30d": 30, "90d": 90, "1y": 365 }

function sliceSeries<T>(data: T[], period: typeof periods[number]) {
  const days = periodDays[period]
  if (days >= data.length) return data
  return data.slice(-days)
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
  const { analyticsApi, productApi, adminApi } = useApi()
  const [revenueData, setRevenueData] = React.useState<any[]>([])
  const [ordersData, setOrdersData] = React.useState<any[]>([])
  const [topProductsData, setTopProductsData] = React.useState<any[]>([])
  const [statusDistributionData, setStatusDistributionData] = React.useState<any[]>([])
  const [categoryRevenueData, setCategoryRevenueData] = React.useState<any[]>([])
  const [customerGrowthData, setCustomerGrowthData] = React.useState<any[]>([])
  const [lowStock, setLowStock] = React.useState<any[]>([])

  React.useEffect(() => {
    let cancelled = false
    const init = async () => {
      const results = await Promise.allSettled([
        analyticsApi.getRevenue(),
        analyticsApi.getOrders(),
        adminApi.getDashboard(),
        analyticsApi.getStatusDistribution(),
        analyticsApi.getCategoryRevenue(),
        analyticsApi.getCustomerGrowth(),
        productApi.list({ status: "ALL", limit: 200 }),
      ])
      if (cancelled) return
      const [revRes, ordRes, dashRes, statRes, catRes, custRes, prodRes] = results
      if (revRes.status === "fulfilled") setRevenueData((revRes.value as any).data || [])
      if (ordRes.status === "fulfilled") setOrdersData((ordRes.value as any).data || [])
      if (dashRes.status === "fulfilled") {
        setTopProductsData(((dashRes.value as any).topProducts || []).map((p: any) => ({
          name: p.name,
          category: p.categoryName || p.brand || "—",
          unitsSold: p.totalSold || 0,
          revenue: Number(p.price || 0) * Number(p.totalSold || 0),
        })))
      }
      if (statRes.status === "fulfilled") setStatusDistributionData((statRes.value as any).data || [])
      if (catRes.status === "fulfilled") setCategoryRevenueData((catRes.value as any).data || [])
      if (custRes.status === "fulfilled") setCustomerGrowthData((custRes.value as any).data || [])
      if (prodRes.status === "fulfilled") {
        const list = (prodRes.value as any).products || []
        setLowStock(list.filter((p: any) => p.stockStatus === "LOW_STOCK" || p.stockStatus === "OUT_OF_STOCK"))
      }
    }
    init()
    return () => {
      cancelled = true
    }
  }, [analyticsApi, productApi, adminApi])

  const [period, setPeriod] = React.useState<typeof periods[number]>("30d")
  const [type, setType] = React.useState<typeof reportTypes[number]>("revenue")

  const revenue = revenueData
  const orders = ordersData
  const totalRevenue = revenue.reduce((s, d) => s + (d.value || d.revenue || 0), 0)
  const totalOrders = orders.reduce((s, d) => s + (d.value || 0), 0)
  const averageOrder = totalOrders ? totalRevenue / totalOrders : 0
  const newCustomers = customerGrowthData.reduce((s, d) => s + (d.value || 0), 0)
  const lowStockProducts = lowStock

  const exportCurrent = () => {
    if (type === "products") {
      downloadCsv("top-products", [["Product", "Category", "Units", "Revenue"], ...topProductsData.map((p) => [p.name, p.category || p.categoryName, p.unitsSold || 0, p.revenue || 0])])
    } else if (type === "customers") {
      downloadCsv("customer-growth", [["Month", "New customers"], ...customerGrowthData.map((d) => [d.label, d.value])])
    } else if (type === "inventory") {
      downloadCsv("inventory-alerts", [["Product", "SKU", "Stock", "Status"], ...lowStockProducts.map((p) => [p.name, p.sku, p.stock, p.stockStatus])])
    } else if (type === "orders" || type === "deliveries") {
      downloadCsv("orders-trend", [["Period", "Orders"], ...orders.map((d) => [d.label, d.value])])
    } else {
      downloadCsv("revenue-trend", [["Period", "Revenue"], ...revenue.map((d) => [d.label, d.value])])
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-baseline gap-x-4">
          <p className="text-[13px] font-semibold text-fc-earth">Business analytics</p>
          <p className="text-[11px] text-fc-smoke">Figures from recorded trading data</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={period} onValueChange={(v) => setPeriod(v as typeof period)}>
            <SelectTrigger className="w-[140px]"><SelectValue placeholder="Period" /></SelectTrigger>
            <SelectContent>
              {periods.map((p) => (
                <SelectItem key={p} value={p}>
                  {p === "7d" ? "Last 7 days" : p === "30d" ? "Last 30 days" : p === "90d" ? "Last 90 days" : "Last year"}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={type} onValueChange={(v) => setType(v as typeof type)}>
            <SelectTrigger className="w-[150px]"><SelectValue placeholder="Report" /></SelectTrigger>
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
        <StatCard label="Revenue" value={formatNaira(totalRevenue)} icon={DollarSign} accent="fresh" hint={`${period} window`} />
        <StatCard label="Orders" value={totalOrders.toLocaleString()} icon={ShoppingBag} accent="navy" hint={`${period} window`} />
        <StatCard label="Average order" value={formatNaira(averageOrder)} icon={TrendingUp} accent="info" hint="revenue ÷ orders" />
        <StatCard label="New customers" value={newCustomers.toLocaleString()} icon={Users} accent="warning" hint="six-month total" />
      </div>

      {type === "revenue" && (
        <>
          <section className="border border-fc-cream-200 bg-white p-4 sm:p-5">
            <h2 className="text-[13px] font-bold text-fc-earth">Revenue trend</h2>
            <LineChart data={revenue} height={300} className="mt-4" stroke="#2C5A3A" />
          </section>
          <div className="grid gap-5 lg:grid-cols-2">
            <section className="border border-fc-cream-200 bg-white p-4 sm:p-5">
              <h2 className="text-[13px] font-bold text-fc-earth">Revenue by category</h2>
              {categoryRevenueData.length > 0 ? (
                <DonutChart
                  data={categoryRevenueData.map((c, i) => ({ ...c, color: palette[i % palette.length] }))}
                  size={220}
                  className="mt-4"
                />
              ) : (
                <p className="py-12 text-center text-[12px] text-fc-smoke">No category sales recorded yet.</p>
              )}
            </section>
            <section className="border border-fc-cream-200 bg-white p-4 sm:p-5">
              <h2 className="text-[13px] font-bold text-fc-earth">Customer growth</h2>
              {customerGrowthData.length > 0 ? (
                <BarChart data={customerGrowthData} horizontal color="#2C5A3A" className="mt-4" />
              ) : (
                <p className="py-12 text-center text-[12px] text-fc-smoke">No customer sign-ups recorded yet.</p>
              )}
            </section>
          </div>
        </>
      )}

      {type === "orders" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="border border-fc-cream-200 bg-white p-4 sm:p-5">
            <h2 className="text-[13px] font-bold text-fc-earth">Order volume</h2>
            <LineChart data={orders} height={300} className="mt-4" stroke="#B23A14" />
          </section>
          <section className="border border-fc-cream-200 bg-white p-4 sm:p-5">
            <h2 className="text-[13px] font-bold text-fc-earth">Status distribution</h2>
            <DonutChart data={statusDistributionData} size={220} className="mt-4" />
          </section>
        </div>
      )}

      {type === "products" && (
        <section className="border border-fc-cream-200 bg-white">
          <div className="border-b border-fc-cream-200 px-4 py-3.5">
            <h2 className="text-[13px] font-bold text-fc-earth">Top products by revenue</h2>
          </div>
          <ul className="divide-y divide-navy-100">
            {topProductsData.map((p, i) => (
              <li key={p.name} className="flex items-center gap-4 px-4 py-3.5">
                <span className="tnum w-5 shrink-0 text-[11px] font-semibold text-navy-300">{String(i + 1).padStart(2, "0")}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold text-fc-earth">{p.name}</p>
                  <p className="text-[11px] text-fc-smoke">{p.category} · {p.unitsSold.toLocaleString()} units</p>
                </div>
                <span className="tnum shrink-0 text-[13px] font-bold text-fc-earth">{formatNaira(p.revenue)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {type === "customers" && (
        <section className="border border-fc-cream-200 bg-white p-4 sm:p-5">
          <h2 className="text-[13px] font-bold text-fc-earth">Customer growth</h2>
          <BarChart data={customerGrowthData} horizontal color="#2C5A3A" className="mt-4" />
        </section>
      )}

      {type === "inventory" && (
        <section className="border border-fc-cream-200 bg-white">
          <div className="flex items-center justify-between border-b border-fc-cream-200 px-4 py-3.5">
            <h2 className="text-[13px] font-bold text-fc-earth">Stock requiring attention</h2>
            <span className="tnum text-[11px] text-navy-400">{lowStock.length} items</span>
          </div>
          <div className="overflow-x-auto">
            <table className="data-table min-w-[520px]">
              <thead>
                <tr><th className="pl-4">Product</th><th>SKU</th><th className="text-center">Stock</th><th className="pr-4 text-right">Status</th></tr>
              </thead>
              <tbody>
                {lowStockProducts.map((p) => (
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
            {lowStock.length === 0 && <p className="py-8 text-center text-[12px] text-fc-smoke">All stock levels healthy.</p>}
          </div>
        </section>
      )}

      {type === "deliveries" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="border border-fc-cream-200 bg-white p-4 sm:p-5">
            <h2 className="text-[13px] font-bold text-fc-earth">Delivery pipeline</h2>
            <DonutChart data={statusDistributionData} size={220} className="mt-4" />
          </section>
          <section className="border border-fc-cream-200 bg-white p-4 sm:p-5">
            <h2 className="text-[13px] font-bold text-fc-earth">Order volume</h2>
            <LineChart data={orders} height={240} className="mt-4" stroke="#3A6670" />
          </section>
        </div>
      )}

      <p className="flex items-center gap-1.5 text-[10px] text-navy-400">
        <Package className="h-3 w-3" /> Exports include only the report currently on screen.
      </p>
    </div>
  )
}
