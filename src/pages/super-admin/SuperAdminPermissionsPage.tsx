import * as React from "react"
import { Check } from "lucide-react"
import { Badge } from "@components/ui/Badge"
import { Button } from "@components/ui/Button"
import { InkPanel } from "@components/shared/InkPanel"
import { permissionMatrix } from "@data/admin"

const permissions = permissionMatrix[0]?.permissions ?? []

export function SuperAdminPermissionsPage() {
  const [draft, setDraft] = React.useState<string[]>([])

  const toggle = (permission: string) =>
    setDraft((prev) => (prev.includes(permission) ? prev.filter((p) => p !== permission) : [...prev, permission]))

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-fc-amber">Access control</p>
        <h1 className="mt-2 text-[20px] font-bold tracking-tight text-white sm:text-[24px]">Permissions</h1>
        <p className="mt-1 max-w-xl text-[12px] leading-relaxed text-navy-400">
          What each role can reach. Read down a column to see a role's reach, across a row to see who owns a capability.
        </p>
      </div>

      <InkPanel title="Role matrix" hint="Effective permissions, as enforced by the API" flush>
        <div className="overflow-x-auto">
          <table className="ink-table min-w-[640px]">
            <thead>
              <tr>
                <th className="pl-5">Permission</th>
                {permissionMatrix.map((r) => (
                  <th key={r.role} className="text-center">
                    <Badge variant="outline" className="border-navy-700 bg-white/5 text-navy-200">
                      {r.role.replace("_", " ")}
                    </Badge>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {permissions.map((perm) => (
                <tr key={perm}>
                  <td className="pl-5 font-medium text-white">{perm}</td>
                  {permissionMatrix.map((r) => {
                    const granted = r.permissions.includes(perm)
                    return (
                      <td key={r.role} className="text-center">
                        {granted ? (
                          <Check className="mx-auto h-3.5 w-3.5 text-fc-amber" strokeWidth={2.5} aria-label="Granted" />
                        ) : (
                          <span className="text-navy-600" aria-label="Not granted">—</span>
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </InkPanel>

      <InkPanel title="Custom role draft" hint="Pick the capabilities this role should hold">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {permissions.map((perm) => {
            const checked = draft.includes(perm)
            return (
              <label
                key={perm}
                className={`flex cursor-pointer items-center gap-2.5 border px-3 py-2.5 transition-colors ${
                  checked ? "border-fc-amber/50 bg-white/[0.04]" : "border-navy-800 hover:border-navy-700"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggle(perm)}
                  className="h-3.5 w-3.5 accent-fc-amber"
                />
                <span className="text-[12px] text-white">{perm}</span>
              </label>
            )
          })}
        </div>
        <p className="mt-4 text-[11px] text-navy-500">
          {draft.length === 0 ? "No capabilities selected." : `${draft.length} of ${permissions.length} capabilities selected.`}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button disabled={draft.length === 0}>Create role</Button>
          <Button variant="outline" className="border-navy-700 text-navy-300" onClick={() => setDraft([])} disabled={draft.length === 0}>
            Clear selection
          </Button>
        </div>
      </InkPanel>
    </div>
  )
}
