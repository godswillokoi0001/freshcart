import * as React from "react"
import { Link, useLocation } from "react-router-dom"
import { LayoutDashboard, ClipboardList, History, DollarSign, User, Power } from "lucide-react"
import { PortalShell, type PortalNavGroup } from "./PortalShell"
import { useOrders } from "@context/OrdersContext"
import { useToast } from "@context/ToastContext"
import { cn } from "@lib/utils"

const baseNav: PortalNavGroup[] = [
  {
    title: "Routes",
    items: [
      { to: "/rider", label: "Dashboard", icon: LayoutDashboard },
      { to: "/rider/deliveries", label: "Deliveries", icon: ClipboardList },
      { to: "/rider/history", label: "History", icon: History },
      { to: "/rider/earnings", label: "Earnings", icon: DollarSign },
      { to: "/rider/profile", label: "Profile", icon: User },
    ],
  },
]

export function RiderLayout() {
  const { orders } = useOrders()
  const { success, info } = useToast()
  const location = useLocation()
  const [isOnline, setIsOnline] = React.useState(true)

  const activeDeliveries = React.useMemo(
    () =>
      orders.filter(
        (o) =>
          o.status === "OUT_FOR_DELIVERY" ||
          o.status === "READY_FOR_PICKUP" ||
          o.status === "PACKED" ||
          (o.status === "PREPARING" && o.riderId)
      ).length,
    [orders]
  )

  const toggleOnline = () => {
    const next = !isOnline
    setIsOnline(next)
    if (next) success("You are online", "Available to receive dispatch and delivery orders.")
    else info("You are offline", "You will not receive new order assignments.")
  }

  const navGroups: PortalNavGroup[] = baseNav.map((g) => ({
    ...g,
    items: g.items.map((i) => (i.to === "/rider/deliveries" ? { ...i, badge: activeDeliveries } : i)),
  }))

  const dutyToggle = (
    <div
      className={cn(
        "border p-3 transition-colors",
        isOnline ? "border-fc-leaf-100 bg-fc-leaf-50" : "border-fc-cream-200 bg-fc-cream/60"
      )}
      style={{ borderRadius: 2 }}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.1em] text-fc-earth">
          <span className={cn("h-1.5 w-1.5 rounded-full", isOnline ? "bg-fc-leaf" : "bg-navy-400")} />
          {isOnline ? "On duty" : "Off duty"}
        </span>
        <button
          type="button"
          onClick={toggleOnline}
          className={cn(
            "flex items-center gap-1 px-2 py-1 text-[10px] font-bold transition-colors",
            isOnline
              ? "bg-fc-leaf text-white hover:bg-fc-leaf-700"
              : "bg-fc-earth text-fc-cream hover:bg-fc-earth-800"
          )}
          style={{ borderRadius: 1 }}
        >
          <Power className="h-3 w-3" />
          {isOnline ? "Go offline" : "Go online"}
        </button>
      </div>
      <p className="mt-1.5 text-[10px] leading-relaxed text-fc-smoke">
        {isOnline ? "Accepting route dispatches across Owerri." : "Break mode — no new assignments."}
      </p>
    </div>
  )

  const tabs = [
    { to: "/rider", label: "Home", icon: LayoutDashboard },
    { to: "/rider/deliveries", label: "Trips", icon: ClipboardList, badge: activeDeliveries },
    { to: "/rider/history", label: "History", icon: History },
    { to: "/rider/earnings", label: "Earnings", icon: DollarSign },
    { to: "/rider/profile", label: "Profile", icon: User },
  ]

  return (
    <>
      <PortalShell
        brandMark="FC"
        portalLabel="Rider Logistics"
        navGroups={navGroups}
        sidebarExtra={dutyToggle}
        contentClassName="max-w-6xl pb-24 lg:pb-8"
        headerActions={
          <button
            type="button"
            onClick={toggleOnline}
            className={cn(
              "inline-flex items-center gap-1.5 border px-2 py-1 text-[10px] font-bold uppercase tracking-[0.08em] transition-colors",
              isOnline
                ? "border-fc-leaf-100 bg-fc-leaf-50 text-fc-leaf-700"
                : "border-fc-cream-200 bg-fc-cream text-navy-600"
            )}
            style={{ borderRadius: 1 }}
          >
            <span className={cn("h-1.5 w-1.5 rounded-full", isOnline ? "bg-fc-leaf" : "bg-navy-400")} />
            {isOnline ? "Online" : "Offline"}
          </button>
        }
      />

      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-fc-cream-200 bg-fc-chalk/95 backdrop-blur lg:hidden"
        aria-label="Rider navigation"
      >
        <div className="grid h-[60px] grid-cols-5">
          {tabs.map((tab) => {
            const active =
              location.pathname === tab.to || (tab.to !== "/rider" && location.pathname.startsWith(tab.to))
            return (
              <Link
                key={tab.to}
                to={tab.to}
                className={cn(
                  "relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold",
                  active ? "text-fc-earth" : "text-navy-400"
                )}
              >
                <span className="relative">
                  <tab.icon className={cn("h-[18px] w-[18px]", active ? "text-fc-earth" : "text-navy-400")} strokeWidth={1.8} />
                  {tab.badge !== undefined && tab.badge > 0 && (
                    <span className="absolute -right-2 -top-1.5 flex h-3.5 min-w-3.5 items-center justify-center bg-fc-market px-1 text-[9px] font-bold text-white">
                      {tab.badge}
                    </span>
                  )}
                </span>
                {tab.label}
                {active && <span className="absolute inset-x-4 top-0 h-[2px] bg-fc-earth" />}
              </Link>
            )
          })}
        </div>
      </nav>
    </>
  )
}
