import * as React from "react"
import { Link } from "react-router-dom"
import { Search, Filter, User, Mail, MapPin, ChevronRight, MoreHorizontal } from "lucide-react"
import { Button } from "@components/ui/Button"
import { Input } from "@components/ui/Input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@components/ui/Select"
import { Badge } from "@components/ui/Badge"
import { customers } from "@data/admin"
import { formatNaira, formatDate } from "@lib/format"
import { cn } from "@lib/utils"

const statuses = ["all", "ACTIVE", "INACTIVE", "SUSPENDED"] as const

export function AdminCustomersPage() {
  const [search, setSearch] = React.useState("")
  const [statusFilter, setStatusFilter] = React.useState<typeof statuses[number]>("all")

  const filtered = React.useMemo(() => {
    let list = [...customers]
    if (search) { const q = search.toLowerCase(); list = list.filter(c => c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q) || c.phone.includes(q)) }
    if (statusFilter !== "all") list = list.filter(c => c.status === statusFilter)
    return list.sort((a, b) => new Date(b.joinedAt).getTime() - new Date(a.joinedAt).getTime())
  }, [search, statusFilter])

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <p className="text-[13px] font-semibold text-fc-earth">
          {filtered.length} customer{filtered.length !== 1 ? "s" : ""}
          <span className="ml-2 text-[11px] font-normal text-fc-smoke">
            {customers.filter(c => c.status === "ACTIVE").length} active
          </span>
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-navy-400" />
            <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name, email, phone" className="h-10 pl-9" aria-label="Search customers" />
          </div>
          <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as typeof statusFilter)}>
            <SelectTrigger className="w-full sm:w-36"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>{statuses.map(s => <SelectItem key={s} value={s}>{s === "all" ? "All statuses" : s.toLowerCase()}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>

      <div className="border border-fc-cream-200 bg-white">
        <div className="overflow-x-auto">
          <table className="data-table min-w-[680px]">
            <thead>
              <tr>
                <th className="pl-5">Customer</th>
                <th>Contact</th>
                <th className="text-center">Orders</th>
                <th className="text-right">Lifetime spend</th>
                <th>Status</th>
                <th>Joined</th>
                <th className="pr-5 text-right">Open</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(c => (
                <tr key={c.id}>
                  <td className="pl-5">
                    <Link to={`/admin/customers/${c.id}`} className="font-semibold text-fc-earth transition-colors hover:text-fc-market">
                      {c.name}
                    </Link>
                  </td>
                  <td className="max-w-[200px]">
                    <div className="truncate text-[11px] text-navy-600">{c.email}</div>
                    <div className="text-[11px] text-navy-400">{c.phone}</div>
                  </td>
                  <td className="tnum text-center text-navy-600">{c.ordersCount}</td>
                  <td className="tnum text-right font-semibold text-fc-earth">{formatNaira(c.totalSpent)}</td>
                  <td><Badge variant={c.status === "ACTIVE" ? "success" : c.status === "SUSPENDED" ? "destructive" : "default"}>{c.status.toLowerCase()}</Badge></td>
                  <td className="whitespace-nowrap text-[11px] text-navy-400">{formatDate(c.joinedAt)}</td>
                  <td className="pr-5 text-right">
                    <Link to={`/admin/customers/${c.id}`} className="text-[11px] font-semibold text-fc-leaf hover:underline">View</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <p className="py-10 text-center text-[12px] text-fc-smoke">No customers match this search.</p>
          )}
        </div>
      </div>
    </div>
  )
}
