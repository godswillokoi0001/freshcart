import * as React from "react"
import { Link } from "react-router-dom"
import { Search, Truck, MapPin, CheckCircle2, Package, Loader2 } from "lucide-react"
import { useToast } from "@context/ToastContext"
import { Button } from "@components/ui/Button"
import { Input } from "@components/ui/Input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@components/ui/Select"
import { Badge } from "@components/ui/Badge"
import { useOrders } from "@context/OrdersContext"
import { useApi } from "@services/api"
import { OrderStatusBadge, RiderStatusBadge } from "@components/shared/StatusBadges"
import { formatNaira } from "@lib/format"

const filters = ["all", "unassigned", "active", "delivered"] as const

export function AdminDeliveriesPage() {
  const { success, error } = useToast()
  const { orders, assignRider } = useOrders()
  const { adminApi } = useApi()
  const [riders, setRiders] = React.useState<any[]>([])
  const [loading, setLoading] = React.useState(true)
  const [filter, setFilter] = React.useState<typeof filters[number]>("all")
  const [search, setSearch] = React.useState("")
  const [assigningId, setAssigningId] = React.useState<string | null>(null)
  const [chosenRider, setChosenRider] = React.useState("")

  React.useEffect(() => {
    let cancelled = false
    adminApi
      .getRiders()
      .then((rows) => {
        if (!cancelled) setRiders(rows || [])
      })
      .catch((err) => console.warn("Rider roster fetch failed:", err))
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [adminApi])

  const unassigned = orders.filter((o) => !o.riderName && o.status !== "DELIVERED" && o.status !== "CANCELLED")
  const active = orders.filter((o) => o.riderName && o.status !== "DELIVERED" && o.status !== "CANCELLED")
  const delivered = orders.filter((o) => o.status === "DELIVERED")

  const list = filter === "unassigned" ? unassigned : filter === "active" ? active : filter === "delivered" ? delivered : orders

  const filtered = list
    .filter((o) => {
      if (!search) return true
      const q = search.toLowerCase()
      return o.orderNumber.toLowerCase().includes(q) || o.customerName.toLowerCase().includes(q)
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())

  const handleAssign = async (orderId: string) => {
    const rider = riders.find((r) => r.id === chosenRider)
    if (!rider) {
      error("Select a rider", "Choose an available rider first.")
      return
    }
    try {
      await assignRider(orderId, rider.id, rider.name)
    } catch (err: any) {
      error("Could not assign", err.message || "Please try again.")
    }
  }

  const RiderRail = ({ items, empty }: { items: any[]; empty: string }) => (
    <div className="border border-fc-cream-200 bg-white">
      {items.length === 0 ? (
        <p className="px-4 py-8 text-center text-[12px] text-fc-smoke">{empty}</p>
      ) : (
        <ul className="divide-y divide-navy-100">
          {items.slice(0, 6).map((o) => (
            <li key={o.id} className="px-4 py-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[12px] font-bold text-fc-earth">#{o.orderNumber}</p>
                  <p className="truncate text-[11px] text-fc-smoke">
                    {o.customerName} · {o.address?.city}
                  </p>
                </div>
                <OrderStatusBadge status={o.status} />
              </div>
              {assigningId === o.id ? (
                <div className="mt-2.5 flex gap-2">
                  <Select value={chosenRider} onValueChange={setChosenRider}>
                    <SelectTrigger className="h-9 flex-1"><SelectValue placeholder="Choose rider" /></SelectTrigger>
                    <SelectContent>
                      {riders.map((r) => (
                        <SelectItem key={r.id} value={r.id}>{r.name}{r.vehicle ? ` · ${r.vehicle}` : ""}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button size="sm" onClick={() => handleAssign(o.id)}>Assign</Button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setAssigningId(o.id)
                    setChosenRider(riders[0]?.id || "")
                  }}
                  className="mt-2 text-[11px] font-bold uppercase tracking-[0.06em] text-fc-leaf hover:underline"
                >
                  {o.riderName ? "Reassign rider" : "Assign rider"}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <p className="text-[13px] font-semibold text-fc-earth">
          {filtered.length} deliver{filtered.length !== 1 ? "ies" : "y"}
          <span className="ml-2 text-[11px] font-normal text-fc-smoke">
            {unassigned.length} unassigned · {active.length} active
          </span>
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-navy-400" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search order # or customer…" className="h-10 pl-9" aria-label="Search deliveries" />
          </div>
          <Select value={filter} onValueChange={(v) => setFilter(v as typeof filter)}>
            <SelectTrigger className="w-full sm:w-40"><SelectValue placeholder="View" /></SelectTrigger>
            <SelectContent>
              {filters.map((f) => (
                <SelectItem key={f} value={f}>{f === "all" ? "All deliveries" : f.charAt(0).toUpperCase() + f.slice(1)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[2fr_1fr] lg:items-start">
        <div className="border border-fc-cream-200 bg-white">
          <div className="overflow-x-auto">
            <table className="data-table min-w-[640px]">
              <thead>
                <tr>
                  <th className="pl-5">Order</th>
                  <th>Customer</th>
                  <th>Area</th>
                  <th>Rider</th>
                  <th>Status</th>
                  <th className="pr-5 text-right">Fee</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((o) => (
                  <tr key={o.id}>
                    <td className="pl-5">
                      <Link to={`/staff/orders/${o.id}`} className="font-semibold text-fc-earth hover:text-fc-market">
                        #{o.orderNumber}
                      </Link>
                    </td>
                    <td className="max-w-[160px] truncate">{o.customerName}</td>
                    <td className="text-navy-500">{o.address?.city || "—"}</td>
                    <td className="text-navy-500">
                      {o.riderName || <span className="text-[11px] font-semibold text-warning-700">Unassigned</span>}
                    </td>
                    <td><OrderStatusBadge status={o.status} /></td>
                    <td className="tnum pr-5 text-right font-semibold text-fc-earth">{formatNaira(o.deliveryFee)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {loading && (
              <p className="flex items-center justify-center gap-2 py-10 text-[12px] text-fc-smoke">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading dispatch board…
              </p>
            )}
            {!loading && filtered.length === 0 && (
              <p className="py-10 text-center text-[12px] text-fc-smoke">No deliveries in this view.</p>
            )}
          </div>
        </div>

        <div className="space-y-5">
          <section className="border border-fc-cream-200 bg-white">
            <div className="flex items-center justify-between border-b border-fc-cream-200 px-4 py-3.5">
              <div>
                <h2 className="text-[13px] font-bold text-fc-earth">Needs a rider</h2>
                <p className="mt-0.5 text-[10px] text-fc-smoke">{unassigned.length} orders waiting</p>
              </div>
              <Truck className="h-4 w-4 text-navy-300" />
            </div>
            <div className="p-4">
              <div className="mb-3 flex items-center gap-1.5 text-[11px] text-fc-smoke">
                <MapPin className="h-3 w-3" /> Deliveries across Owerri, Imo State
              </div>
              {filtered.length === 0 && unassigned.length === 0 ? (
                <p className="py-4 text-center text-[12px] text-fc-smoke">Every order has a rider.</p>
              ) : (
                <ul className="divide-y divide-navy-100">
                  {unassigned.slice(0, 4).map((o) => (
                    <li key={o.id} className="py-2.5">
                      <p className="text-[12px] font-semibold text-fc-earth">#{o.orderNumber}</p>
                      <p className="text-[11px] text-fc-smoke">{o.customerName} · {o.items.length} items</p>
                    </li>
                  ))}
                  {unassigned.length === 0 && <li className="py-3 text-center text-[12px] text-fc-smoke">Nothing waiting.</li>}
                </ul>
              )}
            </div>
          </section>

          <section className="border border-fc-cream-200 bg-white">
            <div className="border-b border-fc-cream-200 px-4 py-3.5">
              <h2 className="text-[13px] font-bold text-fc-earth">Rider roster</h2>
              <p className="mt-0.5 text-[10px] text-fc-smoke">{riders.length} registered riders</p>
            </div>
            <div className="p-4">
              {riders.length === 0 ? (
                <p className="py-3 text-center text-[12px] text-fc-smoke">No riders registered.</p>
              ) : (
                <ul className="space-y-2">
                  {riders.map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-2 border border-navy-100 px-3 py-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center bg-fc-cream text-[10px] font-bold text-fc-earth">
                          {(r.name || "?").split(" ").map((n: string) => n[0]).join("").slice(0, 2)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-[12px] font-semibold text-fc-earth">{r.name}</p>
                          <p className="truncate text-[10px] text-fc-smoke">{r.vehicle || "—"}</p>
                        </div>
                      </div>
                      <RiderStatusBadge status={r.status} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <section className="border border-fc-cream-200 bg-white">
            <div className="border-b border-fc-cream-200 px-4 py-3.5">
              <h2 className="text-[13px] font-bold text-fc-earth">Completed</h2>
              <p className="mt-0.5 text-[10px] text-fc-smoke">{delivered.length} delivered</p>
            </div>
            <div className="p-4">
              <RiderRail items={delivered} empty="No completed deliveries yet." />
            </div>
          </section>
        </div>
      </div>

      <div className="flex items-center gap-2 text-[11px] text-fc-smoke">
        <Package className="h-3.5 w-3.5" /> Assignment updates the order and notifies the rider.
        <span className="ml-auto inline-flex items-center gap-1 text-fc-leaf">
          <CheckCircle2 className="h-3.5 w-3.5" /> Live
        </span>
      </div>
    </div>
  )
}
