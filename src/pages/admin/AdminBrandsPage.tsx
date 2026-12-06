import * as React from "react"
import { useToast } from "@context/ToastContext"
import { Search, Plus, Pencil, Trash2 } from "lucide-react"
import { Button } from "@components/ui/Button"
import { Input } from "@components/ui/Input"
import { Label } from "@components/ui/Label"
import { Badge } from "@components/ui/Badge"
import { Panel } from "@components/shared/Panel"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@components/ui/Dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@components/ui/Select"
import { brands } from "@data/categories"

type Brand = (typeof brands)[number]

export function AdminBrandsPage() {
  const { success } = useToast()
  const [search, setSearch] = React.useState("")
  const [createOpen, setCreateOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<Brand | null>(null)
  const [form, setForm] = React.useState({ name: "", logoUrl: "", status: "ACTIVE" })

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return brands
    return brands.filter((b) => b.name.toLowerCase().includes(q))
  }, [search])

  const handleCreate = () => {
    setEditing(null)
    setForm({ name: "", logoUrl: "", status: "ACTIVE" })
    setCreateOpen(true)
  }

  const handleEdit = (b: Brand) => {
    setEditing(b)
    setForm({ name: b.name, logoUrl: b.logoUrl || "", status: b.status })
    setCreateOpen(true)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setCreateOpen(false)
    setEditing(null)
    success("Brand saved", `"${form.name}" has been saved.`)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <p className="text-[13px] font-semibold text-fc-earth">
          {filtered.length} brand{filtered.length !== 1 ? "s" : ""}
          <span className="ml-2 text-[11px] font-normal text-fc-smoke">
            {brands.reduce((s, b) => s + b.productCount, 0)} products across the range
          </span>
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-navy-400" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search brands" className="h-10 pl-9" aria-label="Search brands" />
          </div>
          <Button onClick={handleCreate} className="shrink-0">
            <Plus className="h-3.5 w-3.5" /> New brand
          </Button>
        </div>
      </div>

      <Panel flush className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="data-table min-w-[620px]">
            <thead>
              <tr>
                <th className="w-14 pl-5"> </th>
                <th>Brand</th>
                <th className="text-center">Products</th>
                <th className="text-center">Status</th>
                <th className="pr-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((b) => (
                <tr key={b.id} className="group">
                  <td className="pl-5">
                    {b.logoUrl ? (
                      <img src={b.logoUrl} alt="" className="h-9 w-9 border border-fc-cream-200 bg-white object-contain p-1" />
                    ) : (
                      <span className="flex h-9 w-9 items-center justify-center bg-fc-cream font-display text-[12px] italic text-fc-earth">
                        {b.name.slice(0, 2)}
                      </span>
                    )}
                  </td>
                  <td className="font-semibold text-fc-earth">{b.name}</td>
                  <td className="tnum text-center text-navy-700">{b.productCount}</td>
                  <td className="text-center">
                    <Badge variant={b.status === "ACTIVE" ? "success" : "default"}>{b.status === "ACTIVE" ? "Live" : "Hidden"}</Badge>
                  </td>
                  <td className="pr-5">
                    <div className="flex items-center justify-end gap-0.5 opacity-70 transition-opacity group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => handleEdit(b)}
                        className="flex h-7 w-7 items-center justify-center text-navy-500 transition-colors hover:bg-fc-cream hover:text-fc-earth"
                        aria-label={`Edit ${b.name}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => success("Brand removed", `"${b.name}" was removed from the supplier list.`)}
                        className="flex h-7 w-7 items-center justify-center text-navy-500 transition-colors hover:bg-danger-50 hover:text-danger-600"
                        aria-label={`Delete ${b.name}`}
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
              <p className="text-[13px] font-semibold text-fc-earth">No brand matches “{search}”.</p>
              <p className="mt-1 text-[12px] text-fc-smoke">Check the spelling, or add the brand you buy from.</p>
            </div>
          )}
        </div>
      </Panel>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit brand" : "New brand"}</DialogTitle>
            <DialogDescription>Brands group products on the shelf and in filters.</DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={handleSubmit}>
            <div>
              <Label htmlFor="brand-name">Brand name</Label>
              <Input id="brand-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1.5" required />
            </div>
            <div>
              <Label htmlFor="brand-logo">Logo URL (optional)</Label>
              <Input id="brand-logo" value={form.logoUrl} onChange={(e) => setForm({ ...form, logoUrl: e.target.value })} placeholder="https://…" className="mt-1.5" />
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
              <Button type="submit">Save brand</Button>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
