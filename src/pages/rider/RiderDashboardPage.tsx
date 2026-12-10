import { Link } from "react-router-dom"
import { Truck, CheckCircle2, Wallet, MapPin, ArrowRight, Navigation } from "lucide-react"
import { StatCard } from "@components/shared/StatCard"
import { useAuth } from "@context/AuthContext"
import { useOrders } from "@context/OrdersContext"
import { formatNaira } from "@lib/format"
import { OrderStatusBadge } from "@components/shared/StatusBadges"

export function RiderDashboardPage() {
  const { user } = useAuth()
  const { orders } = useOrders()

  const activeTrips = orders.filter(
    (o) => o.status === "OUT_FOR_DELIVERY" || o.status === "READY_FOR_PICKUP" || o.status === "PACKED"
  )
  const completedToday = orders.filter((o) => o.status === "DELIVERED")
  const earnedToday = completedToday.reduce((acc, o) => acc + (o.deliveryFee || 1500), 0)
  const averageFee = completedToday.length ? earnedToday / completedToday.length : 0

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Route desk</p>
          <h1 className="mt-1.5 text-[20px] font-bold tracking-tight text-fc-earth sm:text-[24px]">
            {user?.name || "Rider"}, your day at a glance.
          </h1>
          <p className="mt-1 text-[12px] text-navy-500">
            Active assignments, completed drops and today's delivery fees.
          </p>
        </div>
        <Link
          to="/rider/deliveries"
          className="inline-flex items-center gap-2 self-start bg-fc-earth px-4 py-2.5 text-[11px] font-bold uppercase tracking-[0.08em] text-fc-cream transition-colors hover:bg-fc-earth-800 sm:self-auto"
        >
          <Navigation className="h-3.5 w-3.5" /> Open route view
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Active trips" value={String(activeTrips.length)} icon={Truck} accent="info" hint="assigned to you" />
        <StatCard label="Completed" value={String(completedToday.length)} icon={CheckCircle2} accent="success" hint="today" />
        <StatCard label="Fees earned" value={formatNaira(earnedToday)} icon={Wallet} accent="fresh" hint="today" />
        <StatCard label="Average fee" value={formatNaira(averageFee)} icon={Wallet} accent="navy" hint="per drop" />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="border border-fc-cream-200 bg-white">
          <div className="flex items-center justify-between gap-3 border-b border-fc-cream-200 px-4 py-3.5">
            <div>
              <h2 className="text-[13px] font-bold tracking-tight text-fc-earth">Active assignments</h2>
              <p className="mt-0.5 text-[10px] text-fc-smoke">Pick up and deliver these next</p>
            </div>
            <span className="tnum text-[11px] font-bold text-navy-400">{activeTrips.length}</span>
          </div>
          {activeTrips.length === 0 ? (
            <p className="px-4 py-10 text-center text-[12px] text-fc-smoke">
              No active trips. You're ready for the next dispatch.
            </p>
          ) : (
            <ul className="divide-y divide-navy-100">
              {activeTrips.slice(0, 4).map((d) => (
                <li key={d.id}>
                  <Link to={`/rider/deliveries/${d.id}`} className="group block px-4 py-3.5 transition-colors hover:bg-navy-50/70">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[12px] font-bold text-fc-earth">#{d.orderNumber}</p>
                        <p className="mt-1 flex items-center gap-1 truncate text-[11px] text-fc-smoke">
                          <MapPin className="h-3 w-3 shrink-0 text-navy-400" />
                          {d.address?.line1 || "Owerri delivery"} · {d.address?.city}
                        </p>
                      </div>
                      <OrderStatusBadge status={d.status} />
                    </div>
                    <div className="mt-2.5 flex items-center justify-between">
                      <span className="tnum text-[11px] text-navy-500">{formatNaira(d.total)} order · {formatNaira(d.deliveryFee || 1500)} fee</span>
                      <ArrowRight className="h-3.5 w-3.5 text-navy-300 transition-transform group-hover:translate-x-0.5" />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="border border-fc-cream-200 bg-white">
          <div className="flex items-center justify-between gap-3 border-b border-fc-cream-200 px-4 py-3.5">
            <div>
              <h2 className="text-[13px] font-bold tracking-tight text-fc-earth">Completed today</h2>
              <p className="mt-0.5 text-[10px] text-fc-smoke">Signed-for deliveries</p>
            </div>
            <Link to="/rider/history" className="text-[11px] font-semibold text-fc-leaf hover:underline">History</Link>
          </div>
          {completedToday.length === 0 ? (
            <p className="px-4 py-10 text-center text-[12px] text-fc-smoke">No completed drops yet today.</p>
          ) : (
            <ul className="divide-y divide-navy-100">
              {completedToday.slice(0, 5).map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-fc-leaf" />
                    <div className="min-w-0">
                      <p className="truncate text-[12px] font-semibold text-fc-earth">#{d.orderNumber}</p>
                      <p className="text-[10px] text-fc-smoke">{d.address?.city || "Owerri"}</p>
                    </div>
                  </div>
                  <span className="tnum shrink-0 text-[11px] font-semibold text-fc-earth">{formatNaira(d.deliveryFee || 1500)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="border border-fc-cream-200 bg-white">
        <div className="border-b border-fc-cream-200 px-4 py-3.5">
          <h2 className="text-[13px] font-bold tracking-tight text-fc-earth">Payout summary</h2>
          <p className="mt-0.5 text-[10px] text-fc-smoke">Delivery fees recorded against your completed trips</p>
        </div>
        <dl className="grid grid-cols-2 divide-y divide-navy-100 sm:grid-cols-3 sm:divide-y-0 sm:divide-x">
          <div className="px-4 py-4">
            <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-fc-smoke">Trips</dt>
            <dd className="tnum mt-1.5 text-[19px] font-bold text-fc-earth">{completedToday.length}</dd>
          </div>
          <div className="px-4 py-4">
            <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-fc-smoke">Fees</dt>
            <dd className="tnum mt-1.5 text-[19px] font-bold text-fc-earth">{formatNaira(earnedToday)}</dd>
          </div>
          <div className="col-span-2 px-4 py-4 sm:col-span-1">
            <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-fc-smoke">Average</dt>
            <dd className="tnum mt-1.5 text-[19px] font-bold text-fc-earth">{formatNaira(averageFee)}</dd>
          </div>
        </dl>
      </section>
    </div>
  )
}
