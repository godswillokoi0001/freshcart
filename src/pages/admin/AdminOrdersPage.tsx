import * as React from "react"
import { Link } from "react-router-dom"
import { Search, ChevronRight, Loader2 } from "lucide-react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@components/ui/Select"
import { Input } from "@components/ui/Input"
import { useOrders } from "@context/OrdersContext"
import { formatNaira, formatDate } from "@lib/format"
import { OrderStatusBadge, PaymentStatusBadge } from "@components/shared/StatusBadges"

const statuses = ["all", "PENDING", "CONFIRMED", "PREPARING", "PACKED", "READY_FOR_PICKUP", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"] as const
const paymentStatuses = ["all", "PAID", "UNPAID", "PENDING", "REFUNDED"] as const

export function AdminOrdersPage() {
  const { orders } = useOrders()
  const [statusFilter, setStatusFilter] = React.useState<typeof statuses[number]>("all")
  const [paymentFilter, setPaymentFilter] = React.useState<typeof paymentStatuses[number]>("all")
  const [search, setSearch] = React.useState("")

  const filtered = React.useMemo(() => {
    let list = [...orders]
    if (search) {
      const q = search.toLowerCase()
      list = list.filter((o) => o.orderNumber.toLowerCase().includes(q) || o.customerName.toLowerCase().includes(q))
    }
    if (statusFilter !== "all") list = list.filter((o) => o.status === statusFilter)
    if (paymentFilter !== "all") list = list.filter((o) => o.paymentStatus === paymentFilter)
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  }, [orders, search, statusFilter, paymentFilter])

  const gross = filtered.reduce((sum, o) => sum + Number(o.total || 0), 0)

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <p className="text-[13px] font-semibold text-fc-earth">
            {filtered.length} order{filtered.length !== 1 ? "s" : ""}
          </p>
          <p className="tnum text-[11px] text-fc-smoke">Gross value {formatNaira(gross)}</p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-navy-400" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search order or customer" className="h-10 pl-9" aria-label="Search orders" />
          </div>
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}>
            <SelectTrigger className="w-full sm:w-[168px]"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              {statuses.map((s) => (
                <SelectItem key={s} value={s}>{s === "all" ? "All statuses" : s.replace(/_/g, " ").toLowerCase()}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={paymentFilter} onValueChange={(v) => setPaymentFilter(v as typeof paymentFilter)}>
            <SelectTrigger className="w-full sm:w-[140px]"><SelectValue placeholder="Payment" /></SelectTrigger>
            <SelectContent>
              {paymentStatuses.map((s) => <SelectItem key={s} value={s}>{s === "all" ? "Any payment" : s.toLowerCase()}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Mobile list */}
      <div className="block space-y-2.5 sm:hidden">
        {filtered.map((o) => (
          <Link key={o.id} to={`/staff/orders/${o.id}`} className="block border border-fc-cream-200 bg-white p-4 transition-colors hover:border-navy-300">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-bold text-fc-earth">#{o.orderNumber}</span>
              <span className="tnum text-[13px] font-bold text-fc-earth">{formatNaira(o.total)}</span>
            </div>
            <p className="mt-0.5 truncate text-[11px] text-fc-smoke">{o.customerName} · {o.items.length} items</p>
            <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-navy-100 pt-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <OrderStatusBadge status={o.status} />
                <PaymentStatusBadge status={o.paymentStatus} />
              </div>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-navy-300" />
            </div>
          </Link>
        ))}
        {filtered.length === 0 && (
          <p className="border border-fc-cream-200 bg-white py-10 text-center text-[12px] text-fc-smoke">No orders match these filters.</p>
        )}
      </div>

      {/* Desktop table */}
      <div className="hidden border border-fc-cream-200 bg-white sm:block">
        <div className="overflow-x-auto">
          <table className="data-table min-w-[760px]">
            <thead>
              <tr>
                <th className="pl-5">Order</th>
                <th>Customer</th>
                <th className="text-center">Items</th>
                <th className="text-right">Amount</th>
                <th>Payment</th>
                <th>Status</th>
                <th>Placed</th>
                <th className="pr-5 text-right">Open</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((o) => (
                <tr key={o.id}>
                  <td className="pl-5">
                    <Link to={`/staff/orders/${o.id}`} className="font-semibold text-fc-earth hover:text-fc-market">#{o.orderNumber}</Link>
                  </td>
                  <td className="max-w-[180px] truncate">{o.customerName}</td>
                  <td className="tnum text-center text-navy-500">{o.items.length}</td>
                  <td className="tnum text-right font-semibold text-fc-earth">{formatNaira(o.total)}</td>
                  <td><PaymentStatusBadge status={o.paymentStatus} /></td>
                  <td><OrderStatusBadge status={o.status} /></td>
                  <td className="whitespace-nowrap text-[11px] text-navy-400">{formatDate(o.createdAt)}</td>
                  <td className="pr-5 text-right">
                    <Link to={`/staff/orders/${o.id}`} className="text-[11px] font-semibold text-fc-leaf hover:underline">View</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <p className="py-10 text-center text-[12px] text-fc-smoke">No orders match these filters.</p>
          )}
        </div>
      </div>
    </div>
  )
}
