import * as React from "react"
import { Link, useNavigate } from "react-router-dom"
import { User, Package, Bell, Settings, LogOut, MapPin, Pencil, Plus, Heart, ArrowRight } from "lucide-react"
import { useToast } from "@context/ToastContext"
import { Button } from "@components/ui/Button"
import { Input } from "@components/ui/Input"
import { Label } from "@components/ui/Label"
import { Switch } from "@components/ui/Switch"
import { AddressCard } from "@components/customer/AddressCard"
import { OrderStatusBadge } from "@components/shared/StatusBadges"
import { useAuth } from "@context/AuthContext"
import { useOrders } from "@context/OrdersContext"
import { useWishlist } from "@context/WishlistContext"
import { formatNaira, formatDate } from "@lib/format"
import { cn } from "@lib/utils"

const tabs = [
  { id: "overview", label: "Overview", icon: User },
  { id: "orders", label: "Orders", icon: Package },
  { id: "addresses", label: "Addresses", icon: MapPin },
  { id: "profile", label: "Profile", icon: Settings },
  { id: "notifications", label: "Notifications", icon: Bell },
] as const

const emptyAddress = {
  fullName: "", phone: "", line1: "", line2: "", city: "Lagos", state: "Lagos State", label: "Home",
}

export function AccountPage() {
  const { user, signOut } = useAuth()
  const { orders, addresses, addAddress, deleteAddress, setDefaultAddress } = useOrders()
  const { count: wishlistCount } = useWishlist()
  const navigate = useNavigate()
  const { success, error } = useToast()

  const [activeTab, setActiveTab] = React.useState<(typeof tabs)[number]["id"]>("overview")
  const [editingProfile, setEditingProfile] = React.useState(false)
  const [showAddAddress, setShowAddAddress] = React.useState(false)
  const [newAddr, setNewAddr] = React.useState({ ...emptyAddress, fullName: user?.name || "" })
  const [profile, setProfile] = React.useState({
    name: user?.name || "",
    email: user?.email || "",
    phone: "+234 803 555 1234",
  })
  const [prefs, setPrefs] = React.useState({ delivery: true, offers: true, restock: false })

  if (!user) {
    return (
      <div className="container py-12">
        <h1 className="display text-fc-earth" style={{ fontSize: "2rem" }}>My account</h1>
        <p className="mt-2 text-[13px] text-fc-smoke">Sign in to see your orders, addresses and saved items.</p>
        <div className="mt-5 flex gap-2.5">
          <Button asChild><Link to="/sign-in">Sign in</Link></Button>
          <Button variant="outline" asChild><Link to="/sign-up">Create account</Link></Button>
        </div>
      </div>
    )
  }

  const myOrders = orders.filter(
    (o) => o.customerId === user.id || user.role === "customer" || user.id === "cust-1"
  )
  const recentOrders = myOrders.slice(0, 3)
  const totalSpent = myOrders.reduce((sum, o) => sum + o.total, 0)

  const handleSaveProfile = () => {
    setEditingProfile(false)
    success("Profile updated", "Your account details have been saved.")
  }

  const handleCreateAddress = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newAddr.fullName.trim() || !newAddr.line1.trim() || !newAddr.phone.trim()) {
      error("Missing information", "Please provide a name, street address and phone number.")
      return
    }
    addAddress({
      fullName: newAddr.fullName,
      phone: newAddr.phone,
      line1: newAddr.line1,
      line2: newAddr.line2 || undefined,
      city: newAddr.city,
      state: newAddr.state,
      label: newAddr.label,
      isDefault: addresses.length === 0,
    })
    setShowAddAddress(false)
    setNewAddr({ ...emptyAddress, fullName: user.name || "" })
    success("Address saved", "Your delivery address has been added.")
  }

  const initials = profile.name.split(" ").filter(Boolean).map((n) => n[0]).join("").slice(0, 2).toUpperCase() || "FC"

  const ordersList = (list: typeof myOrders, limit?: number) => (
    <ul className="divide-y divide-navy-100 border-y border-fc-cream-200">
      {(limit ? list.slice(0, limit) : list).map((o) => (
        <li key={o.id}>
          <Link to={`/orders/${o.orderNumber}`} className="group flex flex-wrap items-center justify-between gap-3 py-4 transition-colors hover:bg-navy-50/50">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center bg-fc-cream text-fc-earth">
                <Package className="h-4 w-4" strokeWidth={1.6} />
              </span>
              <div className="min-w-0">
                <p className="text-[13px] font-bold text-fc-earth">#{o.orderNumber}</p>
                <p className="text-[11px] text-fc-smoke">{formatDate(o.createdAt)} · {o.items.length} items</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <OrderStatusBadge status={o.status} />
              <span className="tnum text-[13px] font-bold text-fc-earth">{formatNaira(o.total)}</span>
              <ArrowRight className="h-3.5 w-3.5 text-navy-300 transition-transform group-hover:translate-x-0.5" />
            </div>
          </Link>
        </li>
      ))}
      {list.length === 0 && (
        <li className="py-8 text-center text-[12px] text-fc-smoke">No orders yet.</li>
      )}
    </ul>
  )

  return (
    <div>
      <header className="border-b border-fc-cream-200 bg-fc-cream">
        <div className="container py-8 sm:py-10">
          <nav className="mb-4 flex items-center gap-1.5 text-[11px] text-navy-500" aria-label="Breadcrumb">
            <Link to="/" className="hover:text-fc-earth">Home</Link>
            <span className="text-navy-300">/</span>
            <span className="font-semibold text-fc-earth">Account</span>
          </nav>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex items-center gap-4">
              <span className="flex h-14 w-14 items-center justify-center bg-fc-earth font-display text-[17px] italic text-fc-cream">
                {initials}
              </span>
              <div>
                <h1 className="text-[22px] font-bold tracking-tight text-fc-earth sm:text-[26px]">{profile.name}</h1>
                <p className="mt-0.5 text-[12px] text-fc-smoke">{profile.email}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => { signOut(); navigate("/") }}
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-navy-500 transition-colors hover:text-danger-600"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign out
            </button>
          </div>
        </div>
      </header>

      <div className="container py-8">
        <div className="grid gap-8 lg:grid-cols-[212px_1fr]">
          {/* Section nav */}
          <aside>
            <nav className="lg:sticky lg:top-28" aria-label="Account sections">
              <ul className="flex gap-1 overflow-x-auto border-b border-fc-cream-200 pb-0 lg:flex-col lg:gap-0 lg:border-b-0 lg:border-r lg:pb-0 lg:pr-6 scrollbar-hide">
                {tabs.map((t) => (
                  <li key={t.id} className="shrink-0">
                    <button
                      type="button"
                      onClick={() => setActiveTab(t.id)}
                      aria-current={activeTab === t.id ? "page" : undefined}
                      className={cn(
                        "flex w-full items-center gap-2.5 whitespace-nowrap border-b-2 px-2.5 py-2.5 text-left text-[12px] font-semibold transition-colors lg:border-b-0 lg:border-l-2 lg:px-3",
                        activeTab === t.id
                          ? "border-fc-earth text-fc-earth"
                          : "border-transparent text-navy-500 hover:text-fc-earth"
                      )}
                    >
                      <t.icon className="h-3.5 w-3.5" strokeWidth={1.8} /> {t.label}
                    </button>
                  </li>
                ))}
                <li className="shrink-0">
                  <Link
                    to="/wishlist"
                    className="flex items-center gap-2.5 whitespace-nowrap px-2.5 py-2.5 text-[12px] font-semibold text-navy-500 transition-colors hover:text-fc-earth lg:px-3"
                  >
                    <Heart className="h-3.5 w-3.5" strokeWidth={1.8} /> Wishlist
                    {wishlistCount > 0 && <span className="tnum ml-auto text-[10px] text-navy-400">{wishlistCount}</span>}
                  </Link>
                </li>
              </ul>
            </nav>
          </aside>

          <div className="min-w-0">
            {activeTab === "overview" && (
              <div className="space-y-9">
                <section>
                  <div className="grid grid-cols-2 border border-fc-cream-200 bg-white sm:grid-cols-4 sm:divide-x sm:divide-navy-100">
                    {[
                      { label: "Orders", value: String(myOrders.length) },
                      { label: "Lifetime spend", value: formatNaira(totalSpent) },
                      { label: "Saved items", value: String(wishlistCount) },
                      { label: "Addresses", value: String(addresses.length) },
                    ].map((s) => (
                      <div key={s.label} className="border-b border-navy-100 px-4 py-4 sm:border-b-0">
                        <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-fc-smoke">{s.label}</p>
                        <p className="tnum mt-1.5 text-[20px] font-bold tracking-tight text-fc-earth">{s.value}</p>
                      </div>
                    ))}
                  </div>
                </section>

                <section>
                  <div className="mb-4 flex items-baseline justify-between">
                    <h2 className="text-[15px] font-bold tracking-tight text-fc-earth">Recent orders</h2>
                    <button onClick={() => setActiveTab("orders")} className="text-[11px] font-semibold text-fc-leaf hover:underline">
                      View all ({myOrders.length})
                    </button>
                  </div>
                  {ordersList(recentOrders)}
                </section>

                <section className="grid gap-4 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab("addresses")}
                    className="group flex items-start justify-between gap-4 border border-fc-cream-200 bg-white p-5 text-left transition-colors hover:border-fc-earth"
                  >
                    <div>
                      <MapPin className="h-4 w-4 text-fc-leaf" strokeWidth={1.6} />
                      <p className="mt-3 text-[13px] font-bold text-fc-earth">Delivery addresses</p>
                      <p className="mt-0.5 text-[11px] text-fc-smoke">
                        {addresses.length ? `${addresses.length} saved` : "Add your first address"}
                      </p>
                    </div>
                    <ArrowRight className="mt-1 h-4 w-4 text-navy-300 transition-transform group-hover:translate-x-0.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("profile")}
                    className="group flex items-start justify-between gap-4 border border-fc-cream-200 bg-white p-5 text-left transition-colors hover:border-fc-earth"
                  >
                    <div>
                      <Settings className="h-4 w-4 text-fc-leaf" strokeWidth={1.6} />
                      <p className="mt-3 text-[13px] font-bold text-fc-earth">Profile & contact</p>
                      <p className="mt-0.5 text-[11px] text-fc-smoke">Keep your details current</p>
                    </div>
                    <ArrowRight className="mt-1 h-4 w-4 text-navy-300 transition-transform group-hover:translate-x-0.5" />
                  </button>
                </section>
              </div>
            )}

            {activeTab === "orders" && (
              <div>
                <div className="mb-4 flex items-baseline justify-between">
                  <h2 className="text-[15px] font-bold tracking-tight text-fc-earth">All orders</h2>
                  <span className="text-[11px] text-navy-400">{myOrders.length} total</span>
                </div>
                {ordersList(myOrders)}
              </div>
            )}

            {activeTab === "addresses" && (
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-[15px] font-bold tracking-tight text-fc-earth">Delivery addresses</h2>
                    <p className="mt-0.5 text-[11px] text-fc-smoke">The default address is used at checkout.</p>
                  </div>
                  <Button size="sm" onClick={() => setShowAddAddress(true)}>
                    <Plus className="h-3.5 w-3.5" /> Add
                  </Button>
                </div>

                {showAddAddress && (
                  <form onSubmit={handleCreateAddress} className="space-y-3 border border-fc-cream-200 bg-white p-5">
                    <h3 className="text-[13px] font-bold text-fc-earth">New address</h3>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <Label htmlFor="addr-name">Full name</Label>
                        <Input id="addr-name" value={newAddr.fullName} onChange={(e) => setNewAddr({ ...newAddr, fullName: e.target.value })} className="mt-1.5" required />
                      </div>
                      <div>
                        <Label htmlFor="addr-phone">Phone</Label>
                        <Input id="addr-phone" type="tel" value={newAddr.phone} onChange={(e) => setNewAddr({ ...newAddr, phone: e.target.value })} className="mt-1.5" required />
                      </div>
                    </div>
                    <div>
                      <Label htmlFor="addr-line1">Street address</Label>
                      <Input id="addr-line1" value={newAddr.line1} onChange={(e) => setNewAddr({ ...newAddr, line1: e.target.value })} placeholder="e.g. 14 Admiralty Way, Lekki Phase 1" className="mt-1.5" required />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div>
                        <Label htmlFor="addr-city">City / area</Label>
                        <Input id="addr-city" value={newAddr.city} onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })} className="mt-1.5" />
                      </div>
                      <div>
                        <Label htmlFor="addr-state">State</Label>
                        <Input id="addr-state" value={newAddr.state} onChange={(e) => setNewAddr({ ...newAddr, state: e.target.value })} className="mt-1.5" />
                      </div>
                      <div>
                        <Label htmlFor="addr-label">Label</Label>
                        <Input id="addr-label" value={newAddr.label} onChange={(e) => setNewAddr({ ...newAddr, label: e.target.value })} className="mt-1.5" />
                      </div>
                    </div>
                    <div className="flex gap-2 pt-1">
                      <Button type="submit" size="sm">Save address</Button>
                      <Button type="button" size="sm" variant="outline" onClick={() => setShowAddAddress(false)}>Cancel</Button>
                    </div>
                  </form>
                )}

                <div className="space-y-2.5">
                  {addresses.map((a) => (
                    <AddressCard
                      key={a.id}
                      address={a}
                      onSelect={() => setDefaultAddress(a.id)}
                      selected={a.isDefault}
                      onDelete={() => {
                        if (confirm("Remove this address from your account?")) deleteAddress(a.id)
                      }}
                    />
                  ))}
                  {addresses.length === 0 && !showAddAddress && (
                    <div className="border border-dashed border-navy-300 px-5 py-10 text-center">
                      <MapPin className="mx-auto h-6 w-6 text-navy-400" strokeWidth={1.5} />
                      <p className="mt-2 text-[13px] font-semibold text-fc-earth">No addresses saved</p>
                      <p className="mt-0.5 text-[11px] text-fc-smoke">Add one to make checkout quicker.</p>
                      <Button size="sm" className="mt-4" onClick={() => setShowAddAddress(true)}>Add address</Button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === "profile" && (
              <div className="max-w-md space-y-4">
                <div>
                  <h2 className="text-[15px] font-bold tracking-tight text-fc-earth">Profile information</h2>
                  <p className="mt-0.5 text-[11px] text-fc-smoke">Used for receipts and delivery contact.</p>
                </div>

                {editingProfile ? (
                  <div className="space-y-3 border border-fc-cream-200 bg-white p-5">
                    <div>
                      <Label htmlFor="p-name">Full name</Label>
                      <Input id="p-name" value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} className="mt-1.5" />
                    </div>
                    <div>
                      <Label htmlFor="p-email">Email</Label>
                      <Input id="p-email" type="email" value={profile.email} onChange={(e) => setProfile({ ...profile, email: e.target.value })} className="mt-1.5" />
                    </div>
                    <div>
                      <Label htmlFor="p-phone">Phone</Label>
                      <Input id="p-phone" type="tel" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} className="mt-1.5" />
                    </div>
                    <div className="flex gap-2 pt-1">
                      <Button size="sm" onClick={handleSaveProfile}>Save changes</Button>
                      <Button size="sm" variant="outline" onClick={() => setEditingProfile(false)}>Cancel</Button>
                    </div>
                  </div>
                ) : (
                  <div className="border border-fc-cream-200 bg-white">
                    <dl className="divide-y divide-navy-100">
                      {[
                        { label: "Full name", value: profile.name },
                        { label: "Email", value: profile.email },
                        { label: "Phone", value: profile.phone },
                      ].map((row) => (
                        <div key={row.label} className="flex items-baseline justify-between gap-4 px-5 py-3.5">
                          <dt className="text-[11px] text-fc-smoke">{row.label}</dt>
                          <dd className="text-[13px] font-semibold text-fc-earth">{row.value}</dd>
                        </div>
                      ))}
                    </dl>
                    <div className="border-t border-fc-cream-200 px-5 py-3.5">
                      <Button size="sm" variant="outline" onClick={() => setEditingProfile(true)}>
                        <Pencil className="h-3.5 w-3.5" /> Edit details
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === "notifications" && (
              <div className="max-w-xl">
                <h2 className="text-[15px] font-bold tracking-tight text-fc-earth">Notification preferences</h2>
                <p className="mt-0.5 text-[11px] text-fc-smoke">Choose what FreshCart contacts you about.</p>
                <div className="mt-4 border border-fc-cream-200 bg-white">
                  {[
                    { key: "delivery" as const, label: "Delivery updates", desc: "SMS and in-app alerts as your rider moves" },
                    { key: "offers" as const, label: "Offers & seasonal produce", desc: "Discounts and new arrivals, at most weekly" },
                    { key: "restock" as const, label: "Back-in-stock alerts", desc: "When a wishlisted item is replenished" },
                  ].map((n) => (
                    <div key={n.key} className="flex items-center justify-between gap-4 border-b border-navy-100 px-5 py-4 last:border-b-0">
                      <div>
                        <p className="text-[13px] font-semibold text-fc-earth">{n.label}</p>
                        <p className="mt-0.5 text-[11px] text-fc-smoke">{n.desc}</p>
                      </div>
                      <Switch
                        checked={prefs[n.key]}
                        onCheckedChange={(v) => {
                          setPrefs({ ...prefs, [n.key]: v })
                          success("Preference saved", `${n.label} ${v ? "enabled" : "disabled"}.`)
                        }}
                        aria-label={n.label}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
