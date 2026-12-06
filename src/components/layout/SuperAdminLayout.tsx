import { LayoutDashboard, Users, Shield, Activity, FileText, Settings } from "lucide-react"
import { PortalShell, type PortalNavGroup } from "./PortalShell"

const navGroups: PortalNavGroup[] = [
  {
    title: "Governance",
    items: [
      { to: "/super-admin", label: "Dashboard", icon: LayoutDashboard },
      { to: "/super-admin/admins", label: "Administrators", icon: Users },
      { to: "/super-admin/permissions", label: "Permissions", icon: Shield },
      { to: "/super-admin/security", label: "Security", icon: Activity },
      { to: "/super-admin/audit-logs", label: "Audit Logs", icon: FileText },
      { to: "/super-admin/system-settings", label: "System Settings", icon: Settings },
    ],
  },
]

export function SuperAdminLayout() {
  return <PortalShell brandMark="SA" portalLabel="Root Console" navGroups={navGroups} tone="ink" />
}
