import * as React from "react"
import { useToast } from "@context/ToastContext"
import { Search, Plus, Edit, Trash2, Loader2 } from "lucide-react"
import { Button } from "@components/ui/Button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@components/ui/Select"
import { Input } from "@components/ui/Input"
import { Label } from "@components/ui/Label"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@components/ui/Dialog"
import { ProductImage } from "@components/shared/ProductImage"
import { useApi } from "@services/api"
import { formatNaira } from "@lib/format"
import { StockStatusBadge } from "@components/shared/StatusBadges"

type Draft = {
  name: string; categoryId: string; brand: string; price: number; compareAtPrice: number;
  sku: string; stock: number; unit: string; description: string; status: "ACTIVE" | "ARCHIVED"
}

const blank: Draft = {
  name: "", categoryId: "", brand: "", price: 0, compareAtPrice: 0,
  sku: "", stock: 0, unit: "", description: "", status: "ACTIVE",
}

export function AdminProductsPage() {
  const { success, error } = useToast()
  const { productApi, categoryApi, brandApi } = useApi()
  const [list, setList] = React.useState<any[]>([])
  const [categories, setCategories] = React.useState<any[]>([])
  const [brands, setBrands] = React.useState<any[]>([])
  const [loading, setLoading] = React.useState(true)
  const [saving, setSaving] = React.useState(false)
  const [search, setSearch] = React.useState("")
  const [statusFilter, setStatusFilter] = React.useState<"all" | "ACTIVE" | "ARCHIVED">("all")
  const [categoryFilter, setCategoryFilter] = React.useState("all")
  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [editingId, setEditingId] = React.useState<string | null>(null)
  const [form, setForm] = React.useState<Draft>(blank)

  const load = React.useCallback(async () => {
    try {
      const [prodRes, catRes, brandRes] = await Promise.all([
        productApi.list({ status: "ALL", limit: 200 }),
        categoryApi.list(),
        brandApi.list(),
      ])
      setList(prodRes.products || [])
      setCategories(catRes || [])
      setBrands(brandRes || [])
    } catch (err) {
      console.warn("Admin products fetch failed:", err)
    } finally {
      setLoading(false)
    }
  }, [productApi, categoryApi, brandApi])

  React.useEffect(() => { load() }, [load])

  const filtered = React.useMemo(() => {
    let next = [...list]
    if (search) {
      const q = search.toLowerCase()
      next = next.filter((p) => p.name.toLowerCase().includes(q) || p.sku?.toLowerCase().includes(q))
    }
    if (statusFilter !== "all") next = next.filter((p) => p.status === statusFilter)
    if (categoryFilter !== "all") next = next.filter((p) => p.categoryId === categoryFilter)
    return next.sort((a, b) => a.name.localeCompare(b.name))
  }, [list, search, statusFilter, categoryFilter])

  const openCreate = () => {
    setEditingId(null)
    setForm({ ...blank, categoryId: categories[0]?.id || "", brand: brands[0]?.name || "" })
    setDialogOpen(true)
  }

  const openEdit = (p: any) => {
    setEditingId(p.id)
    setForm({
      name: p.name, categoryId: p.categoryId, brand: p.brand, price: p.price,
      compareAtPrice: p.compareAtPrice || 0, sku: p.sku, stock: p.stock,
      unit: p.unit, description: p.description || "", status: p.status,
    })
    setDialogOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const category = categories.find((c) => c.id === form.categoryId)
    setSaving(true)
    try {
      if (editingId) {
        await productApi.update(editingId, {
          name: form.name,
          categoryId: form.categoryId,
          categoryName: category?.name,
          brand: form.brand,
          price: form.price,
          compareAtPrice: form.compareAtPrice || null,
          sku: form.sku,
          stock: form.stock,
          unit: form.unit,
          description: form.description,
          status: form.status,
        })
        success("Product updated", `"${form.name}" has been saved.`)
      } else {
        await productApi.create({
          name: form.name,
          categoryId: form.categoryId,
          categoryName: category?.name || "",
          brand: form.brand,
          price: form.price,
          compareAtPrice: form.compareAtPrice || undefined,
          sku: form.sku || `FC-${Date.now().toString().slice(-6)}`,
          stock: form.stock,
          unit: form.unit || "each",
          description: form.description,
          imageUrl: category?.imageUrl || "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=800&q=80",
        })
        success("Product created", `"${form.name}" is now in the catalogue.`)
      }
      setDialogOpen(false)
      setEditingId(null)
      await load()
    } catch (err: any) {
      error("Could not save", err.message || "The product was not saved.")
    } finally {
      setSaving(false)
    }
  }

  const archive = async (p: any) => {
    if (!confirm(`Archive "${p.name}"? It will stop appearing in the storefront.`)) return
    try {
      await productApi.delete(p.id)
      success("Product archived", `"${p.name}" was moved out of the active catalogue.`)
      await load()
    } catch (err: any) {
      error("Could not archive", err.message || "Please try again.")
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <p className="text-[13px] font-semibold text-fc-earth">
          {filtered.length} product{filtered.length !== 1 ? "s" : ""}
          <span className="ml-2 text-[11px] font-normal text-fc-smoke">
            {list.filter((p) => p.stockStatus === "LOW_STOCK").length} low · {list.filter((p) => p.stockStatus === "OUT_OF_STOCK").length} out
          </span>
        </p>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-navy-400" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or SKU" className="h-10 pl-9" aria-label="Search products" />
          </div>
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}>
            <SelectTrigger className="w-full sm:w-32"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="ACTIVE">Active</SelectItem>
              <SelectItem value="ARCHIVED">Archived</SelectItem>
            </SelectContent>
          </Select>
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="w-full sm:w-40"><SelectValue placeholder="Category" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button onClick={openCreate} className="shrink-0"><Plus className="h-3.5 w-3.5" /> New product</Button>
        </div>
      </div>

      <div className="border border-fc-cream-200 bg-white">
        <div className="overflow-x-auto">
          <table className="data-table min-w-[760px]">
            <thead>
              <tr>
                <th className="w-14 pl-5"> </th>
                <th>Product</th>
                <th>Category</th>
                <th>Brand</th>
                <th className="text-right">Price</th>
                <th className="text-center">Stock</th>
                <th className="text-center">Status</th>
                <th className="pr-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => (
                <tr key={p.id} className="group">
                  <td className="pl-5">
                    <ProductImage
                      productName={p.name}
                      categoryName={p.categoryName}
                      imageUrl={p.imageUrl}
                      className="h-9 w-9"
                      size="sm"
                    />
                  </td>
                  <td className="max-w-[240px]">
                    <p className="truncate font-semibold text-fc-earth">{p.name}</p>
                    <p className="font-mono text-[10px] text-navy-400">{p.sku}</p>
                  </td>
                  <td className="text-navy-500">{p.categoryName}</td>
                  <td className="text-navy-500">{p.brand}</td>
                  <td className="tnum text-right font-semibold text-fc-earth">{formatNaira(p.price)}</td>
                  <td className="tnum text-center text-navy-700">{p.stock}</td>
                  <td className="text-center"><StockStatusBadge status={p.stockStatus} /></td>
                  <td className="pr-5">
                    <div className="flex items-center justify-end gap-0.5 opacity-70 transition-opacity group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        className="flex h-7 w-7 items-center justify-center text-navy-500 transition-colors hover:bg-fc-cream hover:text-fc-earth"
                        aria-label={`Edit ${p.name}`}
                      >
                        <Edit className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => archive(p)}
                        disabled={p.status === "ARCHIVED"}
                        className="flex h-7 w-7 items-center justify-center text-navy-500 transition-colors hover:bg-danger-50 hover:text-danger-600 disabled:opacity-30"
                        aria-label={`Archive ${p.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {loading && (
            <p className="flex items-center justify-center gap-2 py-10 text-[12px] text-fc-smoke">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading products…
            </p>
          )}
          {!loading && filtered.length === 0 && (
            <p className="py-10 text-center text-[12px] text-fc-smoke">No products match these filters.</p>
          )}
        </div>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit product" : "New product"}</DialogTitle>
            <DialogDescription>Pricing, stock and presentation details.</DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={handleSubmit}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><Label htmlFor="name">Product name</Label><Input id="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1.5" required /></div>
              <div><Label htmlFor="sku">SKU</Label><Input id="sku" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} className="mt-1.5" /></div>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <Label>Category</Label>
                <Select value={form.categoryId} onValueChange={(v) => setForm({ ...form, categoryId: v })}>
                  <SelectTrigger className="mt-1.5"><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>{categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label>Brand</Label>
                <Select value={form.brand} onValueChange={(v) => setForm({ ...form, brand: v })}>
                  <SelectTrigger className="mt-1.5"><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>{brands.map((b) => <SelectItem key={b.id} value={b.name}>{b.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div><Label htmlFor="unit">Unit</Label><Input id="unit" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} placeholder="1kg, 500g, each" className="mt-1.5" /></div>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div><Label htmlFor="price">Price (₦)</Label><Input id="price" type="number" value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} className="mt-1.5" required /></div>
              <div><Label htmlFor="compareAt">Compare at (₦)</Label><Input id="compareAt" type="number" value={form.compareAtPrice} onChange={(e) => setForm({ ...form, compareAtPrice: Number(e.target.value) })} className="mt-1.5" /></div>
              <div><Label htmlFor="stock">Stock quantity</Label><Input id="stock" type="number" value={form.stock} onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })} className="mt-1.5" /></div>
            </div>
            <div><Label htmlFor="description">Description</Label><textarea id="description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-1.5 w-full border border-navy-300 bg-white px-3 py-2 text-[13px] leading-relaxed text-fc-earth outline-none focus:border-fc-earth" rows={3} /></div>
            <div>
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as "ACTIVE" | "ARCHIVED" })}>
                <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">Active</SelectItem>
                  <SelectItem value="ARCHIVED">Archived</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save product"}</Button>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
