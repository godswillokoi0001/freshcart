import * as React from "react"
import { Link, NavLink, Outlet, useNavigate, useLocation } from "react-router-dom"
import {
  Search, ShoppingCart, Heart, User, Menu, LogOut, Package,
  Bell, LayoutDashboard, Home, Store, Tags, BadgePercent, ClipboardList, UserRound, ArrowRight,
} from "lucide-react"
import { Logo } from "@components/shared/Logo"
import { Button } from "@components/ui/Button"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@components/ui/DropdownMenu"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@components/ui/Sheet"
import { useCart } from "@context/CartContext"
import { useWishlist } from "@context/WishlistContext"
import { useAuth } from "@context/AuthContext"
import { useToast } from "@context/ToastContext"
import { categories } from "@data/categories"
import { cn } from "@lib/utils"

const primaryNav = [
  { to: "/shop", label: "Shop all" },
  { to: "/categories", label: "Aisles" },
  { to: "/deals", label: "Deals" },
  { to: "/orders", label: "Orders" },
]

const featuredAisles = categories.slice(0, 7)

/* ── Header ──────────────────────────────────────────────────────── */
function Header() {
  const [query, setQuery] = React.useState("")
  const [mobileOpen, setMobileOpen] = React.useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const { itemCount } = useCart()
  const { user, signIn, signOut } = useAuth()
  const { count: wishlistCount } = useWishlist()
  const { success } = useToast()

  React.useEffect(() => setMobileOpen(false), [location.pathname])

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault()
    navigate(query.trim() ? `/shop?q=${encodeURIComponent(query.trim())}` : "/shop")
  }

  return (
    <>
      {/* Announcement */}
      <div className="bg-fc-earth text-fc-cream">
        <div className="container flex h-9 items-center justify-center gap-2 text-[11px] font-medium tracking-[0.02em]">
          <span className="hidden h-1 w-1 rounded-full bg-fc-amber sm:block" />
          <span className="truncate">
            Free delivery on orders over <span className="font-bold">₦50,000</span> — order before 2 PM for same-day dispatch
          </span>
        </div>
      </div>

      <header className="sticky top-0 z-40 border-b border-fc-cream-200 bg-fc-chalk/95 backdrop-blur-md">
        <div className="container">
          <div className="flex h-[62px] items-center gap-3 sm:gap-5">
            {/* Mobile menu */}
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <button
                  type="button"
                  className="-ml-1 flex h-10 w-10 items-center justify-center text-fc-earth hover:bg-fc-cream lg:hidden"
                  aria-label="Open menu"
                >
                  <Menu className="h-5 w-5" />
                </button>
              </SheetTrigger>
              <SheetContent side="left" className="w-[86vw] max-w-[320px] p-0">
                <SheetHeader className="border-b border-fc-cream-200 px-5 py-4 text-left">
                  <SheetTitle><Logo /></SheetTitle>
                </SheetHeader>
                <nav className="flex-1 overflow-y-auto px-3 py-4">
                  {primaryNav.map((l) => (
                    <NavLink
                      key={l.to}
                      to={l.to}
                      end={l.to === "/"}
                      className={({ isActive }) =>
                        cn(
                          "flex min-h-[44px] items-center justify-between border-b border-fc-cream-200/70 px-2 text-[15px] font-semibold transition-colors",
                          isActive ? "text-fc-market" : "text-fc-earth hover:text-fc-market"
                        )
                      }
                    >
                      {l.label}
                      <ArrowRight className="h-3.5 w-3.5 text-navy-300" />
                    </NavLink>
                  ))}

                  <p className="eyebrow mt-6 px-2">Aisles</p>
                  <div className="mt-2">
                    {categories.slice(0, 10).map((c) => (
                      <Link
                        key={c.id}
                        to={`/categories/${c.slug}`}
                        className="flex min-h-[40px] items-center px-2 text-[13px] text-navy-600 transition-colors hover:text-fc-market"
                      >
                        {c.name}
                      </Link>
                    ))}
                  </div>

                  <div className="mt-6 border-t border-fc-cream-200 px-2 pt-4">
                    {user ? (
                      <div className="space-y-1">
                        <p className="text-[13px] font-semibold text-fc-earth">{user.name}</p>
                        <Link to="/account" className="block py-1.5 text-[13px] text-navy-600">My account</Link>
                        <Link to="/notifications" className="block py-1.5 text-[13px] text-navy-600">Notifications</Link>
                        <button
                          type="button"
                          onClick={() => { signOut(); success("Signed out", "See you soon!") }}
                          className="block py-1.5 text-[13px] font-semibold text-danger-600"
                        >
                          Sign out
                        </button>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <Link to="/sign-in" className="flex-1 border border-fc-earth py-2.5 text-center text-[13px] font-semibold">Sign in</Link>
                        <Link to="/sign-up" className="flex-1 bg-fc-earth py-2.5 text-center text-[13px] font-semibold text-fc-cream">Create account</Link>
                      </div>
                    )}
                  </div>
                </nav>
              </SheetContent>
            </Sheet>

            <Logo className="shrink-0" />

            {/* Search */}
            <form onSubmit={submitSearch} className="relative hidden flex-1 md:block" role="search">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search rice, palm oil, chicken, milk…"
                className="h-10 w-full border border-navy-300 bg-white pl-10 pr-24 text-[13px] text-fc-earth outline-none transition-colors placeholder:text-navy-400 hover:border-navy-400 focus:border-fc-earth focus:ring-1 focus:ring-fc-earth"
                aria-label="Search products"
              />
              <button
                type="submit"
                className="absolute right-1 top-1 h-8 bg-fc-earth px-4 text-[11px] font-bold uppercase tracking-[0.08em] text-fc-cream transition-colors hover:bg-fc-earth-800"
              >
                Search
              </button>
            </form>

            {/* Utilities */}
            <div className="ml-auto flex items-center gap-0.5 sm:gap-1">
              <Link
                to="/wishlist"
                className="relative hidden h-10 w-10 items-center justify-center text-fc-earth transition-colors hover:bg-fc-cream sm:flex"
                aria-label="Wishlist"
              >
                <Heart className="h-[19px] w-[19px]" strokeWidth={1.7} />
                {wishlistCount > 0 && (
                  <span className="tnum absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center bg-fc-market px-1 text-[9px] font-bold text-white">
                    {wishlistCount}
                  </span>
                )}
              </Link>

              <Link
                to="/cart"
                className="relative flex h-10 w-10 items-center justify-center text-fc-earth transition-colors hover:bg-fc-cream"
                aria-label="Cart"
              >
                <ShoppingCart className="h-[19px] w-[19px]" strokeWidth={1.7} />
                {itemCount > 0 && (
                  <span className="tnum absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center bg-fc-market px-1 text-[9px] font-bold text-white">
                    {itemCount}
                  </span>
                )}
              </Link>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="flex h-10 w-10 items-center justify-center text-fc-earth transition-colors hover:bg-fc-cream"
                    aria-label="Account menu"
                  >
                    <User className="h-[19px] w-[19px]" strokeWidth={1.7} />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-60">
                  {user && user.role === "customer" ? (
                    <>
                      <DropdownMenuLabel>
                        <p className="truncate text-[13px] font-bold text-fc-earth">{user.name}</p>
                        <p className="truncate text-[11px] font-normal text-fc-smoke">{user.email}</p>
                      </DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem asChild>
                        <Link to="/account"><User className="mr-2.5 h-3.5 w-3.5" /> My account</Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link to="/orders"><Package className="mr-2.5 h-3.5 w-3.5" /> My orders</Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link to="/notifications"><Bell className="mr-2.5 h-3.5 w-3.5" /> Notifications</Link>
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onClick={() => { signOut(); success("Signed out", "See you soon!") }}>
                        <LogOut className="mr-2.5 h-3.5 w-3.5" /> Sign out
                      </DropdownMenuItem>
                    </>
                  ) : (
                    <>
                      <DropdownMenuLabel>
                        <p className="text-[13px] font-bold text-fc-earth">Welcome to FreshCart</p>
                        <p className="text-[11px] font-normal text-fc-smoke">Order groceries in minutes</p>
                      </DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onClick={() => navigate("/sign-in")}>
                        <User className="mr-2.5 h-3.5 w-3.5" /> Sign in
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => navigate("/sign-up")}>
                        <UserRound className="mr-2.5 h-3.5 w-3.5" /> Create account
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuLabel className="text-[10px] font-bold uppercase tracking-[0.12em] text-navy-400">
                        Team portals
                      </DropdownMenuLabel>
                      <DropdownMenuItem onClick={() => signIn("staff")}>
                        <ClipboardList className="mr-2.5 h-3.5 w-3.5" /> Staff portal
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => signIn("rider")}>
                        <Home className="mr-2.5 h-3.5 w-3.5" /> Rider app
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => signIn("admin")}>
                        <LayoutDashboard className="mr-2.5 h-3.5 w-3.5" /> Admin dashboard
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => signIn("super-admin")}>
                        <Tags className="mr-2.5 h-3.5 w-3.5" /> Super admin
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          {/* Desktop category rail */}
          <div className="hidden items-center gap-6 border-t border-fc-cream-200/70 lg:flex">
            <nav className="flex items-center gap-5 py-2.5" aria-label="Primary">
              {primaryNav.map((l) => (
                <NavLink
                  key={l.to}
                  to={l.to}
                  className={({ isActive }) =>
                    cn(
                      "relative py-1 text-[12px] font-semibold tracking-[0.01em] transition-colors",
                      isActive ? "text-fc-earth" : "text-navy-500 hover:text-fc-earth"
                    )
                  }
                >
                  {l.label}
                </NavLink>
              ))}
              <span className="h-3.5 w-px bg-fc-cream-200" />
              {featuredAisles.map((c) => (
                <Link
                  key={c.id}
                  to={`/categories/${c.slug}`}
                  className="py-1 text-[12px] text-navy-500 transition-colors hover:text-fc-market"
                >
                  {c.name}
                </Link>
              ))}
            </nav>
            <Link
              to="/deals"
              className="ml-auto flex items-center gap-1.5 py-2.5 text-[11px] font-bold uppercase tracking-[0.1em] text-fc-market transition-colors hover:text-fc-market-600"
            >
              <BadgePercent className="h-3.5 w-3.5" /> Save up to 40%
            </Link>
          </div>

          {/* Mobile search */}
          <form onSubmit={submitSearch} className="relative pb-2.5 md:hidden" role="search">
            <Search className="pointer-events-none absolute left-3.5 top-[19px] h-4 w-4 -translate-y-1/2 text-navy-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search groceries…"
              className="h-10 w-full border border-navy-300 bg-white pl-10 pr-3 text-[13px] text-fc-earth outline-none transition-colors placeholder:text-navy-400 focus:border-fc-earth"
              aria-label="Search products"
            />
          </form>
        </div>
      </header>
    </>
  )
}

/* ── Footer ──────────────────────────────────────────────────────── */
const footerLinks = [
  {
    title: "Shop",
    links: [
      { label: "All products", to: "/shop" },
      { label: "Aisles", to: "/categories" },
      { label: "Today's deals", to: "/deals" },
      { label: "Wishlist", to: "/wishlist" },
    ],
  },
  {
    title: "Your account",
    links: [
      { label: "Orders & tracking", to: "/orders" },
      { label: "Notifications", to: "/notifications" },
      { label: "Account settings", to: "/account" },
      { label: "Sign in", to: "/sign-in" },
    ],
  },
  {
    title: "FreshCart",
    links: [
      { label: "Our promise", to: "/" },
      { label: "Create an account", to: "/sign-up" },
      { label: "Delivery information", to: "/shop" },
      { label: "Customer support", to: "/account" },
    ],
  },
]

function Footer() {
  return (
    <footer className="bg-fc-earth text-fc-cream">
      <div className="container">
        <div className="grid gap-10 py-12 sm:py-16 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-5">
            <Logo dark />
            <p className="mt-5 max-w-sm text-[13px] leading-relaxed text-fc-cream/60">
              A Lagos supermarket built around one idea: the food you cook with
              should be as good as the meal you make. Sorted daily, packed with care,
              delivered the same day.
            </p>
            <div className="mt-6 flex items-center gap-5 text-[11px] font-semibold uppercase tracking-[0.1em] text-fc-cream/40">
              <span>Lagos</span>
              <span className="h-3 w-px bg-fc-cream/15" />
              <span>Mon–Sat</span>
              <span className="h-3 w-px bg-fc-cream/15" />
              <span>Since 2019</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-7">
            {footerLinks.map((col) => (
              <div key={col.title}>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-fc-cream/40">{col.title}</p>
                <ul className="mt-4 space-y-2.5">
                  {col.links.map((link) => (
                    <li key={link.label}>
                      <Link
                        to={link.to}
                        className="text-[13px] text-fc-cream/70 transition-colors hover:text-fc-amber"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-fc-cream/10 py-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[11px] text-fc-cream/35">
            © 2026 FreshCart Supermarket Ltd. All rights reserved.
          </p>
          <p className="text-[11px] text-fc-cream/35">
            Prices in Nigerian Naira · Delivery across Lagos State
          </p>
        </div>
      </div>
    </footer>
  )
}

/* ── Mobile bottom navigation ────────────────────────────────────── */
function MobileBottomNav() {
  const location = useLocation()
  const { itemCount } = useCart()
  const { user } = useAuth()

  const tabs = [
    { to: "/", label: "Home", icon: Home },
    { to: "/shop", label: "Shop", icon: Store },
    { to: "/categories", label: "Aisles", icon: Tags },
    { to: "/cart", label: "Cart", icon: ShoppingCart, badge: itemCount },
    { to: user ? "/account" : "/sign-in", label: user ? "Account" : "Sign in", icon: User },
  ]

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-fc-cream-200 bg-fc-chalk/95 backdrop-blur md:hidden"
      aria-label="Mobile navigation"
    >
      <div className="grid h-[60px] grid-cols-5">
        {tabs.map((tab) => {
          const active = location.pathname === tab.to || (tab.to !== "/" && location.pathname.startsWith(tab.to))
          return (
            <Link
              key={tab.to}
              to={tab.to}
              className={cn(
                "relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors",
                active ? "text-fc-earth" : "text-navy-400"
              )}
            >
              <span className="relative">
                <tab.icon className={cn("h-[18px] w-[18px]", active ? "text-fc-earth" : "text-navy-400")} strokeWidth={1.8} />
                {tab.badge !== undefined && tab.badge > 0 && (
                  <span className="tnum absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center bg-fc-market px-1 text-[9px] font-bold text-white">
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
  )
}

export function CustomerLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-fc-chalk">
      <Header />
      <main className="flex-1 pb-16 md:pb-0">
        <Outlet />
      </main>
      <Footer />
      <MobileBottomNav />
    </div>
  )
}
