import * as React from "react"
import { Search } from "lucide-react"
import { Input } from "@components/ui/Input"
import { Badge } from "@components/ui/Badge"
import { Panel } from "@components/shared/Panel"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@components/ui/Select"
import { supportTickets } from "@data/people"
import { formatDateTime } from "@lib/format"

const statuses = ["all", "OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"] as const
const priorities = ["all", "HIGH", "MEDIUM", "LOW"] as const

type StatusFilter = (typeof statuses)[number]
type PriorityFilter = (typeof priorities)[number]

const titleCase = (value: string) => value.replace(/_/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase())

export function AdminSupportPage() {
  const [search, setSearch] = React.useState("")
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>("all")
  const [priorityFilter, setPriorityFilter] = React.useState<PriorityFilter>("all")

  const filtered = React.useMemo(() => {
    let list = [...supportTickets]
    if (search) {
      const q = search.toLowerCase()
      list = list.filter((t) => t.subject.toLowerCase().includes(q) || t.customer.toLowerCase().includes(q))
    }
    if (statusFilter !== "all") list = list.filter((t) => t.status === statusFilter)
    if (priorityFilter !== "all") list = list.filter((t) => t.priority === priorityFilter)
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  }, [search, statusFilter, priorityFilter])

  const openCount = supportTickets.filter((t) => t.status === "OPEN").length
  const highCount = supportTickets.filter((t) => t.priority === "HIGH" && t.status !== "RESOLVED" && t.status !== "CLOSED").length

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <p className="text-[13px] font-semibold text-fc-earth">
          {filtered.length} ticket{filtered.length !== 1 ? "s" : ""}
          <span className="ml-2 text-[11px] font-normal text-fc-smoke">
            {openCount} open · {highCount} high priority
          </span>
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-navy-400" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search subject or customer" className="h-10 pl-9" aria-label="Search tickets" />
          </div>
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as StatusFilter)}>
            <SelectTrigger className="w-full sm:w-36" aria-label="Filter by status"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              {statuses.map((s) => <SelectItem key={s} value={s}>{s === "all" ? "All statuses" : titleCase(s)}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={priorityFilter} onValueChange={(v) => setPriorityFilter(v as PriorityFilter)}>
            <SelectTrigger className="w-full sm:w-32" aria-label="Filter by priority"><SelectValue placeholder="Priority" /></SelectTrigger>
            <SelectContent>
              {priorities.map((p) => <SelectItem key={p} value={p}>{p === "all" ? "All priorities" : titleCase(p)}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      <Panel flush className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="data-table min-w-[820px]">
            <thead>
              <tr>
                <th className="pl-5">Subject</th>
                <th className="hidden md:table-cell">Customer</th>
                <th className="hidden lg:table-cell">Category</th>
                <th className="text-center">Priority</th>
                <th className="text-center">Status</th>
                <th className="hidden sm:table-cell">Opened</th>
                <th className="pr-5">Last reply</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((t) => (
                <tr key={t.id}>
                  <td className="max-w-[320px] pl-5">
                    <p className="truncate font-semibold text-fc-earth">{t.subject}</p>
                    <p className="truncate text-[11px] text-fc-smoke md:hidden">{t.customer}</p>
                  </td>
                  <td className="hidden text-navy-500 md:table-cell">{t.customer}</td>
                  <td className="hidden text-navy-500 lg:table-cell">{t.category}</td>
                  <td className="text-center">
                    <Badge variant={t.priority === "HIGH" ? "destructive" : t.priority === "MEDIUM" ? "warning" : "default"}>
                      {titleCase(t.priority)}
                    </Badge>
                  </td>
                  <td className="text-center">
                    <Badge
                      variant={
                        t.status === "OPEN" ? "info" : t.status === "IN_PROGRESS" ? "warning" : t.status === "RESOLVED" ? "success" : "default"
                      }
                    >
                      {titleCase(t.status)}
                    </Badge>
                  </td>
                  <td className="hidden whitespace-nowrap text-navy-500 sm:table-cell">{formatDateTime(t.createdAt)}</td>
                  <td className="whitespace-nowrap pr-5 text-navy-500">{formatDateTime(t.lastReply)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <div className="px-5 py-12 text-center">
              <p className="text-[13px] font-semibold text-fc-earth">No ticket matches these filters.</p>
              <p className="mt-1 text-[12px] text-fc-smoke">Clear the search to see the full inbox.</p>
            </div>
          )}
        </div>
      </Panel>
    </div>
  )
}
