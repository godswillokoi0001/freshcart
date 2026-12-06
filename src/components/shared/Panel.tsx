import * as React from "react"
import { cn } from "@/lib/utils"

interface PanelProps {
  title?: string
  hint?: string
  action?: React.ReactNode
  children: React.ReactNode
  className?: string
  /** Remove the body padding (for tables that should meet the frame edge) */
  flush?: boolean
  id?: string
}

/**
 * Panel — the operational surface used across every dashboard.
 * One hairline frame, a quiet header, content with room to breathe.
 * Deliberately not a rounded "card": it reads as a section of a ledger.
 */
export function Panel({ title, hint, action, children, className, flush, id }: PanelProps) {
  return (
    <section id={id} className={cn("border border-fc-cream-200 bg-white", className)} style={{ borderRadius: 2 }}>
      {(title || action) && (
        <div className="flex items-start justify-between gap-4 border-b border-fc-cream-200 px-4 py-3.5 sm:px-5">
          <div className="min-w-0">
            {title && <h2 className="text-[13px] font-bold tracking-tight text-fc-earth">{title}</h2>}
            {hint && <p className="mt-0.5 text-[11px] leading-snug text-fc-smoke">{hint}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      <div className={flush ? undefined : "p-4 sm:p-5"}>{children}</div>
    </section>
  )
}
