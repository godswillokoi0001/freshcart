import { Link } from "react-router-dom"
import { StatCard } from "@components/shared/StatCard"
import { auditLogs, securityEvents, adminAccounts } from "@data/admin"
import { Shield, Users, AlertTriangle, FileText, CheckCircle2, ArrowRight } from "lucide-react"
import { formatDateTime } from "@lib/format"

const stats = [
  { label: "Total admins", value: adminAccounts.length.toString(), icon: Users, accent: "navy" as const },
  { label: "Active", value: adminAccounts.filter((a) => a.status === "ACTIVE").length.toString(), icon: CheckCircle2, accent: "fresh" as const },
  { label: "Security events", value: securityEvents.filter((e) => new Date(e.timestamp) > new Date(Date.now() - 86400000)).length.toString(), icon: AlertTriangle, accent: "warning" as const },
  { label: "Audit entries", value: auditLogs.filter((a) => new Date(a.timestamp) > new Date(Date.now() - 7 * 86400000)).length.toString(), icon: FileText, accent: "info" as const },
]

const recentSecurity = securityEvents.slice(0, 5)
const recentAdminActions = auditLogs.slice(0, 5)

const severityTone: Record<string, string> = {
  HIGH: "text-danger-300 border-danger-800",
  MEDIUM: "text-warning-400 border-warning-800",
  LOW: "text-navy-300 border-navy-700",
}

export function SuperAdminDashboardPage() {
  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-fc-amber">
            <Shield className="h-3 w-3" /> Root governance
          </p>
          <h1 className="mt-2 text-[20px] font-bold tracking-tight text-white sm:text-[24px]">
            Platform control room
          </h1>
          <p className="mt-1 max-w-lg text-[12px] leading-relaxed text-navy-400">
            Administrator access, security signals and the immutable audit trail.
          </p>
        </div>
        <Link
          to="/super-admin/audit-logs"
          className="inline-flex items-center gap-2 self-start border border-navy-700 px-4 py-2.5 text-[11px] font-bold uppercase tracking-[0.08em] text-navy-200 transition-colors hover:border-navy-500 hover:text-white sm:self-auto"
        >
          Audit logs <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => <StatCard key={s.label} {...s} dark />)}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-5">
          <section className="border border-navy-800 bg-navy-900">
            <div className="flex items-center justify-between border-b border-navy-800 px-4 py-3.5 sm:px-5">
              <div>
                <h2 className="text-[13px] font-bold text-white">Security events</h2>
                <p className="mt-0.5 text-[10px] text-navy-500">Last 24 hours</p>
              </div>
              <Link to="/super-admin/security" className="text-[11px] font-semibold text-fc-amber hover:underline">Open security</Link>
            </div>
            <ul className="divide-y divide-navy-800">
              {recentSecurity.map((e) => (
                <li key={e.id} className="flex items-start justify-between gap-3 px-4 py-3.5 sm:px-5">
                  <div className="min-w-0">
                    <p className="truncate text-[12px] font-semibold text-white">{e.event}</p>
                    <p className="mt-0.5 truncate text-[11px] text-navy-500">{e.user} · {e.ipAddress}</p>
                  </div>
                  <span className={`shrink-0 border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.08em] ${severityTone[e.severity] ?? "text-navy-300 border-navy-700"}`}>
                    {e.severity}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="border border-navy-800 bg-navy-900">
            <div className="flex items-center justify-between border-b border-navy-800 px-4 py-3.5 sm:px-5">
              <div>
                <h2 className="text-[13px] font-bold text-white">Recent administrative actions</h2>
                <p className="mt-0.5 text-[10px] text-navy-500">Write operations across the platform</p>
              </div>
              <Link to="/super-admin/audit-logs" className="text-[11px] font-semibold text-fc-amber hover:underline">View trail</Link>
            </div>
            <ul className="divide-y divide-navy-800">
              {recentAdminActions.map((a) => (
                <li key={a.id} className="px-4 py-3.5 sm:px-5">
                  <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 truncate text-[12px] font-semibold text-white">
                      {a.user} <span className="font-normal text-navy-500">({a.role})</span>
                    </p>
                    <span className={`shrink-0 text-[9px] font-bold uppercase tracking-[0.08em] ${a.status === "SUCCESS" ? "text-fc-amber" : "text-danger-300"}`}>
                      {a.status}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-navy-400">
                    {a.action} · <span className="font-mono text-navy-300">{a.resource}</span>
                  </p>
                  <p className="mt-0.5 text-[10px] text-navy-600">{formatDateTime(a.timestamp)}</p>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <section className="border border-navy-800 bg-navy-900">
          <div className="flex items-center justify-between border-b border-navy-800 px-4 py-3.5 sm:px-5">
            <div>
              <h2 className="text-[13px] font-bold text-white">Administrators</h2>
              <p className="mt-0.5 text-[10px] text-navy-500">Access status</p>
            </div>
            <Link to="/super-admin/admins" className="text-[11px] font-semibold text-fc-amber hover:underline">Manage</Link>
          </div>
          <ul className="divide-y divide-navy-800">
            {adminAccounts.map((a) => (
              <li key={a.id} className="flex items-center gap-2.5 px-4 py-3 sm:px-5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center bg-white/10 text-[10px] font-bold text-white">
                  {a.name.split(" ").map((n) => n[0]).join("")}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12px] font-semibold text-white">{a.name}</p>
                  <p className="truncate text-[10px] text-navy-500">{a.email}</p>
                </div>
                <span className={`shrink-0 text-[9px] font-bold uppercase tracking-[0.08em] ${a.status === "ACTIVE" ? "text-fc-amber" : "text-navy-500"}`}>
                  {a.status}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}
