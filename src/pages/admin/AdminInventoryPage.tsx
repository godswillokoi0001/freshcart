import * as React from "react"
import { Search, Package, X, Loader2 } from "lucide-react"
import { useToast } from "@context/ToastContext"
import { Button } from "@components/ui/Button"
import { Input } from "@components/ui/Input"
import { Label } from "@components/ui/Label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@components/ui/Select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@components/ui/Dialog"
import { StockStatusBadge } from "@components/shared/StatusBadges"
import { ProductImage } from "@components/shared/ProductImage"
import { useApi } from "@services/api"
import { formatNaira } from "@lib/format"

const statusOptions = ["all", "IN_STOCK", "LOW_STOCK", "OUT_OF_STOCK"] as const

export function AdminInventoryPage() {
  const { success, error } = useToast()
  const { inventoryApi } = useApi()
  const [products, setProducts] = React.useState<any[]>([])
  const [loading, setLoading] = React.useState(true)
  const [query, setQuery] = React.useState("")
  const [statusFilter, setStatusFilter] = React.useState<typeof statusOptions[number]>("all")
  const [categoryFilter, setCategoryFilter] = React.useState("all")
  const [sort, setSort] = React.useState<"name" | "stock" | "price" | "status">("name")
  const [selected, setSelected] = React.useState<any>(null)
  const [adjustment, setAdjustment] = React.useState("")
  const [saving, setSaving] = React.useState(false)

  const load = React.useCallback(async () => {
    try {
      const res = await inventoryApi.get()
      setProducts(res.items || [])
    } catch (err) {
      console.warn("Admin inventory data fetch failed:", err)
    } finally {
      setLoading(false)
    }
  }, [inventoryApi])

  React.useEffect(() => { load() }, [load])

  const categories = React.useMemo(
    () => [...new Set(products.map((p) => p.categoryName).filter(Boolean))].sort(),
    [products]
  )

  const filtered = React.useMemo(() => {
    let list = [...products]
    if (query) {
      const q = query.toLowerCase()
      list = list.filter((p) => p.name.toLowerCase().includes(q) || p.sku?.toLowerCase().includes(q))
    }
    if (statusFilter !== "all") list = list.filter((p) => p.stockStatus === statusFilter)
    if (categoryFilter !== "all") list = list.filter((p) => p.categoryName === categoryFilter)
    switch (sort) {
      case "stock": list.sort((a, b) => a.stock - b.stock); break
      case "price": list.sort((a, b) => b.price - a.price); break
      case "status": list.sort((a, b) => a.stockStatus.localeCompare(b.stockStatus)); break
      default: list.sort((a, b) => a.name.localeCompare(b.name));
    }
    return list
  }, [products, query, statusFilter, categoryFilter, sort])

  const handleAdjust = async () => {
    const value = Number(adjustment)
    if (!selected || !Number.isInteger(value) || value === 0) {
      error("Invalid adjustment", "Enter a non-zero whole number. Use a minus sign to reduce stock.")
      return
    }
    setSaving(true)
    try {
      await inventoryApi.adjust(selected.id, value, value > 0 ? "STOCK_IN" : "MANUAL_ADJUSTMENT")
      success("Stock adjusted", `${selected.name} updated by ${value > 0 ? "+" : ""}${value} units.`)
      setSelected(null)
      setAdjustment("")
      await load()
    } catch (err: any) {
      error("Adjustment failed", err.message || "Please try again.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <p className="shrink-0 text-[13px] font-semibold text-fc-earth">
          {filtered.length} product{filtered.length !== 1 ? "s" : ""}
          <span className="ml-2 text-[11px] font-normal text-fc-smoke">
            {products.filter((p) => p.stockStatus === "LOW_STOCK").length} low · {products.filter((p) => p.stockStatus === "OUT_OF_STOCK").length} out
          </span>
        </p>
        <div className="flex flex-wrap gap-2">
          <div className="relative min-w-0 flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-navy-400" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name or SKU…" className="h-10 pl-9" aria-label="Search inventory" />
          </div>
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}>
            <SelectTrigger className="w-36"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              {statusOptions.map((s) => <SelectItem key={s} value={s}>{s === "all" ? "All statuses" : s.replace("_", " ").toLowerCase()}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="w-40"><SelectValue placeholder="Category" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {categories.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={sort} onValueChange={(v) => setSort(v as typeof sort)}>
            <SelectTrigger className="w-36"><SelectValue placeholder="Sort" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="name">Name A–Z</SelectItem>
              <SelectItem value="stock">Stock: low first</SelectItem>
              <SelectItem value="price">Price: high first</SelectItem>
              <SelectItem value="status">Status</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="border border-fc-cream-200 bg-white">
        <div className="overflow-x-auto">
          <table className="data-table min-w-[720px]">
            <thead>
              <tr>
                <th className="w-12 pl-5"> </th>
                <th>Product</th>
                <th>Category</th>
                <th className="text-right">Price</th>
                <th className="text-center">Stock</th>
                <th className="text-center">Status</th>
                <th className="pr-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => (
                <tr key={p.id}>
                  <td className="pl-5">
                    <ProductImage productName={p.name} categoryName={p.categoryName} imageUrl={p.imageUrl} className="h-8 w-8" size="sm" />
                  </td>
                  <td>
                    <p className="font-semibold text-fc-earth">{p.name}</p>
                    <p className="font-mono text-[10px] text-navy-400">{p.sku}</p>
                  </td>
                  <td className="text-navy-500">{p.categoryName}</td>
                  <td className="tnum text-right font-semibold text-fc-earth">{formatNaira(p.price)}</td>
                  <td className="tnum text-center">{p.stock}</td>
                  <td className="text-center"><StockStatusBadge status={p.stockStatus} /></td>
                  <td className="pr-5 text-right">
                    <button
                      type="button"
                      onClick={() => { setSelected(p); setAdjustment("") }}
                      className="inline-flex items-center gap-1.5 border border-navy-200 px-2.5 py-1.5 text-[11px] font-semibold text-fc-earth transition-colors hover:border-fc-earth"
                    >
                      <Package className="h-3 w-3" /> Adjust
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {loading && (
            <p className="flex items-center justify-center gap-2 py-10 text-[12px] text-fc-smoke">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading inventory…
            </p>
          )}
          {!loading && filtered.length === 0 && (
            <p className="py-10 text-center text-[12px] text-fc-smoke">No products match these filters.</p>
          )}
        </div>
      </div>

      <Dialog open={!!selected} onOpenChange={(open) => { if (!open) setSelected(null) }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Adjust stock</DialogTitle>
            <DialogDescription>Update the recorded quantity for this product.</DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div className="flex items-center gap-3 border border-fc-cream-200 bg-fc-chalk/60 p-3">
                <ProductImage productName={selected.name} categoryName={selected.categoryName} imageUrl={selected.imageUrl} className="h-12 w-12" size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-fc-earth">{selected.name}</p>
                  <p className="text-[11px] text-fc-smoke">{selected.sku} · {selected.stock} in stock</p>
                </div>
              </div>
              <div>
                <Label htmlFor="adjustment">Adjustment</Label>
                <Input
                  id="adjustment"
                  type="number"
                  value={adjustment}
                  onChange={(e) => setAdjustment(e.target.value)}
                  placeholder="e.g. 24 or -6"
                  className="mt-1.5"
                />
                <p className="mt-1.5 text-[11px] text-fc-smoke">Positive adds stock, negative removes it.</p>
              </div>
              <DialogFooter>
                <Button onClick={handleAdjust} disabled={saving}>{saving ? "Saving…" : "Save adjustment"}</Button>
                <Button variant="outline" onClick={() => setSelected(null)}>Cancel</Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
