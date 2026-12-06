import type { Address } from "@app-types/index"
import { MapPin, Pencil, Trash2, Check } from "lucide-react"
import { Button } from "@components/ui/Button"
import { cn } from "@lib/utils"

export function AddressCard({
  address,
  selected,
  onSelect,
  onEdit,
  onDelete,
  className,
}: {
  address: Address
  selected?: boolean
  onSelect?: () => void
  onEdit?: () => void
  onDelete?: () => void
  className?: string
}) {
  return (
    <div
      role={onSelect ? "radio" : undefined}
      aria-checked={onSelect ? selected : undefined}
      tabIndex={onSelect ? 0 : undefined}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (onSelect && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault()
          onSelect()
        }
      }}
      className={cn(
        "border bg-white p-4 transition-colors",
        selected ? "border-fc-leaf" : "border-fc-cream-200 hover:border-navy-300",
        onSelect && "cursor-pointer",
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className={cn("mt-0.5 flex h-8 w-8 items-center justify-center", selected ? "bg-fc-leaf text-white" : "bg-fc-cream text-navy-500")}>
            <MapPin className="h-3.5 w-3.5" strokeWidth={1.7} />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[13px] font-bold text-fc-earth">{address.label}</p>
              {address.isDefault && (
                <span className="inline-flex items-center gap-0.5 border border-fc-leaf-100 bg-fc-leaf-50 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.08em] text-fc-leaf-700">
                  <Check className="h-2.5 w-2.5" /> Default
                </span>
              )}
            </div>
            <p className="mt-1 text-[12px] font-medium text-navy-700">{address.fullName} · {address.phone}</p>
            <p className="mt-0.5 text-[12px] leading-relaxed text-navy-500">
              {address.line1}
              {address.line2 ? `, ${address.line2}` : ""}
              <br />
              {address.city}, {address.state}
            </p>
          </div>
        </div>
        {(onEdit || onDelete) && (
          <div className="flex shrink-0 gap-1">
            {onEdit && (
              <Button variant="ghost" size="icon" aria-label="Edit address" onClick={(e) => { e.stopPropagation(); onEdit() }}>
                <Pencil className="h-3.5 w-3.5 text-navy-500" />
              </Button>
            )}
            {onDelete && (
              <Button variant="ghost" size="icon" aria-label="Delete address" onClick={(e) => { e.stopPropagation(); onDelete() }}>
                <Trash2 className="h-3.5 w-3.5 text-danger-500" />
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
