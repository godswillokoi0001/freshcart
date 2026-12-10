import * as React from "react"
import { useToast } from "@context/ToastContext"
import { Search, UserPlus, Pencil, Trash2 } from "lucide-react"
import { Button } from "@components/ui/Button"
import { Input } from "@components/ui/Input"
import { Label } from "@components/ui/Label"
import { Badge } from "@components/ui/Badge"
import { InkPanel, InkEmptyRow } from "@components/shared/InkPanel"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@components/ui/Select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@components/ui/Dialog"
import { adminAccounts } from "@data/admin"
import { formatDate } from "@lib/format"

const statuses = ["all", "ACTIVE", "INACTIVE"] as const
type StatusFilter = (typeof statuses)[number]
type AdminAccount = (typeof adminAccounts)[number]

export function SuperAdminAdminsPage() {
  const { success } = useToast()
  const [search, setSearch] = React.useState("")
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>("all")
  const [createOpen, setCreateOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<AdminAccount | null>(null)
  const [form, setForm] = React.useState({ name: "", email: "", role: "ADMIN", status: "ACTIVE" })

  const filtered = React.useMemo(() => {
    let list = [...adminAccounts]
    if (search) {
      const q = search.toLowerCase()
      list = list.filter((a) => a.name.toLowerCase().includes(q) || a.email.toLowerCase().includes(q))
    }
    if (statusFilter !== "all") list = list.filter((a) => a.status === statusFilter)
    return list.sort((a, b) => a.name.localeCompare(b.name))
  }, [search, statusFilter])

  const handleCreate = () => {
    setEditing(null)
    setForm({ name: "", email: "", role: "ADMIN", status: "ACTIVE" })
    setCreateOpen(true)
  }

  const handleEdit = (a: AdminAccount) => {
    setEditing(a)
    setForm({ name: a.name, email: a.email, role: a.role, status: a.status })
    setCreateOpen(true)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setCreateOpen(false)
    setEditing(null)
    success("Admin saved", `"${form.name}" has been saved.`)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <p className="text-[13px] font-semibold text-white">
          {filtered.length} admin{filtered.length !== 1 ? "s" : ""}
          <span className="ml-2 text-[11px] font-normal text-navy-500">
            {adminAccounts.filter((a) => a.status === "ACTIVE").length} with active access
          </span>
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-navy-500" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or email" className="h-10 border-navy-700 bg-navy-900 pl-9 text-white" aria-label="Search admins" />
          </div>
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as StatusFilter)}>
            <SelectTrigger className="w-full border-navy-700 bg-navy-900 sm:w-32" aria-label="Filter by status"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              {statuses.map((s) => <SelectItem key={s} value={s}>{s === "all" ? "All" : s.charAt(0) + s.slice(1).toLowerCase()}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button onClick={handleCreate} className="shrink-0">
            <UserPlus className="h-3.5 w-3.5" /> Invite admin
          </Button>
        </div>
      </div>

      <InkPanel flush className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="ink-table min-w-[760px]">
            <thead>
              <tr>
                <th className="pl-5">Admin</th>
                <th className="hidden md:table-cell">Email</th>
                <th className="text-center">Role</th>
                <th className="text-center">Status</th>
                <th className="hidden lg:table-cell">Last active</th>
                <th className="hidden lg:table-cell">Added</th>
                <th className="pr-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((a) => (
                <tr key={a.id} className="group">
                  <td className="pl-5">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center bg-white/10 text-[10px] font-bold text-white">
                        {a.name.split(" ").map((n) => n[0]).join("")}
                      </span>
                      <span className="font-semibold text-white">{a.name}</span>
                    </div>
                  </td>
                  <td className="hidden text-navy-400 md:table-cell">{a.email}</td>
                  <td className="text-center"><Badge variant="default">{a.role.replace("_", " ")}</Badge></td>
                  <td className="text-center">
                    <Badge variant={a.status === "ACTIVE" ? "success" : "default"}>{a.status.charAt(0) + a.status.slice(1).toLowerCase()}</Badge>
                  </td>
                  <td className="hidden whitespace-nowrap text-navy-400 lg:table-cell">{a.lastActive}</td>
                  <td className="hidden whitespace-nowrap text-navy-400 lg:table-cell">{formatDate(a.createdAt)}</td>
                  <td className="pr-5">
                    <div className="flex items-center justify-end gap-0.5 opacity-70 transition-opacity group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => handleEdit(a)}
                        className="flex h-7 w-7 items-center justify-center text-navy-400 transition-colors hover:bg-white/5 hover:text-white"
                        aria-label={`Edit ${a.name}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => success("Access revoked", `${a.name} was removed from the admin roster.`)}
                        className="flex h-7 w-7 items-center justify-center text-navy-400 transition-colors hover:bg-danger-900/30 hover:text-danger-300"
                        aria-label={`Remove ${a.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && <InkEmptyRow colSpan={7}>No administrator matches these filters.</InkEmptyRow>}
            </tbody>
          </table>
        </div>
      </InkPanel>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md border-navy-800 bg-navy-900">
          <DialogHeader>
            <DialogTitle className="text-white">{editing ? "Edit admin" : "Invite admin"}</DialogTitle>
            <DialogDescription className="text-navy-400">Administrators can reach the operational portal, not the storefront.</DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={handleSubmit}>
            <div>
              <Label htmlFor="admin-name" className="text-navy-300">Full name</Label>
              <Input id="admin-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1.5 border-navy-700 bg-navy-950 text-white" required />
            </div>
            <div>
              <Label htmlFor="admin-email" className="text-navy-300">Email</Label>
              <Input id="admin-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="mt-1.5 border-navy-700 bg-navy-950 text-white" required />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label className="text-navy-300">Role</Label>
                <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v })}>
                  <SelectTrigger className="mt-1.5 border-navy-700 bg-navy-950"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ADMIN">Admin</SelectItem>
                    <SelectItem value="SUPER_ADMIN">Super admin</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-navy-300">Status</Label>
                <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                  <SelectTrigger className="mt-1.5 border-navy-700 bg-navy-950"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ACTIVE">Active</SelectItem>
                    <SelectItem value="INACTIVE">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button type="submit">{editing ? "Save changes" : "Send invite"}</Button>
              <Button type="button" variant="outline" className="border-navy-700 text-navy-300" onClick={() => setCreateOpen(false)}>Cancel</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
