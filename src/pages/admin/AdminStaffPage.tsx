import * as React from "react"
import { Search, Loader2 } from "lucide-react"
import { Input } from "@components/ui/Input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@components/ui/Select"
import { Badge } from "@components/ui/Badge"
import { useApi } from "@services/api"

const statuses = ["all", "ACTIVE", "INACTIVE"] as const
const roles = ["STAFF", "SUPERVISOR"] as const

export function AdminStaffPage() {
  const { adminApi } = useApi()
  const [staff, setStaff] = React.useState<any[]>([])
  const [loading, setLoading] = React.useState(true)
  const [search, setSearch] = React.useState("")
  const [statusFilter, setStatusFilter] = React.useState<typeof statuses[number]>("all")
  const [roleFilter, setRoleFilter] = React.useState<typeof roles[number] | "all">("all")

  React.useEffect(() => {
    let cancelled = false
    adminApi
      .getStaff()
      .then((rows) => {
        if (!cancelled) setStaff(rows || [])
      })
      .catch((err) => console.warn("Admin staff fetch failed:", err))
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [adminApi])

  const filtered = React.useMemo(() => {
    let list = [...staff]
    if (search) {
      const q = search.toLowerCase()
      list = list.filter((s) => s.name?.toLowerCase().includes(q) || s.email?.toLowerCase().includes(q))
    }
    if (statusFilter !== "all") list = list.filter((s) => s.status === statusFilter)
    if (roleFilter !== "all") list = list.filter((s) => s.role === roleFilter)
    return list.sort((a, b) => (a.name || "").localeCompare(b.name || ""))
  }, [staff, search, statusFilter, roleFilter])

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <p className="text-[13px] font-semibold text-fc-earth">
          {filtered.length} staff member{filtered.length !== 1 ? "s" : ""}
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-60">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-navy-400" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or email…" className="h-10 pl-9" aria-label="Search staff" />
          </div>
          <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as typeof statusFilter)}>
            <SelectTrigger className="w-full sm:w-32"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>{statuses.map((s) => <SelectItem key={s} value={s}>{s === "all" ? "All statuses" : s}</SelectItem>)}</SelectContent>
          </Select>
          <Select value={roleFilter} onValueChange={(value) => setRoleFilter(value as typeof roleFilter)}>
            <SelectTrigger className="w-full sm:w-36"><SelectValue placeholder="Role" /></SelectTrigger>
            <SelectContent>{["all", ...roles].map((r) => <SelectItem key={r} value={r}>{r === "all" ? "All roles" : r}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>

      <div className="border border-fc-cream-200 bg-white">
        <div className="overflow-x-auto">
          <table className="data-table min-w-[650px]">
            <thead>
              <tr>
                <th className="pl-5">Staff</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Last active</th>
                <th className="text-center">Orders fulfilled</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => (
                <tr key={s.id}>
                  <td className="pl-5">
                    <div className="flex items-center gap-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center bg-fc-cream text-[11px] font-bold text-fc-earth">
                        {(s.name || "?").split(" ").map((n: string) => n[0]).join("").slice(0, 2)}
                      </span>
                      <p className="font-semibold text-fc-earth">{s.name}</p>
                    </div>
                  </td>
                  <td className="text-navy-500">{s.email}</td>
                  <td><Badge variant="default">{s.role || "STAFF"}</Badge></td>
                  <td><Badge variant={s.status === "ACTIVE" ? "success" : "default"}>{s.status || "ACTIVE"}</Badge></td>
                  <td className="text-[11px] text-navy-500">{s.lastActive ? new Date(s.lastActive).toLocaleDateString() : "—"}</td>
                  <td className="tnum text-center font-semibold text-fc-earth">{s.ordersFulfilled ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {loading && (
            <p className="flex items-center justify-center gap-2 py-10 text-[12px] text-fc-smoke">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading staff…
            </p>
          )}
          {!loading && filtered.length === 0 && (
            <p className="py-10 text-center text-[12px] text-fc-smoke">No staff match these filters.</p>
          )}
        </div>
      </div>
    </div>
  )
}
