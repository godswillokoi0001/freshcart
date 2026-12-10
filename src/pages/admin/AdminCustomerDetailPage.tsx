import * as React from "react"
import { Link, useParams, useNavigate } from "react-router-dom"
import { ChevronLeft, Package, Loader2 } from "lucide-react"
import { Button } from "@components/ui/Button"
import { Badge } from "@components/ui/Badge"
import { useOrders } from "@context/OrdersContext"
import { useApi } from "@services/api"
import { formatNaira, formatDate } from "@lib/format"
import { OrderStatusBadge } from "@components/shared/StatusBadges"

export function AdminCustomerDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { adminApi } = useApi()
  const { orders: allOrders } = useOrders()
  const [customer, setCustomer] = React.useState<any>(null)
  const [loading, setLoading] = React.useState(true)

  React.useEffect(() => {
    let cancelled = false
    adminApi
      .getCustomers()
      .then((rows) => {
        if (!cancelled) setCustomer((rows || []).find((c) => c.id === id) || null)
      })
      .catch((err) => console.warn("Customer detail fetch failed:", err))
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [adminApi, id])

  const orders = allOrders.filter((o) => o.customerId === id || o.customerName === customer?.name).slice(0, 10)

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-20 text-[12px] text-fc-smoke">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading customer…
      </div>
    )
  }

  if (!customer) {
    return (
      <div className="py-16 text-center">
        <h1 className="text-[18px] font-bold text-fc-earth">Customer not found</h1>
        <p className="mt-1 text-[12px] text-fc-smoke">This account may have been removed.</p>
        <Button variant="outline" className="mt-4" onClick={() => navigate("/admin/customers")}>
          <ChevronLeft className="h-4 w-4" /> Back to customers
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate("/admin/customers")} aria-label="Back">
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <div className="min-w-0">
          <h1 className="truncate text-[20px] font-bold tracking-tight text-fc-earth">{customer.name}</h1>
          <p className="text-[12px] text-fc-smoke">{customer.email}{customer.phone ? ` · ${customer.phone}` : ""}</p>
        </div>
        <div className="ml-auto">
          <Badge variant={customer.status === "ACTIVE" ? "success" : customer.status === "SUSPENDED" ? "destructive" : "default"}>
            {(customer.status || "ACTIVE").toLowerCase()}
          </Badge>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[2fr_1fr]">
        <section className="border border-fc-cream-200 bg-white">
          <div className="border-b border-fc-cream-200 px-4 py-3.5 sm:px-5">
            <h2 className="text-[13px] font-bold text-fc-earth">Recent orders</h2>
            <p className="mt-0.5 text-[10px] text-fc-smoke">Newest first</p>
          </div>
          {orders.length === 0 ? (
            <p className="px-4 py-10 text-center text-[12px] text-fc-smoke">No orders recorded for this customer.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="data-table min-w-[520px]">
                <thead>
                  <tr>
                    <th className="pl-4 sm:pl-5">Order</th>
                    <th>Placed</th>
                    <th>Status</th>
                    <th className="pr-4 text-right sm:pr-5">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((o) => (
                    <tr key={o.id}>
                      <td className="pl-4 sm:pl-5">
                        <Link to={`/staff/orders/${o.id}`} className="inline-flex items-center gap-2 font-semibold text-fc-earth hover:text-fc-market">
                          <Package className="h-3.5 w-3.5 text-navy-400" /> #{o.orderNumber}
                        </Link>
                      </td>
                      <td className="whitespace-nowrap text-[11px] text-navy-400">{formatDate(o.createdAt)}</td>
                      <td><OrderStatusBadge status={o.status} /></td>
                      <td className="tnum pr-4 text-right font-semibold text-fc-earth sm:pr-5">{formatNaira(o.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          <section className="border border-fc-cream-200 bg-white p-5">
            <h2 className="text-[13px] font-bold text-fc-earth">Profile</h2>
            <dl className="mt-3 divide-y divide-navy-100 text-[12px]">
              {[
                { label: "Name", value: customer.name },
                { label: "Email", value: customer.email },
                { label: "Phone", value: customer.phone || "—" },
                { label: "Joined", value: formatDate(customer.joinedAt) },
                { label: "Last order", value: customer.lastOrderAt ? formatDate(customer.lastOrderAt) : "Never" },
              ].map((row) => (
                <div key={row.label} className="flex items-baseline justify-between gap-4 py-2.5">
                  <dt className="text-navy-500">{row.label}</dt>
                  <dd className="truncate text-right font-semibold text-fc-earth">{row.value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="border border-fc-cream-200 bg-white p-5">
            <h2 className="text-[13px] font-bold text-fc-earth">Summary</h2>
            <dl className="mt-3 space-y-2.5 text-[12px]">
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-navy-500">Total orders</dt>
                <dd className="tnum font-bold text-fc-earth">{customer.ordersCount ?? 0}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-navy-500">Total spent</dt>
                <dd className="tnum font-bold text-fc-earth">{formatNaira(customer.totalSpent ?? 0)}</dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
    </div>
  )
}
