import * as React from "react"
import { useToast } from "@context/ToastContext"
import { Search, Plus, Edit, Trash2, Loader2 } from "lucide-react"
import { Button } from "@components/ui/Button"
import { Input } from "@components/ui/Input"
import { Label } from "@components/ui/Label"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@components/ui/Dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@components/ui/Select"
import { Badge } from "@components/ui/Badge"
import { useApi } from "@services/api"

type Draft = { name: string; description: string; status: "ACTIVE" | "HIDDEN" }

const blank: Draft = { name: "", description: "", status: "ACTIVE" }

export function AdminCategoriesPage() {
  const { success, error } = useToast()
  const { categoryApi } = useApi()
  const [categories, setCategories] = React.useState<any[]>([])
  const [loading, setLoading] = React.useState(true)
  const [saving, setSaving] = React.useState(false)
  const [search, setSearch] = React.useState("")
  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [editingId, setEditingId] = React.useState<string | null>(null)
  const [form, setForm] = React.useState<Draft>(blank)

  const load = React.useCallback(async () => {
    try {
      const rows = await categoryApi.list()
      setCategories(Array.isArray(rows) ? rows : [])
    } catch (err) {
      console.warn("Category fetch failed:", err)
    } finally {
      setLoading(false)
    }
  }, [categoryApi])

  React.useEffect(() => { load() }, [load])

  const filtered = React.useMemo(
    () => categories.filter((c) => c.name.toLowerCase().includes(search.toLowerCase())),
    [categories, search]
  )

  const handleCreate = () => {
    setEditingId(null)
    setForm(blank)
    setDialogOpen(true)
  }

  const handleEdit = (c: any) => {
    setEditingId(c.id)
    setForm({ name: c.name, description: c.description || "", status: c.status || "ACTIVE" })
    setDialogOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      if (editingId) {
        await categoryApi.update(editingId, form)
        success("Category updated", `"${form.name}" has been saved.`)
      } else {
        await categoryApi.create(form)
        success("Category created", `"${form.name}" is now available.`)
      }
      setDialogOpen(false)
      setEditingId(null)
      await load()
    } catch (err: any) {
      error("Could not save", err.message || "Please try again.")
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (c: any) => {
    if (!confirm(`Delete "${c.name}"? Products keep their category label but the aisle is removed.`)) return
    try {
      await categoryApi.delete(c.id)
      success("Category deleted", `"${c.name}" was removed.`)
      await load()
    } catch (err: any) {
      error("Could not delete", err.message || "Please try again.")
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <p className="text-[13px] font-semibold text-fc-earth">
          {filtered.length} categor{filtered.length !== 1 ? "ies" : "y"}
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-60">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-navy-400" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search categories…" className="h-10 pl-9" aria-label="Search categories" />
          </div>
          <Button onClick={handleCreate}><Plus className="h-3.5 w-3.5" /> New category</Button>
        </div>
      </div>

      <div className="border border-fc-cream-200 bg-white">
        <div className="overflow-x-auto">
          <table className="data-table min-w-[550px]">
            <thead>
              <tr>
                <th className="pl-5">Name</th>
                <th>Slug</th>
                <th className="text-center">Products</th>
                <th>Status</th>
                <th className="pr-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c.id} className="group">
                  <td className="pl-5 font-semibold text-fc-earth">{c.name}</td>
                  <td className="font-mono text-[11px] text-navy-500">{c.slug}</td>
                  <td className="tnum text-center text-navy-600">{c.productCount ?? 0}</td>
                  <td>
                    <Badge variant={c.status === "ACTIVE" ? "success" : "default"}>
                      {(c.status || "ACTIVE").toLowerCase()}
                    </Badge>
                  </td>
                  <td className="pr-5">
                    <div className="flex items-center justify-end gap-0.5 opacity-70 transition-opacity group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => handleEdit(c)}
                        className="flex h-7 w-7 items-center justify-center text-navy-500 transition-colors hover:bg-fc-cream hover:text-fc-earth"
                        aria-label={`Edit ${c.name}`}
                      >
                        <Edit className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(c)}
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
          {loading && (
            <p className="flex items-center justify-center gap-2 py-10 text-[12px] text-fc-smoke">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading categories…
            </p>
          )}
          {!loading && filtered.length === 0 && (
            <p className="py-10 text-center text-[12px] text-fc-smoke">No categories found.</p>
          )}
        </div>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit category" : "New category"}</DialogTitle>
          </DialogHeader>
          <form className="space-y-4" onSubmit={handleSubmit}>
            <div><Label htmlFor="name">Name</Label><Input id="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1.5" required /></div>
            <div>
              <Label htmlFor="description">Description</Label>
              <textarea
                id="description"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="mt-1.5 w-full border border-navy-300 bg-white px-3 py-2 text-[13px] leading-relaxed text-fc-earth outline-none focus:border-fc-earth"
                rows={2}
              />
            </div>
            <div>
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as "ACTIVE" | "HIDDEN" })}>
                <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">Active</SelectItem>
                  <SelectItem value="HIDDEN">Hidden</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
