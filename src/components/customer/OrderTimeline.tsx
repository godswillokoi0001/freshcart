import { Check, Circle } from "lucide-react"
import type { OrderTimelineEvent } from "@app-types/index"
import { formatDateTime } from "@lib/format"
import { cn } from "@lib/utils"

export function OrderTimeline({ events, className }: { events: OrderTimelineEvent[]; className?: string }) {
  const lastCompletedIndex = (() => {
    let idx = -1
    events.forEach((e, i) => {
      if (e.completed) idx = i
    })
    return idx
  })()

  return (
    <ol className={cn("relative", className)}>
      {events.map((e, i) => {
        const last = i === events.length - 1
        return (
          <li key={e.label} className="relative flex gap-3.5 pb-6 last:pb-0">
            {!last && (
              <span
                aria-hidden
                className={cn("absolute left-[11px] top-7 h-[calc(100%-1.75rem)] w-px", lineClass(e, events[i + 1]))}
              />
            )}
            <span
              className={cn(
                "relative z-10 mt-0.5 flex h-[23px] w-[23px] shrink-0 items-center justify-center",
                e.completed
                  ? "bg-fc-leaf text-white"
                  : e.current
                    ? "border border-fc-leaf bg-white"
                    : "border border-fc-cream-200 bg-white"
              )}
            >
              {e.completed ? (
                <Check className="h-3 w-3" strokeWidth={2.5} />
              ) : (
                <Circle className={cn("h-2 w-2", e.current ? "text-fc-leaf" : "text-navy-300")} />
              )}
            </span>
            <div className="min-w-0 pt-0.5">
              <p className={cn("flex flex-wrap items-center gap-2 text-[12px] font-semibold", e.completed || e.current ? "text-fc-earth" : "text-navy-400")}>
                {e.label}
                {e.current && !e.completed && (
                  <span className="border border-fc-leaf-100 bg-fc-leaf-50 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.08em] text-fc-leaf-700">In progress</span>
                )}
              </p>
              <p className="tnum mt-0.5 text-[10px] text-navy-400">{formatDateTime(e.timestamp)}</p>
            </div>
          </li>
        )
      })}
    </ol>
  )
}

function lineClass(event: OrderTimelineEvent, next?: OrderTimelineEvent): string {
  if (event.completed && next?.completed) return "bg-fc-leaf"
  if (event.completed && next && next.current) return "bg-fc-leaf/40"
  return "bg-navy-200"
}
