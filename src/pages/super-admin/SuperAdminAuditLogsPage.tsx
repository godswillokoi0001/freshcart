import * as React from "react"
import { Search } from "lucide-react"
import { Input } from "@components/ui/Input"
import { Badge } from "@components/ui/Badge"
import { InkPanel, InkEmptyRow } from "@components/shared/InkPanel"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@components/ui/Select"
import { auditLogs } from "@data/admin"
import { formatDateTime } from "@lib/format"

const statuses = ["all", "SUCCESS", "FAILED"] as const
type StatusFilter = (typeof statuses)[number]

export function SuperAdminAuditLogsPage() {
  const [search, setSearch] = React.useState("")
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>("all")

  const filtered = React.useMemo(() => {
    let list = [...auditLogs]
    if (search) {
      const q = search.toLowerCase()
      list = list.filter(
        (a) => a.action.toLowerCase().includes(q) || a.resource.toLowerCase().includes(q) || a.user.toLowerCase().includes(q)
      )
    }
    if (statusFilter !== "all") list = list.filter((a) => a.status === statusFilter)
    return list.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
  }, [search, statusFilter])

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <p className="text-[13px] font-semibold text-white">
          {filtered.length} entr{filtered.length !== 1 ? "ies" : "y"}
          <span className="ml-2 text-[11px] font-normal text-navy-500">
            {auditLogs.filter((a) => a.status === "FAILED").length} failed write{auditLogs.filter((a) => a.status === "FAILED").length !== 1 ? "s" : ""}
          </span>
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-navy-500" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search user, action or resource"
              className="h-10 border-navy-700 bg-navy-900 pl-9 text-white"
              aria-label="Search audit logs"
            />
          </div>
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as StatusFilter)}>
            <SelectTrigger className="w-full border-navy-700 bg-navy-900 sm:w-32" aria-label="Filter by status"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              {statuses.map((s) => <SelectItem key={s} value={s}>{s === "all" ? "All" : s.charAt(0) + s.slice(1).toLowerCase()}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      <InkPanel flush className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="ink-table min-w-[860px]">
            <thead>
              <tr>
                <th className="pl-5">Timestamp</th>
                <th>User</th>
                <th>Action</th>
                <th className="hidden md:table-cell">Resource</th>
                <th className="text-center">Result</th>
                <th className="pr-5">Details</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((a) => (
                <tr key={a.id}>
                  <td className="whitespace-nowrap pl-5 text-navy-400">{formatDateTime(a.timestamp)}</td>
                  <td className="whitespace-nowrap text-white">{a.user}</td>
                  <td>{a.action}</td>
                  <td className="hidden font-mono text-[11px] text-navy-400 md:table-cell">{a.resource}</td>
                  <td className="text-center">
                    <Badge variant={a.status === "SUCCESS" ? "success" : "destructive"}>
                      {a.status.charAt(0) + a.status.slice(1).toLowerCase()}
                    </Badge>
                  </td>
                  <td className="max-w-[280px] truncate pr-5 text-navy-400">{a.details || "—"}</td>
                </tr>
              ))}
              {filtered.length === 0 && <InkEmptyRow colSpan={6}>No audit entry matches these filters.</InkEmptyRow>}
            </tbody>
          </table>
        </div>
      </InkPanel>
    </div>
  )
}
