import * as React from "react"
import { useToast } from "@context/ToastContext"
import { Search, Plus, Pencil, Trash2 } from "lucide-react"
import { Button } from "@components/ui/Button"
import { Input } from "@components/ui/Input"
import { Label } from "@components/ui/Label"
import { Badge } from "@components/ui/Badge"
import { Panel } from "@components/shared/Panel"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@components/ui/Select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@components/ui/Dialog"
import { promotions } from "@data/admin"
import { formatDate } from "@lib/format"

const types = ["all", "DISCOUNT", "BANNER", "BUNDLE"] as const
const statuses = ["all", "ACTIVE", "SCHEDULED", "ENDED"] as const

type Promotion = (typeof promotions)[number]
type TypeFilter = (typeof types)[number]
type StatusFilter = (typeof statuses)[number]

const isoHour = (offsetDays: number) => new Date(Date.now() + offsetDays * 86400000).toISOString().slice(0, 16)

const blankForm = () => ({
  title: "",
  description: "",
  type: "DISCOUNT",
  status: "ACTIVE",
  startDate: isoHour(0),
  endDate: isoHour(30),
  bannerUrl: undefined as string | undefined,
})

export function AdminPromotionsPage() {
  const { success } = useToast()
  const [search, setSearch] = React.useState("")
  const [typeFilter, setTypeFilter] = React.useState<TypeFilter>("all")
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>("all")
  const [createOpen, setCreateOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<Promotion | null>(null)
  const [form, setForm] = React.useState(blankForm)

  const filtered = React.useMemo(() => {
    let list = [...promotions]
    if (search) {
      const q = search.toLowerCase()
      list = list.filter((p) => p.title.toLowerCase().includes(q))
    }
    if (typeFilter !== "all") list = list.filter((p) => p.type === typeFilter)
    if (statusFilter !== "all") list = list.filter((p) => p.status === statusFilter)
    return list.sort((a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime())
  }, [search, typeFilter, statusFilter])

  const handleCreate = () => {
    setEditing(null)
    setForm(blankForm())
    setCreateOpen(true)
  }

  const handleEdit = (p: Promotion) => {
    setEditing(p)
    setForm({
      title: p.title,
      description: p.description,
      type: p.type,
      status: p.status,
      startDate: p.startDate.slice(0, 16),
      endDate: p.endDate.slice(0, 16),
      bannerUrl: p.bannerUrl ?? undefined,
    })
    setCreateOpen(true)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setCreateOpen(false)
    setEditing(null)
    success("Promotion saved", `"${form.title}" has been saved.`)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <p className="text-[13px] font-semibold text-fc-earth">
          {filtered.length} promotion{filtered.length !== 1 ? "s" : ""}
          <span className="ml-2 text-[11px] font-normal text-fc-smoke">
            {promotions.filter((p) => p.status === "ACTIVE").length} running · {promotions.filter((p) => p.status === "SCHEDULED").length} scheduled
          </span>
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-navy-400" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search promotions" className="h-10 pl-9" aria-label="Search promotions" />
          </div>
          <Select value={typeFilter} onValueChange={(v) => setTypeFilter(v as TypeFilter)}>
            <SelectTrigger className="w-full sm:w-32" aria-label="Filter by type"><SelectValue placeholder="Type" /></SelectTrigger>
            <SelectContent>
              {types.map((t) => <SelectItem key={t} value={t}>{t === "all" ? "All types" : t.charAt(0) + t.slice(1).toLowerCase()}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as StatusFilter)}>
            <SelectTrigger className="w-full sm:w-32" aria-label="Filter by status"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              {statuses.map((s) => <SelectItem key={s} value={s}>{s === "all" ? "All" : s.charAt(0) + s.slice(1).toLowerCase()}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button onClick={handleCreate} className="shrink-0">
            <Plus className="h-3.5 w-3.5" /> New promotion
          </Button>
        </div>
      </div>

      <Panel flush className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="data-table min-w-[720px]">
            <thead>
              <tr>
                <th className="w-20 pl-5">Banner</th>
                <th>Promotion</th>
                <th className="hidden sm:table-cell">Type</th>
                <th className="text-center">Status</th>
                <th className="hidden md:table-cell">Runs</th>
                <th className="pr-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => (
                <tr key={p.id} className="group">
                  <td className="pl-5">
                    {p.bannerUrl ? (
                      <img src={p.bannerUrl} alt="" className="h-9 w-14 border border-fc-cream-200 object-cover" />
                    ) : (
                      <span className="flex h-9 w-14 items-center justify-center border border-dashed border-fc-cream-300 text-[9px] uppercase tracking-[0.1em] text-navy-400">
                        None
                      </span>
                    )}
                  </td>
                  <td className="max-w-[320px]">
                    <p className="truncate font-semibold text-fc-earth">{p.title}</p>
                    <p className="truncate text-[11px] text-fc-smoke">{p.description}</p>
                  </td>
                  <td className="hidden text-navy-500 sm:table-cell">{p.type.charAt(0) + p.type.slice(1).toLowerCase()}</td>
                  <td className="text-center">
                    <Badge variant={p.status === "ACTIVE" ? "success" : p.status === "SCHEDULED" ? "info" : "default"}>
                      {p.status.charAt(0) + p.status.slice(1).toLowerCase()}
                    </Badge>
                  </td>
                  <td className="hidden whitespace-nowrap text-[12px] text-navy-500 md:table-cell">
                    {formatDate(p.startDate)} — {formatDate(p.endDate)}
                  </td>
                  <td className="pr-5">
                    <div className="flex items-center justify-end gap-0.5 opacity-70 transition-opacity group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => handleEdit(p)}
                        className="flex h-7 w-7 items-center justify-center text-navy-500 transition-colors hover:bg-fc-cream hover:text-fc-earth"
                        aria-label={`Edit ${p.title}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => success("Promotion removed", `"${p.title}" was removed.`)}
                        className="flex h-7 w-7 items-center justify-center text-navy-500 transition-colors hover:bg-danger-50 hover:text-danger-600"
                        aria-label={`Delete ${p.title}`}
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
              <p className="text-[13px] font-semibold text-fc-earth">No promotion matches these filters.</p>
              <p className="mt-1 text-[12px] text-fc-smoke">Clear a filter or start a campaign for the next season.</p>
            </div>
          )}
        </div>
      </Panel>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit promotion" : "New promotion"}</DialogTitle>
            <DialogDescription>Campaigns appear in the storefront while they are active.</DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={handleSubmit}>
            <div>
              <Label htmlFor="promo-title">Title</Label>
              <Input id="promo-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="mt-1.5" required />
            </div>
            <div>
              <Label htmlFor="promo-description">Description</Label>
              <textarea
                id="promo-description"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="mt-1.5 w-full border border-navy-300 bg-white px-3 py-2 text-[13px] leading-relaxed text-fc-earth outline-none focus:border-fc-earth"
                rows={2}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>Type</Label>
                <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v })}>
                  <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {types.filter((t) => t !== "all").map((t) => (
                      <SelectItem key={t} value={t}>{t.charAt(0) + t.slice(1).toLowerCase()}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Status</Label>
                <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                  <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {statuses.filter((s) => s !== "all").map((s) => (
                      <SelectItem key={s} value={s}>{s.charAt(0) + s.slice(1).toLowerCase()}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="promo-start">Starts</Label>
                <Input id="promo-start" type="datetime-local" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className="mt-1.5" required />
              </div>
              <div>
                <Label htmlFor="promo-end">Ends</Label>
                <Input id="promo-end" type="datetime-local" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} className="mt-1.5" required />
              </div>
            </div>
            <div>
              <Label htmlFor="promo-banner">Banner image URL (optional)</Label>
              <Input id="promo-banner" value={form.bannerUrl ?? ""} onChange={(e) => setForm({ ...form, bannerUrl: e.target.value || undefined })} placeholder="https://…" className="mt-1.5" />
            </div>
            <DialogFooter>
              <Button type="submit">Save promotion</Button>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
