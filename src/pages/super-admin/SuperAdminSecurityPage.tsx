import * as React from "react"
import { AlertTriangle, Search } from "lucide-react"
import { Input } from "@components/ui/Input"
import { Badge } from "@components/ui/Badge"
import { InkPanel, InkEmptyRow } from "@components/shared/InkPanel"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@components/ui/Select"
import { StatCard } from "@components/shared/StatCard"
import { securityEvents, adminAccounts } from "@data/admin"
import { formatDateTime } from "@lib/format"

const severities = ["all", "HIGH", "MEDIUM", "LOW"] as const
type SeverityFilter = (typeof severities)[number]

const dayAgo = Date.now() - 86400000

export function SuperAdminSecurityPage() {
  const [severityFilter, setSeverityFilter] = React.useState<SeverityFilter>("all")
  const [search, setSearch] = React.useState("")

  const filtered = React.useMemo(() => {
    let list = [...securityEvents]
    if (search) {
      const q = search.toLowerCase()
      list = list.filter(
        (e) => e.event.toLowerCase().includes(q) || e.user.toLowerCase().includes(q) || e.ipAddress.toLowerCase().includes(q)
      )
    }
    if (severityFilter !== "all") list = list.filter((e) => e.severity === severityFilter)
    return list.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
  }, [search, severityFilter])

  const high24h = securityEvents.filter((e) => e.severity === "HIGH" && new Date(e.timestamp).getTime() > dayAgo)
  const failedLogins24h = securityEvents.filter(
    (e) => /failed login/i.test(e.event) && new Date(e.timestamp).getTime() > dayAgo
  )
  const flaggedIps = new Set(high24h.map((e) => e.ipAddress))
  const twoFactorAdmins = adminAccounts.filter((a) => a.permissions.includes("twoFactor")).length

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-fc-amber">Monitoring</p>
        <h1 className="mt-2 text-[20px] font-bold tracking-tight text-white sm:text-[24px]">Security centre</h1>
        <p className="mt-1 max-w-xl text-[12px] leading-relaxed text-navy-400">
          Signals recorded across staff accounts, sign-in attempts and privileged writes.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="High severity, 24h" value={String(high24h.length)} accent="danger" dark />
        <StatCard label="Failed logins, 24h" value={String(failedLogins24h.length)} accent="warning" dark />
        <StatCard label="Flagged addresses" value={String(flaggedIps.size)} accent="info" dark />
        <StatCard label="Admins with 2FA" value={`${twoFactorAdmins} / ${adminAccounts.length}`} accent="fresh" dark />
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-navy-500" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search event, user or address"
            className="h-10 border-navy-700 bg-navy-900 pl-9 text-white"
            aria-label="Search security events"
          />
        </div>
        <Select value={severityFilter} onValueChange={(v) => setSeverityFilter(v as SeverityFilter)}>
          <SelectTrigger className="w-full border-navy-700 bg-navy-900 sm:w-36" aria-label="Filter by severity"><SelectValue placeholder="Severity" /></SelectTrigger>
          <SelectContent>
            {severities.map((s) => (
              <SelectItem key={s} value={s}>{s === "all" ? "All severities" : s.charAt(0) + s.slice(1).toLowerCase()}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <InkPanel flush className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="ink-table min-w-[720px]">
            <thead>
              <tr>
                <th className="pl-5">Event</th>
                <th className="hidden md:table-cell">User</th>
                <th className="hidden sm:table-cell">Address</th>
                <th className="text-center">Severity</th>
                <th className="pr-5">Recorded</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((e) => (
                <tr key={e.id}>
                  <td className="pl-5">
                    <div className="flex items-center gap-2.5">
                      <AlertTriangle
                        className={`h-3.5 w-3.5 shrink-0 ${
                          e.severity === "HIGH" ? "text-danger-400" : e.severity === "MEDIUM" ? "text-warning-400" : "text-navy-500"
                        }`}
                        strokeWidth={1.8}
                      />
                      <span className="font-medium text-white">{e.event}</span>
                    </div>
                  </td>
                  <td className="hidden text-navy-400 md:table-cell">{e.user}</td>
                  <td className="hidden font-mono text-[11px] text-navy-400 sm:table-cell">{e.ipAddress}</td>
                  <td className="text-center">
                    <Badge variant={e.severity === "HIGH" ? "destructive" : e.severity === "MEDIUM" ? "warning" : "default"}>
                      {e.severity.charAt(0) + e.severity.slice(1).toLowerCase()}
                    </Badge>
                  </td>
                  <td className="whitespace-nowrap pr-5 text-navy-400">{formatDateTime(e.timestamp)}</td>
                </tr>
              ))}
              {filtered.length === 0 && <InkEmptyRow colSpan={5}>No security event matches these filters.</InkEmptyRow>}
            </tbody>
          </table>
        </div>
      </InkPanel>
    </div>
  )
}
