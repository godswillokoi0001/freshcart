import * as React from "react"
import { Search, Package, X, RefreshCw, AlertTriangle } from "lucide-react"
import { Button } from "@components/ui/Button"
import { Input } from "@components/ui/Input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@components/ui/Select"
import { StockStatusBadge } from "@components/shared/StatusBadges"
import { ProductImage } from "@components/shared/ProductImage"
import { Panel } from "@components/shared/Panel"
import { useApi } from "@services/api"
import { formatNaira } from "@lib/format"
import { cn } from "@lib/utils"
import type { Product } from "@app-types/index"

const statusOptions = ["all", "IN_STOCK", "LOW_STOCK", "OUT_OF_STOCK", "DISCONTINUED"] as const

export function AdminInventoryPage() {
  const { productApi, categoryApi } = useApi()
  const [query, setQuery] = React.useState("")
  const [statusFilter, setStatusFilter] = React.useState<(typeof statusOptions)[number]>("all")
  const [categoryFilter, setCategoryFilter] = React.useState("all")
  const [sort, setSort] = React.useState<"name" | "stock" | "price" | "status">("name")
  const [selectedRow, setSelectedRow] = React.useState<string | null>(null)
  const [products, setProducts] = React.useState<Product[]>([])
  const [categories, setCategories] = React.useState<any[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [reloadKey, setReloadKey] = React.useState(0)

  React.useEffect(() => {
    let cancelled = false
    const init = async () => {
      setLoading(true)
      setError(null)
      try {
        const [prodRes, catRes] = await Promise.all([
          productApi.list({ status: "ALL", limit: 200 }),
          categoryApi.list(),
        ])
        if (cancelled) return
        setProducts((prodRes.products || []) as Product[])
        setCategories(Array.isArray(catRes) ? catRes : [])
      } catch (err: any) {
        if (!cancelled) setError(err?.message || "Could not load inventory.")
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    init()
    return () => {
      cancelled = true
    }
  }, [productApi, categoryApi, reloadKey])

  const filtered = React.useMemo(() => {
    let list = [...products]
    if (query) {
      const q = query.toLowerCase()
      list = list.filter((p) => p.name.toLowerCase().includes(q) || (p.sku || "").toLowerCase().includes(q))
    }
    if (statusFilter !== "all") list = list.filter((p) => p.stockStatus === statusFilter)
    if (categoryFilter !== "all") list = list.filter((p) => p.categoryId === categoryFilter)
    switch (sort) {
      case "stock": list.sort((a, b) => a.stock - b.stock); break
      case "price": list.sort((a, b) => b.price - a.price); break
      case "status": list.sort((a, b) => (a.stockStatus || "").localeCompare(b.stockStatus || "")); break
      default: list.sort((a, b) => a.name.localeCompare(b.name));
    }
    return list
  }, [products, query, statusFilter, categoryFilter, sort])

  const selected = products.find((p) => p.id === selectedRow) || null

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex items-baseline gap-3">
          <p className="shrink-0 text-[13px] font-semibold text-fc-earth">{filtered.length} product{filtered.length !== 1 ? "s" : ""}</p>
          <span className="flex items-center gap-1 text-[11px] text-warning-700">
            <AlertTriangle className="h-3 w-3" />
            {products.filter((p) => p.stockStatus !== "IN_STOCK").length} need attention
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="relative min-w-0 flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-400" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name or SKU…" className="h-10 pl-9" aria-label="Search inventory" />
          </div>
          <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as typeof statusFilter)}>
            <SelectTrigger className="w-36" aria-label="Filter by stock status"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              {statusOptions.map((s) => (
                <SelectItem key={s} value={s}>{s === "all" ? "All statuses" : s.replace(/_/g, " ")}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="w-40" aria-label="Filter by category"><SelectValue placeholder="Category" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={sort} onValueChange={(value) => setSort(value as typeof sort)}>
            <SelectTrigger className="w-36" aria-label="Sort inventory"><SelectValue placeholder="Sort" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="name">Name A–Z</SelectItem>
              <SelectItem value="stock">Stock: low to high</SelectItem>
              <SelectItem value="price">Price: high to low</SelectItem>
              <SelectItem value="status">Status</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {error && (
        <div className="flex flex-col items-center gap-3 border border-danger-200 bg-danger-50/40 px-6 py-10 text-center sm:flex-row sm:justify-between sm:text-left">
          <p className="text-[12px] text-navy-600">{error}</p>
          <Button variant="outline" size="sm" onClick={() => setReloadKey((k) => k + 1)}>
            <RefreshCw className="h-3.5 w-3.5" /> Retry
          </Button>
        </div>
      )}

      <Panel flush className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="data-table min-w-[720px]">
            <thead>
              <tr>
                <th className="w-12 pl-4"> </th>
                <th>Product</th>
                <th className="hidden md:table-cell">Category</th>
                <th className="text-right">Price</th>
                <th className="text-center">Stock</th>
                <th className="text-center">Status</th>
                <th className="w-16 pr-4 text-right">View</th>
              </tr>
            </thead>
            <tbody>
              {loading && Array.from({ length: 6 }).map((_, i) => (
                <tr key={`sk-${i}`}><td colSpan={7} className="px-4 py-3"><div className="h-8 animate-pulse bg-navy-50" /></td></tr>
              ))}
              {!loading && filtered.map((p) => (
                <tr key={p.id} className="cursor-pointer" onClick={() => setSelectedRow(p.id)}>
                  <td className="pl-4"><ProductImage productName={p.name} categoryName={p.categoryName} imageUrl={p.imageUrl} className="h-9 w-9" size="sm" /></td>
                  <td>
                    <p className="font-semibold text-fc-earth">{p.name}</p>
                    <p className="font-mono text-[10px] text-navy-400">{p.sku}</p>
                  </td>
                  <td className="hidden text-navy-500 md:table-cell">{p.categoryName}</td>
                  <td className="tnum text-right font-semibold text-fc-earth">{formatNaira(p.price)}</td>
                  <td className={cn("tnum text-center font-semibold", p.stock === 0 ? "text-danger-600" : p.stock <= 10 ? "text-warning-700" : "text-navy-700")}>{p.stock}</td>
                  <td className="text-center"><StockStatusBadge status={p.stockStatus} /></td>
                  <td className="pr-4 text-right">
                    <Button variant="ghost" size="icon" aria-label={`View ${p.name}`} onClick={(e) => { e.stopPropagation(); setSelectedRow(p.id) }}>
                      <Package className="h-4 w-4" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!loading && filtered.length === 0 && (
            <p className="px-4 py-12 text-center text-[12px] text-fc-smoke">No products match these filters.</p>
          )}
        </div>
      </Panel>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-fc-earth/50 p-0 sm:items-center sm:p-4" onClick={() => setSelectedRow(null)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${selected.name} stock details`}
            className="w-full max-w-md border border-fc-cream-200 bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-[14px] font-bold text-fc-earth">Stock detail</h2>
              <Button variant="ghost" size="icon" onClick={() => setSelectedRow(null)} aria-label="Close"><X className="h-4 w-4" /></Button>
            </div>
            <div className="mt-3 flex items-center gap-3 border-b border-fc-cream-200 pb-4">
              <ProductImage productName={selected.name} categoryName={selected.categoryName} imageUrl={selected.imageUrl} className="h-14 w-14" />
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold text-fc-earth">{selected.name}</p>
                <p className="font-mono text-[11px] text-navy-400">{selected.sku}</p>
                <div className="mt-1.5"><StockStatusBadge status={selected.stockStatus} /></div>
              </div>
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-y-2.5 text-[12px]">
              <dt className="text-navy-500">Category</dt><dd className="text-right font-medium text-fc-earth">{selected.categoryName}</dd>
              <dt className="text-navy-500">Brand</dt><dd className="text-right font-medium text-fc-earth">{selected.brand}</dd>
              <dt className="text-navy-500">Unit</dt><dd className="text-right font-medium text-fc-earth">{selected.unit}</dd>
              <dt className="text-navy-500">Price</dt><dd className="tnum text-right font-semibold text-fc-earth">{formatNaira(selected.price)}</dd>
              <dt className="text-navy-500">On hand</dt><dd className="tnum text-right font-bold text-fc-earth">{selected.stock}</dd>
            </dl>
            <p className="mt-4 border-t border-fc-cream-200 pt-3 text-[11px] leading-relaxed text-navy-400">
              Stock movements are recorded through the warehouse picking flow. Use Products to correct a listing.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
