import * as React from "react"
import { Search, Loader2, Tag } from "lucide-react"
import { Input } from "@components/ui/Input"
import { Badge } from "@components/ui/Badge"
import { useApi } from "@services/api"

export function AdminBrandsPage() {
  const { brandApi } = useApi()
  const [brands, setBrands] = React.useState<any[]>([])
  const [loading, setLoading] = React.useState(true)
  const [search, setSearch] = React.useState("")

  React.useEffect(() => {
    let cancelled = false
    brandApi
      .list()
      .then((rows) => {
        if (!cancelled) setBrands(Array.isArray(rows) ? rows : [])
      })
      .catch((err) => console.warn("Brand fetch failed:", err))
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [brandApi])

  const filtered = React.useMemo(
    () => brands.filter((b) => b.name.toLowerCase().includes(search.toLowerCase())),
    [brands, search]
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <p className="text-[13px] font-semibold text-fc-earth">
          {filtered.length} brand{filtered.length !== 1 ? "s" : ""}
        </p>
        <div className="relative w-full sm:w-60">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-navy-400" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search brands…" className="h-10 pl-9" aria-label="Search brands" />
        </div>
      </div>

      <div className="border border-fc-cream-200 bg-white">
        <div className="overflow-x-auto">
          <table className="data-table min-w-[480px]">
            <thead>
              <tr>
                <th className="w-14 pl-5"> </th>
                <th>Name</th>
                <th className="text-center">Products</th>
                <th className="pr-5 text-right">Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((b) => (
                <tr key={b.id}>
                  <td className="pl-5">
                    <span className="flex h-8 w-8 items-center justify-center bg-fc-cream text-fc-smoke">
                      <Tag className="h-3.5 w-3.5" strokeWidth={1.6} />
                    </span>
                  </td>
                  <td className="font-semibold text-fc-earth">{b.name}</td>
                  <td className="tnum text-center text-navy-600">{b.productCount ?? 0}</td>
                  <td className="pr-5 text-right">
                    <Badge variant={b.status === "ACTIVE" || !b.status ? "success" : "default"}>
                      {(b.status || "ACTIVE").toLowerCase()}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {loading && (
            <p className="flex items-center justify-center gap-2 py-10 text-[12px] text-fc-smoke">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading brands…
            </p>
          )}
          {!loading && filtered.length === 0 && (
            <p className="py-10 text-center text-[12px] text-fc-smoke">No brands found.</p>
          )}
        </div>
      </div>
    </div>
  )
}
