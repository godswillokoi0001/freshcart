import { LayoutDashboard, ClipboardList, PackageSearch, User } from "lucide-react"
import { PortalShell, type PortalNavGroup } from "./PortalShell"

const navGroups: PortalNavGroup[] = [
  {
    title: "Fulfilment",
    items: [
      { to: "/staff", label: "Dashboard", icon: LayoutDashboard },
      { to: "/staff/orders", label: "Orders", icon: ClipboardList },
      { to: "/staff/inventory", label: "Inventory", icon: PackageSearch },
      { to: "/staff/profile", label: "Profile", icon: User },
    ],
  },
]

export function StaffLayout() {
  return <PortalShell brandMark="FC" portalLabel="Staff Operations" navGroups={navGroups} />
}
