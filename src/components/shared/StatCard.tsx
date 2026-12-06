import { type LucideIcon } from "lucide-react"
import { cn } from "@lib/utils"

interface StatCardProps {
  label: string
  value: string
  icon?: LucideIcon
  trend?: { value: string; positive: boolean }
  hint?: string
  accent?: "fresh" | "navy" | "warning" | "danger" | "info" | "success"
  onClick?: () => void
  className?: string
  dark?: boolean
}

/**
 * StatCard — editorial metric block.
 * No coloured icon tile by default: hierarchy comes from the number.
 * A single hairline and generous spacing keep it quiet and scannable.
 */
const accentRule: Record<NonNullable<StatCardProps["accent"]>, string> = {
  fresh: "bg-fc-leaf",
  navy: "bg-navy-400",
  warning: "bg-warning-500",
  danger: "bg-danger-500",
  info: "bg-info-500",
  success: "bg-fc-leaf",
}

export function StatCard({
  label,
  value,
  icon: Icon,
  trend,
  hint,
  accent = "fresh",
  onClick,
  className,
  dark,
}: StatCardProps) {
  const Wrapper = onClick ? "button" : "div"
  return (
    <Wrapper
      className={cn(
        "group relative flex min-w-0 flex-col overflow-hidden border p-4 text-left transition-colors sm:p-5",
        dark
          ? "border-navy-800 bg-navy-900 text-white hover:border-navy-700"
          : "border-fc-cream-200 bg-white text-fc-earth",
        onClick && "hover:border-navy-300",
        className
      )}
      style={{ borderRadius: 2 }}
      onClick={onClick}
      type={onClick ? "button" : undefined}
    >
      <span
        className={cn(
          "absolute inset-x-0 top-0 h-[2px] opacity-70 transition-opacity group-hover:opacity-100",
          accentRule[accent]
        )}
      />
      <div className="flex items-start justify-between gap-2">
        <p
          className={cn(
            "text-[10px] font-bold uppercase leading-4 tracking-[0.14em]",
            dark ? "text-navy-400" : "text-fc-smoke"
          )}
        >
          {label}
        </p>
        {Icon && (
          <Icon
            className={cn("h-3.5 w-3.5 shrink-0", dark ? "text-navy-500" : "text-navy-300")}
            strokeWidth={1.8}
          />
        )}
      </div>
      <p
        className={cn(
          "tnum mt-3 truncate text-[1.6rem] font-bold leading-none tracking-[-0.03em] sm:text-[1.75rem]",
          dark ? "text-white" : "text-fc-earth"
        )}
      >
        {value}
      </p>
      {(trend || hint) && (
        <p className={cn("mt-2.5 flex flex-wrap items-center gap-1 text-[11px]", dark ? "text-navy-500" : "text-fc-smoke")}>
          {trend && (
            <span
              className={cn(
                "inline-flex items-center gap-0.5 font-bold",
                trend.positive ? "text-fc-leaf" : "text-danger-500"
              )}
            >
              {trend.positive ? "▲" : "▼"} {trend.value}
            </span>
          )}
          {hint && <span className="font-normal">{hint}</span>}
        </p>
      )}
    </Wrapper>
  )
}
