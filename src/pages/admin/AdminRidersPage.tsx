import * as React from "react"
import { Search, Loader2 } from "lucide-react"
import { Input } from "@components/ui/Input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@components/ui/Select"
import { RiderStatusBadge } from "@components/shared/StatusBadges"
import { useApi } from "@services/api"
import { formatNaira } from "@lib/format"

const statuses = ["all", "AVAILABLE", "ON_DELIVERY", "OFFLINE"] as const

export function AdminRidersPage() {
  const { adminApi } = useApi()
  const [riders, setRiders] = React.useState<any[]>([])
  const [loading, setLoading] = React.useState(true)
  const [search, setSearch] = React.useState("")
  const [statusFilter, setStatusFilter] = React.useState<typeof statuses[number]>("all")

  React.useEffect(() => {
    let cancelled = false
    adminApi
      .getRiders()
      .then((rows) => {
        if (!cancelled) setRiders(rows || [])
      })
      .catch((err) => console.warn("Admin riders fetch failed:", err))
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [adminApi])

  const filtered = React.useMemo(() => {
    let list = [...riders]
    if (search) {
      const q = search.toLowerCase()
      list = list.filter((r) => r.name?.toLowerCase().includes(q) || r.email?.toLowerCase().includes(q) || r.vehicle?.toLowerCase().includes(q))
    }
    if (statusFilter !== "all") list = list.filter((r) => r.status === statusFilter)
    return list.sort((a, b) => (a.name || "").localeCompare(b.name || ""))
  }, [riders, search, statusFilter])

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <p className="text-[13px] font-semibold text-fc-earth">
          {filtered.length} rider{filtered.length !== 1 ? "s" : ""}
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-60">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-navy-400" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search riders…" className="h-10 pl-9" aria-label="Search riders" />
          </div>
          <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as typeof statusFilter)}>
            <SelectTrigger className="w-full sm:w-36"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>{statuses.map((s) => <SelectItem key={s} value={s}>{s === "all" ? "All statuses" : s.replace(/_/g, " ")}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>

      <div className="border border-fc-cream-200 bg-white">
        <div className="overflow-x-auto">
          <table className="data-table min-w-[700px]">
            <thead>
              <tr>
                <th className="pl-5">Rider</th>
                <th>Contact</th>
                <th>Vehicle</th>
                <th>Status</th>
                <th className="text-center">Deliveries</th>
                <th className="text-center">Rating</th>
                <th className="pr-5 text-right">Week earnings</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id}>
                  <td className="pl-5">
                    <div className="flex items-center gap-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center bg-fc-cream text-[11px] font-bold text-fc-earth">
                        {(r.name || "?").split(" ").map((n: string) => n[0]).join("").slice(0, 2)}
                      </span>
                      <p className="font-semibold text-fc-earth">{r.name}</p>
                    </div>
                  </td>
                  <td className="text-[11px] text-navy-500">
                    <div className="text-navy-700">{r.email}</div>
                    <div>{r.phone || "—"}</div>
                  </td>
                  <td className="font-medium text-navy-600">{r.vehicle || "—"}</td>
                  <td><RiderStatusBadge status={r.status} /></td>
                  <td className="tnum text-center font-semibold text-fc-earth">{r.deliveriesCompleted ?? 0}</td>
                  <td className="tnum text-center font-medium text-warning-600">{r.rating ? Number(r.rating).toFixed(1) : "—"} ★</td>
                  <td className="tnum pr-5 text-right font-bold text-fc-earth">{formatNaira(r.weekEarnings ?? 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {loading && (
            <p className="flex items-center justify-center gap-2 py-10 text-[12px] text-fc-smoke">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading riders…
            </p>
          )}
          {!loading && filtered.length === 0 && (
            <p className="py-10 text-center text-[12px] text-fc-smoke">No riders found.</p>
          )}
        </div>
      </div>
    </div>
  )
}
