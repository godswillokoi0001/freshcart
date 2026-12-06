import * as React from "react"
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom"
import { Menu, X, LogOut, Store, ExternalLink, type LucideIcon } from "lucide-react"
import { useAuth } from "@context/AuthContext"
import { cn } from "@lib/utils"

export interface PortalNavItem {
  to: string
  label: string
  icon: LucideIcon
  badge?: number
}
export interface PortalNavGroup {
  title?: string
  items: PortalNavItem[]
}

interface PortalShellProps {
  /** Brand mark shown in the sidebar lockup (e.g. FC, SA) */
  brandMark: string
  /** Portal descriptor under the wordmark */
  portalLabel: string
  /** Sidebar navigation, optionally grouped with eyebrow headings */
  navGroups: PortalNavGroup[]
  /** "light" for operational surfaces, "ink" for the root admin surface */
  tone?: "light" | "ink"
  /** Extra node rendered under the brand in the sidebar (e.g. duty status) */
  sidebarExtra?: React.ReactNode
  /** Actions rendered in the header to the right */
  headerActions?: React.ReactNode
  /** Main content max width */
  contentClassName?: string
}

/**
 * PortalShell — one shell for admin, staff, rider and super-admin surfaces.
 * Shared geometry, typography and states keep every dashboard coherent.
 */
export function PortalShell({
  brandMark,
  portalLabel,
  navGroups,
  tone = "light",
  sidebarExtra,
  headerActions,
  contentClassName = "max-w-[1440px]",
}: PortalShellProps) {
  const { user, signOut } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = React.useState(false)
  const ink = tone === "ink"

  React.useEffect(() => setMobileOpen(false), [location.pathname])

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && mobileOpen) setMobileOpen(false)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [mobileOpen])

  const flatItems = navGroups.flatMap((g) => g.items)
  const current =
    flatItems.find((n) => location.pathname === n.to) ||
    flatItems
      .filter((n) => n.to !== flatItems[0]?.to && location.pathname.startsWith(n.to))
      .sort((a, b) => b.to.length - a.to.length)[0]

  const initials =
    user?.name
      ?.split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((n) => n[0])
      .join("")
      .toUpperCase() || brandMark

  const isActive = (to: string) => {
    if (location.pathname === to) return true
    const root = flatItems[0]?.to
    return to !== root && location.pathname.startsWith(to)
  }

  const handleSignOut = () => {
    signOut()
    navigate("/sign-in")
  }

  return (
    <div className={cn("flex h-screen w-full overflow-hidden", ink ? "bg-navy-950" : "bg-navy-50")}>
      {/* ── Sidebar ─────────────────────────────────────────────── */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-[268px] max-w-[82vw] shrink-0 border-r transition-transform duration-200 ease-out lg:static lg:translate-x-0",
          ink ? "border-navy-800 bg-navy-900" : "border-fc-cream-200 bg-fc-chalk",
          mobileOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full"
        )}
      >
        <div className="flex h-full flex-col">
          {/* Brand lockup */}
          <div className={cn("flex h-16 shrink-0 items-center justify-between border-b px-5", ink ? "border-navy-800" : "border-fc-cream-200")}>
            <Link to={flatItems[0]?.to ?? "/"} className="flex items-center gap-3">
              <span
                className={cn(
                  "flex h-8 w-8 items-center justify-center font-display text-[13px] font-bold italic",
                  ink ? "bg-white/10 text-white ring-1 ring-white/15" : "bg-fc-earth text-fc-cream"
                )}
                style={{ borderRadius: 1 }}
              >
                {brandMark}
              </span>
              <span className="flex flex-col leading-none">
                <span className={cn("text-[15px] font-bold tracking-tight", ink ? "text-white" : "text-fc-earth")}>
                  FreshCart
                </span>
                <span
                  className={cn(
                    "mt-1 text-[9px] font-bold uppercase tracking-[0.18em]",
                    ink ? "text-navy-400" : "text-fc-smoke"
                  )}
                >
                  {portalLabel}
                </span>
              </span>
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex h-8 w-8 items-center justify-center lg:hidden",
                ink ? "text-navy-400 hover:bg-white/5" : "text-navy-500 hover:bg-fc-cream"
              )}
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {sidebarExtra && <div className="px-3 pt-3">{sidebarExtra}</div>}

          {/* Navigation */}
          <nav className="flex-1 overflow-y-auto px-3 py-4">
            {navGroups.map((group, gi) => (
              <div key={group.title ?? gi} className={cn(gi > 0 && "mt-6")}>
                {group.title && (
                  <p
                    className={cn(
                      "mb-1.5 px-2.5 text-[9px] font-bold uppercase tracking-[0.16em]",
                      ink ? "text-navy-500" : "text-navy-400"
                    )}
                  >
                    {group.title}
                  </p>
                )}
                <ul className="space-y-0.5">
                  {group.items.map((item) => {
                    const active = isActive(item.to)
                    return (
                      <li key={item.to}>
                        <Link
                          to={item.to}
                          onClick={() => setMobileOpen(false)}
                          aria-current={active ? "page" : undefined}
                          className={cn(
                            "group relative flex min-h-[38px] items-center gap-2.5 px-2.5 py-2 text-[13px] font-medium transition-colors",
                            active
                              ? ink
                                ? "bg-white/[0.06] text-white"
                                : "bg-fc-cream text-fc-earth"
                              : ink
                                ? "text-navy-400 hover:bg-white/[0.04] hover:text-white"
                                : "text-navy-600 hover:bg-fc-cream/60 hover:text-fc-earth"
                          )}
                        >
                          <span
                            className={cn(
                              "absolute inset-y-1 left-0 w-[2px]",
                              active ? (ink ? "bg-fc-amber" : "bg-fc-leaf") : "bg-transparent"
                            )}
                          />
                          <item.icon
                            className={cn(
                              "h-[15px] w-[15px] shrink-0",
                              active
                                ? ink
                                  ? "text-fc-amber"
                                  : "text-fc-leaf"
                                : ink
                                  ? "text-navy-500 group-hover:text-navy-300"
                                  : "text-navy-400 group-hover:text-fc-earth"
                            )}
                            strokeWidth={1.8}
                          />
                          <span className="truncate">{item.label}</span>
                          {item.badge !== undefined && item.badge > 0 && (
                            <span
                              className={cn(
                                "ml-auto flex h-[18px] min-w-[18px] items-center justify-center px-1 text-[10px] font-bold",
                                ink ? "bg-fc-amber text-fc-earth" : "bg-fc-earth text-fc-cream"
                              )}
                              style={{ borderRadius: 1 }}
                            >
                              {item.badge}
                            </span>
                          )}
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              </div>
            ))}
          </nav>

          {/* Account footer */}
          <div className={cn("shrink-0 border-t p-3", ink ? "border-navy-800" : "border-fc-cream-200")}>
            <div className="flex items-center gap-2.5 px-1 py-1.5">
              <span
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center text-[11px] font-bold",
                  ink ? "bg-white/10 text-white" : "bg-fc-cream text-fc-earth"
                )}
                style={{ borderRadius: 1 }}
              >
                {initials}
              </span>
              <div className="min-w-0 flex-1">
                <p className={cn("truncate text-[12px] font-semibold", ink ? "text-white" : "text-fc-earth")}>
                  {user?.name || "Team member"}
                </p>
                <p className={cn("truncate text-[11px]", ink ? "text-navy-500" : "text-fc-smoke")}>{user?.email}</p>
              </div>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              <Link
                to="/"
                className={cn(
                  "flex items-center justify-center gap-1.5 border py-1.5 text-[11px] font-semibold transition-colors",
                  ink
                    ? "border-navy-700 text-navy-300 hover:border-navy-600 hover:text-white"
                    : "border-navy-200 text-navy-600 hover:border-fc-earth hover:text-fc-earth"
                )}
                style={{ borderRadius: 1 }}
              >
                <Store className="h-3 w-3" /> Store
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                className={cn(
                  "flex items-center justify-center gap-1.5 border py-1.5 text-[11px] font-semibold transition-colors",
                  ink
                    ? "border-navy-700 text-navy-300 hover:border-danger-500 hover:text-danger-300"
                    : "border-navy-200 text-navy-600 hover:border-danger-500 hover:text-danger-600"
                )}
                style={{ borderRadius: 1 }}
              >
                <LogOut className="h-3 w-3" /> Sign out
              </button>
            </div>
          </div>
        </div>
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-fc-earth/60 backdrop-blur-[2px] lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* ── Main ─────────────────────────────────────────────────── */}
      <div className="flex h-screen min-w-0 flex-1 flex-col overflow-hidden">
        <header
          className={cn(
            "sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b px-4 sm:px-6 lg:px-8",
            ink ? "border-navy-800 bg-navy-900" : "border-fc-cream-200 bg-fc-chalk/95 backdrop-blur"
          )}
        >
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className={cn(
                "flex h-9 w-9 items-center justify-center lg:hidden",
                ink ? "text-navy-300 hover:bg-white/5" : "text-fc-earth hover:bg-fc-cream"
              )}
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-baseline gap-2.5">
              <h1 className={cn("truncate text-[15px] font-bold tracking-tight sm:text-[17px]", ink ? "text-white" : "text-fc-earth")}>
                {current?.label ?? "Dashboard"}
              </h1>
              <span className={cn("hidden text-[11px] sm:inline", ink ? "text-navy-500" : "text-navy-400")}>
                / FreshCart {portalLabel}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {headerActions}
            <Link
              to="/"
              className={cn(
                "hidden items-center gap-1.5 border px-2.5 py-1.5 text-[11px] font-semibold transition-colors sm:inline-flex",
                ink
                  ? "border-navy-700 text-navy-300 hover:border-navy-500 hover:text-white"
                  : "border-navy-200 text-navy-600 hover:border-fc-earth hover:text-fc-earth"
              )}
              style={{ borderRadius: 1 }}
            >
              View store <ExternalLink className="h-2.5 w-2.5" />
            </Link>
            <div className={cn("hidden h-5 w-px sm:block", ink ? "bg-navy-800" : "bg-fc-cream-200")} />
            <span
              className={cn(
                "flex h-8 w-8 items-center justify-center text-[11px] font-bold",
                ink ? "bg-white/10 text-white" : "bg-fc-earth text-fc-cream"
              )}
              style={{ borderRadius: 1 }}
              title={user?.name}
            >
              {initials}
            </span>
          </div>
        </header>

        <main className={cn("flex-1 overflow-y-auto", ink ? "bg-navy-950" : "bg-navy-50")}>
          <div className={cn("mx-auto w-full px-4 py-5 sm:px-6 sm:py-7 lg:px-8", contentClassName)}>
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
