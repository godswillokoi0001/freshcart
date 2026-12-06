import {
  LayoutDashboard, ClipboardList, Package, Tag, Truck, ShoppingBag, Users, UserCheck, Users2,
  Ticket, MessageSquare, BarChart2, Bell, Settings,
} from "lucide-react"
import { PortalShell, type PortalNavGroup } from "./PortalShell"

const navGroups: PortalNavGroup[] = [
  { title: "Overview", items: [{ to: "/admin", label: "Dashboard", icon: LayoutDashboard }] },
  {
    title: "Operations",
    items: [
      { to: "/admin/orders", label: "Orders", icon: ClipboardList },
      { to: "/admin/products", label: "Products", icon: Package },
      { to: "/admin/categories", label: "Categories", icon: Tag },
      { to: "/admin/brands", label: "Brands", icon: Truck },
      { to: "/admin/inventory", label: "Inventory", icon: ShoppingBag },
    ],
  },
  {
    title: "People",
    items: [
      { to: "/admin/customers", label: "Customers", icon: Users },
      { to: "/admin/staff", label: "Staff", icon: UserCheck },
      { to: "/admin/riders", label: "Riders", icon: Users2 },
      { to: "/admin/deliveries", label: "Deliveries", icon: Truck },
    ],
  },
  {
    title: "Marketing & Support",
    items: [
      { to: "/admin/coupons", label: "Coupons", icon: Ticket },
      { to: "/admin/promotions", label: "Promotions", icon: MessageSquare },
      { to: "/admin/reviews", label: "Reviews", icon: MessageSquare },
      { to: "/admin/support", label: "Support", icon: MessageSquare },
    ],
  },
  {
    title: "Analytics & Settings",
    items: [
      { to: "/admin/reports", label: "Reports", icon: BarChart2 },
      { to: "/admin/notifications", label: "Notifications", icon: Bell },
      { to: "/admin/settings", label: "Settings", icon: Settings },
    ],
  },
]

export function AdminLayout() {
  return <PortalShell brandMark="FC" portalLabel="Admin Portal" navGroups={navGroups} />
}
