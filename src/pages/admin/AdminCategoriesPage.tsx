import * as React from "react"
import { useToast } from "@context/ToastContext"
import { Search, Plus, Pencil, Trash2 } from "lucide-react"
import { Button } from "@components/ui/Button"
import { Input } from "@components/ui/Input"
import { Label } from "@components/ui/Label"
import { Badge } from "@components/ui/Badge"
import { ProductImage } from "@components/shared/ProductImage"
import { Panel } from "@components/shared/Panel"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@components/ui/Dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@components/ui/Select"
import { categories } from "@data/categories"

type Aisle = (typeof categories)[number]

export function AdminCategoriesPage() {
  const { success } = useToast()
  const [search, setSearch] = React.useState("")
  const [createOpen, setCreateOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<Aisle | null>(null)
  const [form, setForm] = React.useState({ name: "", slug: "", description: "", status: "ACTIVE" })

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return categories
    return categories.filter((c) => c.name.toLowerCase().includes(q) || c.slug.toLowerCase().includes(q))
  }, [search])

  const handleCreate = () => {
    setEditing(null)
    setForm({ name: "", slug: "", description: "", status: "ACTIVE" })
    setCreateOpen(true)
  }

  const handleEdit = (c: Aisle) => {
    setEditing(c)
    setForm({ name: c.name, slug: c.slug, description: c.description, status: c.status })
    setCreateOpen(true)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setCreateOpen(false)
    setEditing(null)
    success("Category saved", `"${form.name}" has been saved.`)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <p className="text-[13px] font-semibold text-fc-earth">
          {filtered.length} aisle{filtered.length !== 1 ? "s" : ""}
          <span className="ml-2 text-[11px] font-normal text-fc-smoke">
            {categories.filter((c) => c.status === "ACTIVE").length} live · {categories.reduce((s, c) => s + c.productCount, 0)} products
          </span>
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-navy-400" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search aisles" className="h-10 pl-9" aria-label="Search categories" />
          </div>
          <Button onClick={handleCreate} className="shrink-0">
            <Plus className="h-3.5 w-3.5" /> New aisle
          </Button>
        </div>
      </div>

      <Panel flush className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="data-table min-w-[720px]">
            <thead>
              <tr>
                <th className="w-14 pl-5"> </th>
                <th>Aisle</th>
                <th className="hidden md:table-cell">Description</th>
                <th className="text-center">Products</th>
                <th className="text-center">Status</th>
                <th className="pr-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c.id} className="group">
                  <td className="pl-5">
                    <ProductImage productName={c.name} imageUrl={c.imageUrl} className="h-9 w-9" size="sm" />
                  </td>
                  <td>
                    <p className="font-semibold text-fc-earth">{c.name}</p>
                    <p className="font-mono text-[10px] text-navy-400">/{c.slug}</p>
                  </td>
                  <td className="hidden max-w-[320px] truncate text-navy-500 md:table-cell">{c.description}</td>
                  <td className="tnum text-center text-navy-700">{c.productCount}</td>
                  <td className="text-center">
                    <Badge variant={c.status === "ACTIVE" ? "success" : "default"}>{c.status === "ACTIVE" ? "Live" : "Hidden"}</Badge>
                  </td>
                  <td className="pr-5">
                    <div className="flex items-center justify-end gap-0.5 opacity-70 transition-opacity group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => handleEdit(c)}
                        className="flex h-7 w-7 items-center justify-center text-navy-500 transition-colors hover:bg-fc-cream hover:text-fc-earth"
                        aria-label={`Edit ${c.name}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => success("Category removed", `"${c.name}" was removed from the storefront.`)}
                        className="flex h-7 w-7 items-center justify-center text-navy-500 transition-colors hover:bg-danger-50 hover:text-danger-600"
                        aria-label={`Delete ${c.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <div className="px-5 py-12 text-center">
              <p className="text-[13px] font-semibold text-fc-earth">No aisle matches “{search}”.</p>
              <p className="mt-1 text-[12px] text-fc-smoke">Try a shorter term, or add a new aisle to the shop.</p>
            </div>
          )}
        </div>
      </Panel>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit aisle" : "New aisle"}</DialogTitle>
            <DialogDescription>How this section appears across the storefront.</DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={handleSubmit}>
            <div>
              <Label htmlFor="cat-name">Name</Label>
              <Input id="cat-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1.5" required />
            </div>
            <div>
              <Label htmlFor="cat-slug">Slug</Label>
              <Input id="cat-slug" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} placeholder="auto-generated from the name" className="mt-1.5" />
            </div>
            <div>
              <Label htmlFor="cat-description">Description</Label>
              <textarea
                id="cat-description"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="mt-1.5 w-full border border-navy-300 bg-white px-3 py-2 text-[13px] leading-relaxed text-fc-earth outline-none focus:border-fc-earth"
                rows={2}
              />
            </div>
            <div>
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">Live</SelectItem>
                  <SelectItem value="HIDDEN">Hidden</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="submit">Save aisle</Button>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
