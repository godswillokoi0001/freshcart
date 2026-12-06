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
import { coupons } from "@data/admin"
import { formatNaira, formatDate } from "@lib/format"

const types = ["all", "PERCENTAGE", "FIXED"] as const
const statuses = ["all", "ACTIVE", "EXPIRED", "DISABLED"] as const

type Coupon = (typeof coupons)[number]
type TypeFilter = (typeof types)[number]
type StatusFilter = (typeof statuses)[number]

const defaultExpiry = () => new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 16)

const blankForm = () => ({
  code: "",
  discountType: "PERCENTAGE",
  discountValue: 10,
  minOrder: 0,
  expiresAt: defaultExpiry(),
  usageLimit: 0,
  status: "ACTIVE",
})

export function AdminCouponsPage() {
  const { success } = useToast()
  const [search, setSearch] = React.useState("")
  const [typeFilter, setTypeFilter] = React.useState<TypeFilter>("all")
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>("all")
  const [createOpen, setCreateOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<Coupon | null>(null)
  const [form, setForm] = React.useState(blankForm)

  const filtered = React.useMemo(() => {
    let list = [...coupons]
    if (search) {
      const q = search.toLowerCase()
      list = list.filter((c) => c.code.toLowerCase().includes(q))
    }
    if (typeFilter !== "all") list = list.filter((c) => c.discountType === typeFilter)
    if (statusFilter !== "all") list = list.filter((c) => c.status === statusFilter)
    return list.sort((a, b) => new Date(b.expiresAt).getTime() - new Date(a.expiresAt).getTime())
  }, [search, typeFilter, statusFilter])

  const handleCreate = () => {
    setEditing(null)
    setForm(blankForm())
    setCreateOpen(true)
  }

  const handleEdit = (c: Coupon) => {
    setEditing(c)
    setForm({
      code: c.code,
      discountType: c.discountType,
      discountValue: c.discountValue,
      minOrder: c.minOrder,
      expiresAt: c.expiresAt.slice(0, 16),
      usageLimit: c.usageLimit,
      status: c.status,
    })
    setCreateOpen(true)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setCreateOpen(false)
    setEditing(null)
    success("Coupon saved", `"${form.code}" has been saved.`)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <p className="text-[13px] font-semibold text-fc-earth">
          {filtered.length} coupon{filtered.length !== 1 ? "s" : ""}
          <span className="ml-2 text-[11px] font-normal text-fc-smoke">
            {coupons.filter((c) => c.status === "ACTIVE").length} active · {coupons.reduce((s, c) => s + c.usedCount, 0)} redemptions
          </span>
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-navy-400" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search codes" className="h-10 pl-9" aria-label="Search coupon codes" />
          </div>
          <Select value={typeFilter} onValueChange={(v) => setTypeFilter(v as TypeFilter)}>
            <SelectTrigger className="w-full sm:w-36" aria-label="Filter by discount type"><SelectValue placeholder="Type" /></SelectTrigger>
            <SelectContent>
              {types.map((t) => (
                <SelectItem key={t} value={t}>{t === "all" ? "All types" : t === "PERCENTAGE" ? "Percentage" : "Fixed amount"}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as StatusFilter)}>
            <SelectTrigger className="w-full sm:w-32" aria-label="Filter by status"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              {statuses.map((s) => (
                <SelectItem key={s} value={s}>{s === "all" ? "All" : s.charAt(0) + s.slice(1).toLowerCase()}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={handleCreate} className="shrink-0">
            <Plus className="h-3.5 w-3.5" /> New coupon
          </Button>
        </div>
      </div>

      <Panel flush className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="data-table min-w-[780px]">
            <thead>
              <tr>
                <th className="pl-5">Code</th>
                <th className="hidden md:table-cell">Type</th>
                <th className="text-right">Value</th>
                <th className="hidden lg:table-cell text-right">Minimum</th>
                <th className="hidden sm:table-cell">Expires</th>
                <th className="text-center">Usage</th>
                <th className="text-center">Status</th>
                <th className="pr-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c.id} className="group">
                  <td className="pl-5 font-mono text-[12px] font-bold tracking-wide text-fc-earth">{c.code}</td>
                  <td className="hidden text-navy-500 md:table-cell">{c.discountType === "PERCENTAGE" ? "Percentage" : "Fixed amount"}</td>
                  <td className="tnum text-right font-semibold text-fc-earth">
                    {c.discountType === "PERCENTAGE" ? `${c.discountValue}%` : formatNaira(c.discountValue)}
                  </td>
                  <td className="tnum hidden text-right text-navy-500 lg:table-cell">{c.minOrder > 0 ? formatNaira(c.minOrder) : "—"}</td>
                  <td className="hidden text-navy-500 sm:table-cell">{formatDate(c.expiresAt)}</td>
                  <td className="tnum text-center text-navy-600">
                    {c.usageLimit > 0 ? `${c.usedCount} / ${c.usageLimit}` : `${c.usedCount} / ∞`}
                  </td>
                  <td className="text-center">
                    <Badge variant={c.status === "ACTIVE" ? "success" : c.status === "EXPIRED" ? "default" : "destructive"}>
                      {c.status.charAt(0) + c.status.slice(1).toLowerCase()}
                    </Badge>
                  </td>
                  <td className="pr-5">
                    <div className="flex items-center justify-end gap-0.5 opacity-70 transition-opacity group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => handleEdit(c)}
                        className="flex h-7 w-7 items-center justify-center text-navy-500 transition-colors hover:bg-fc-cream hover:text-fc-earth"
                        aria-label={`Edit ${c.code}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => success("Coupon removed", `"${c.code}" was removed.`)}
                        className="flex h-7 w-7 items-center justify-center text-navy-500 transition-colors hover:bg-danger-50 hover:text-danger-600"
                        aria-label={`Delete ${c.code}`}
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
              <p className="text-[13px] font-semibold text-fc-earth">No coupon matches these filters.</p>
              <p className="mt-1 text-[12px] text-fc-smoke">Clear the search or create a code for the next campaign.</p>
            </div>
          )}
        </div>
      </Panel>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit coupon" : "New coupon"}</DialogTitle>
            <DialogDescription>Codes are matched exactly at checkout, in capitals.</DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={handleSubmit}>
            <div>
              <Label htmlFor="coupon-code">Coupon code</Label>
              <Input
                id="coupon-code"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                placeholder="e.g. FRESH500"
                className="mt-1.5 font-mono"
                required
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>Discount type</Label>
                <Select value={form.discountType} onValueChange={(v) => setForm({ ...form, discountType: v })}>
                  <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PERCENTAGE">Percentage</SelectItem>
                    <SelectItem value="FIXED">Fixed amount</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="coupon-value">{form.discountType === "PERCENTAGE" ? "Percentage off" : "Amount off (₦)"}</Label>
                <Input id="coupon-value" type="number" min={1} value={form.discountValue} onChange={(e) => setForm({ ...form, discountValue: Number(e.target.value) })} className="mt-1.5" required />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="coupon-min">Minimum order (₦)</Label>
                <Input id="coupon-min" type="number" min={0} value={form.minOrder} onChange={(e) => setForm({ ...form, minOrder: Number(e.target.value) })} placeholder="0 for none" className="mt-1.5" />
              </div>
              <div>
                <Label htmlFor="coupon-limit">Usage limit</Label>
                <Input id="coupon-limit" type="number" min={0} value={form.usageLimit} onChange={(e) => setForm({ ...form, usageLimit: Number(e.target.value) })} placeholder="0 for unlimited" className="mt-1.5" />
              </div>
            </div>
            <div>
              <Label htmlFor="coupon-expiry">Expires at</Label>
              <Input id="coupon-expiry" type="datetime-local" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} className="mt-1.5" required />
            </div>
            <div>
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">Active</SelectItem>
                  <SelectItem value="DISABLED">Disabled</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="submit">Save coupon</Button>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
