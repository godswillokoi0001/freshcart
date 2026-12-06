import * as React from "react"
import { useToast } from "@context/ToastContext"
import { Search, Plus, Pencil, Archive, RefreshCw } from "lucide-react"
import { Button } from "@components/ui/Button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@components/ui/Select"
import { Input } from "@components/ui/Input"
import { Label } from "@components/ui/Label"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@components/ui/Dialog"
import { ProductImage } from "@components/shared/ProductImage"
import { Panel } from "@components/shared/Panel"
import { useApi } from "@services/api"
import { formatNaira } from "@lib/format"
import { StockStatusBadge } from "@components/shared/StatusBadges"
import type { Product } from "@app-types/index"

interface Draft {
  name: string
  categoryId: string
  brand: string
  price: number
  compareAtPrice: number
  sku: string
  stock: number
  unit: string
  description: string
  imageUrl: string
  status: "ACTIVE" | "ARCHIVED"
}

const blank: Draft = {
  name: "", categoryId: "", brand: "", price: 0, compareAtPrice: 0,
  sku: "", stock: 0, unit: "", description: "", imageUrl: "", status: "ACTIVE",
}

export function AdminProductsPage() {
  const { success, error: toastError } = useToast()
  const { productApi, categoryApi, brandApi } = useApi()

  const [list, setList] = React.useState<Product[]>([])
  const [categories, setCategories] = React.useState<any[]>([])
  const [brands, setBrands] = React.useState<any[]>([])
  const [loading, setLoading] = React.useState(true)
  const [loadError, setLoadError] = React.useState<string | null>(null)
  const [reloadKey, setReloadKey] = React.useState(0)

  const [search, setSearch] = React.useState("")
  const [statusFilter, setStatusFilter] = React.useState<"all" | "ACTIVE" | "ARCHIVED">("all")
  const [categoryFilter, setCategoryFilter] = React.useState("all")
  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [editingId, setEditingId] = React.useState<string | null>(null)
  const [saving, setSaving] = React.useState(false)
  const [form, setForm] = React.useState<Draft>(blank)

  React.useEffect(() => {
    let cancelled = false
    const load = async () => {
      setLoading(true)
      setLoadError(null)
      try {
        const [prodRes, catRes, brandRes] = await Promise.all([
          productApi.list({ status: "ALL", limit: 200 }),
          categoryApi.list(),
          brandApi.list(),
        ])
        if (cancelled) return
        setList((prodRes.products || []) as Product[])
        setCategories(Array.isArray(catRes) ? catRes : [])
        setBrands(Array.isArray(brandRes) ? brandRes : [])
      } catch (err: any) {
        if (!cancelled) setLoadError(err?.message || "Could not load the catalogue.")
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [productApi, categoryApi, brandApi, reloadKey])

  const filtered = React.useMemo(() => {
    let next = [...list]
    if (search) {
      const q = search.toLowerCase()
      next = next.filter((p) => p.name.toLowerCase().includes(q) || (p.sku || "").toLowerCase().includes(q))
    }
    if (statusFilter !== "all") next = next.filter((p) => p.status === statusFilter)
    if (categoryFilter !== "all") next = next.filter((p) => p.categoryId === categoryFilter)
    return next.sort((a, b) => a.name.localeCompare(b.name))
  }, [list, search, statusFilter, categoryFilter])

  const openCreate = () => {
    setEditingId(null)
    setForm(blank)
    setDialogOpen(true)
  }

  const openEdit = (p: Product) => {
    setEditingId(p.id)
    setForm({
      name: p.name,
      categoryId: p.categoryId,
      brand: p.brand,
      price: p.price,
      compareAtPrice: p.compareAtPrice || 0,
      sku: p.sku,
      stock: p.stock,
      unit: p.unit,
      description: p.description,
      imageUrl: p.imageUrl,
      status: p.status,
    })
    setDialogOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.categoryId) {
      toastError("Category required", "Choose the aisle this product belongs to.")
      return
    }
    if (!editingId && !form.imageUrl.trim()) {
      toastError("Image required", "Add a product image URL so it can appear in the storefront.")
      return
    }
    setSaving(true)
    const category = categories.find((c) => c.id === form.categoryId)
    try {
      if (editingId) {
        const updated = await productApi.update(editingId, {
          ...form,
          categoryId: form.categoryId,
          categoryName: category?.name ?? undefined,
          compareAtPrice: form.compareAtPrice || null,
        })
        setList((prev) => prev.map((p) => (p.id === editingId ? { ...p, ...(updated?.product ?? updated) } : p)))
        success("Product updated", `"${form.name}" has been saved.`)
      } else {
        const created = await productApi.create({
          ...form,
          categoryId: form.categoryId,
          categoryName: category?.name ?? "",
          compareAtPrice: form.compareAtPrice || null,
        })
        const product = created?.product ?? created
        if (product?.id) setList((prev) => [product as Product, ...prev])
        success("Product created", `"${form.name}" is now in the catalogue.`)
      }
      setDialogOpen(false)
      setEditingId(null)
    } catch (err: any) {
      toastError("Could not save product", err?.message || "The server rejected this product.")
    } finally {
      setSaving(false)
    }
  }

  const archive = async (p: Product) => {
    if (!confirm(`Archive "${p.name}"? It will stop appearing in the storefront.`)) return
    try {
      await productApi.update(p.id, { status: "ARCHIVED" })
      setList((prev) => prev.map((x) => (x.id === p.id ? { ...x, status: "ARCHIVED" } : x)))
      success("Product archived", `"${p.name}" was moved out of the active catalogue.`)
    } catch (err: any) {
      toastError("Could not archive", err?.message || "The server rejected the change.")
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
            <SelectTrigger className="w-full sm:w-32" aria-label="Filter by status"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="ACTIVE">Active</SelectItem>
              <SelectItem value="ARCHIVED">Archived</SelectItem>
            </SelectContent>
          </Select>
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="w-full sm:w-40" aria-label="Filter by category"><SelectValue placeholder="Category" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button onClick={openCreate} className="shrink-0"><Plus className="h-3.5 w-3.5" /> New product</Button>
        </div>
      </div>

      {loadError ? (
        <div className="border border-danger-200 bg-danger-50/40 px-6 py-12 text-center">
          <p className="text-[13px] font-bold text-fc-earth">Catalogue unavailable</p>
          <p className="mx-auto mt-1.5 max-w-sm text-[12px] text-navy-600">{loadError}</p>
          <Button variant="outline" className="mt-4" onClick={() => setReloadKey((k) => k + 1)}>
            <RefreshCw className="h-3.5 w-3.5" /> Retry
          </Button>
        </div>
      ) : (
        <Panel flush className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="data-table min-w-[760px]">
              <thead>
                <tr>
                  <th className="w-14 pl-5"> </th>
                  <th>Product</th>
                  <th className="hidden md:table-cell">Category</th>
                  <th className="hidden lg:table-cell">Brand</th>
                  <th className="text-right">Price</th>
                  <th className="text-center">Stock</th>
                  <th className="text-center">Status</th>
                  <th className="pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading &&
                  Array.from({ length: 6 }).map((_, i) => (
                    <tr key={`sk-${i}`}>
                      <td colSpan={8} className="px-5 py-3"><div className="h-8 animate-pulse bg-navy-50" /></td>
                    </tr>
                  ))}
                {!loading && filtered.map((p) => (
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
                    <td className="hidden text-navy-500 md:table-cell">{p.categoryName}</td>
                    <td className="hidden text-navy-500 lg:table-cell">{p.brand}</td>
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
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => archive(p)}
                          disabled={p.status === "ARCHIVED"}
                          className="flex h-7 w-7 items-center justify-center text-navy-500 transition-colors hover:bg-danger-50 hover:text-danger-600 disabled:opacity-30"
                          aria-label={`Archive ${p.name}`}
                        >
                          <Archive className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!loading && filtered.length === 0 && (
              <div className="px-5 py-12 text-center">
                <p className="text-[13px] font-semibold text-fc-earth">No products match these filters.</p>
                <p className="mt-1 text-[12px] text-fc-smoke">Clear the search or add a new product to this aisle.</p>
              </div>
            )}
          </div>
        </Panel>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit product" : "New product"}</DialogTitle>
            <DialogDescription>Pricing, stock and presentation details.</DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={handleSubmit}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><Label htmlFor="name">Product name</Label><Input id="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1.5" required /></div>
              <div><Label htmlFor="sku">SKU</Label><Input id="sku" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} className="mt-1.5" required /></div>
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
              <div><Label htmlFor="price">Price (₦)</Label><Input id="price" type="number" min={0} value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} className="mt-1.5" required /></div>
              <div><Label htmlFor="compareAt">Compare at (₦)</Label><Input id="compareAt" type="number" min={0} value={form.compareAtPrice} onChange={(e) => setForm({ ...form, compareAtPrice: Number(e.target.value) })} className="mt-1.5" /></div>
              <div><Label htmlFor="stock">Stock quantity</Label><Input id="stock" type="number" min={0} value={form.stock} onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })} className="mt-1.5" /></div>
            </div>
            <div>
              <Label htmlFor="imageUrl">Image URL</Label>
              <Input id="imageUrl" value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} placeholder="https://…" className="mt-1.5" />
              <p className="mt-1 text-[11px] text-navy-400">Use a square, clear product photograph. Leave blank when editing to keep the current image.</p>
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
