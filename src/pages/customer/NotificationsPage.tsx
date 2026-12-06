import * as React from "react"
import { Link } from "react-router-dom"
import { Bell, AlertCircle, Package, Truck, User } from "lucide-react"
import { Button } from "@components/ui/Button"
import { EmptyState } from "@components/ui/EmptyState"
import { notifications } from "@data/orders"
import { useAuth } from "@context/AuthContext"
import { formatDateTime } from "@lib/format"
import { cn } from "@lib/utils"
import type { Notification } from "@app-types/index"

const iconMap: Record<string, React.ReactNode> = {
  ORDER: <Package className="h-4 w-4" />,
  DELIVERY: <Truck className="h-4 w-4" />,
  PROMO: <AlertCircle className="h-4 w-4" />,
  ACCOUNT: <User className="h-4 w-4" />,
}

export function NotificationsPage() {
  const { user } = useAuth()
  const [items, setItems] = React.useState<Notification[]>(notifications)
  const unread = items.filter((n) => !n.read).length

  if (!user) {
    return (
      <div className="container py-12">
        <h1 className="display text-fc-earth" style={{ fontSize: "2rem" }}>Notifications</h1>
        <EmptyState
          icon={Bell}
          title="Sign in to see notifications"
          description="Order updates, delivery alerts and offers will appear here."
          action={{ label: "Sign in", href: "/sign-in" }}
        />
      </div>
    )
  }

  return (
    <div className="container py-8 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-fc-cream-200 pb-5">
        <div>
          <nav className="mb-3 flex items-center gap-1.5 text-[11px] text-navy-500" aria-label="Breadcrumb">
            <Link to="/" className="hover:text-fc-earth">Home</Link>
            <span className="text-navy-300">/</span>
            <span className="font-semibold text-fc-earth">Notifications</span>
          </nav>
          <h1 className="display text-fc-earth" style={{ fontSize: "clamp(1.9rem, 3.4vw, 2.6rem)" }}>Notifications</h1>
          <p className="mt-1.5 text-[13px] text-fc-smoke">
            {unread > 0 ? `${unread} unread update${unread !== 1 ? "s" : ""}` : "You're all caught up"}
          </p>
        </div>
        {unread > 0 && (
          <Button variant="outline" size="sm" onClick={() => setItems(items.map((n) => ({ ...n, read: true })))}>
            Mark all as read
          </Button>
        )}
      </div>

      {items.length === 0 ? (
        <EmptyState icon={Bell} title="No notifications yet" description="Order updates and offers will appear here." />
      ) : (
        <ul className="mt-5 divide-y divide-navy-100 border-y border-fc-cream-200">
          {items.map((n) => (
            <li key={n.id}>
              <Link
                to={n.type === "ORDER" || n.type === "DELIVERY" ? "/orders" : "/account"}
                onClick={() => setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)))}
                className={cn(
                  "flex items-start gap-3.5 px-1 py-4 transition-colors hover:bg-navy-50/50",
                  !n.read && "bg-fc-leaf-50/40"
                )}
              >
                <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center", n.read ? "bg-fc-cream text-navy-500" : "bg-fc-leaf text-white")}>
                  {iconMap[n.type]}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-3">
                    <p className={cn("text-[13px]", n.read ? "font-semibold text-fc-earth" : "font-bold text-fc-earth")}>{n.title}</p>
                    <time className="shrink-0 text-[10px] text-navy-400">{formatDateTime(n.createdAt)}</time>
                  </div>
                  <p className="mt-1 text-[12px] leading-relaxed text-navy-600">{n.message}</p>
                </div>
                {!n.read && <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-fc-market" aria-label="Unread" />}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
