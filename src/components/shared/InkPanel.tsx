import * as React from "react"
import { cn } from "@/lib/utils"

interface InkPanelProps {
  title?: string
  hint?: string
  action?: React.ReactNode
  children: React.ReactNode
  className?: string
  /** Remove the body padding (for tables that should meet the frame edge) */
  flush?: boolean
}

/**
 * InkPanel — the dark counterpart to Panel, used on the root governance
 * surface. Same geometry, same quiet header, inverted palette.
 */
export function InkPanel({ title, hint, action, children, className, flush }: InkPanelProps) {
  return (
    <section className={cn("border border-navy-800 bg-navy-900", className)} style={{ borderRadius: 2 }}>
      {(title || action) && (
        <div className="flex items-start justify-between gap-4 border-b border-navy-800 px-4 py-3.5 sm:px-5">
          <div className="min-w-0">
            {title && <h2 className="text-[13px] font-bold tracking-tight text-white">{title}</h2>}
            {hint && <p className="mt-0.5 text-[11px] leading-snug text-navy-500">{hint}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      <div className={flush ? undefined : "p-4 sm:p-5"}>{children}</div>
    </section>
  )
}

/** Empty row for dark tables, so a filter with no matches still reads as designed. */
export function InkEmptyRow({ colSpan, children }: { colSpan: number; children: React.ReactNode }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-5 py-10 text-center text-[12px] text-navy-500">
        {children}
      </td>
    </tr>
  )
}
