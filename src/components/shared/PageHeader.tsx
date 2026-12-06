import * as React from "react"
import { Link } from "react-router-dom"
import { ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"

export interface Crumb {
  label: string
  to?: string
}

interface PageHeaderProps {
  /** Small label above the title — used sparingly, never on every page */
  eyebrow?: string
  title: React.ReactNode
  description?: React.ReactNode
  actions?: React.ReactNode
  breadcrumb?: Crumb[]
  /** "paper" for light storefront pages, "ink" for dark editorial bands */
  tone?: "paper" | "ink" | "cream"
  className?: string
}

/**
 * PageHeader — the single source of page-level hierarchy.
 *
 * Display type carries the page name; supporting copy stays quiet; actions sit
 * on the baseline of the title on desktop and drop below on smaller screens.
 */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  breadcrumb,
  tone = "cream",
  className,
}: PageHeaderProps) {
  const ink = tone === "ink"
  return (
    <div
      className={cn(
        "border-b",
        ink
          ? "border-white/10 bg-fc-earth"
          : tone === "cream"
            ? "border-fc-cream-200 bg-fc-cream"
            : "border-fc-cream-200 bg-fc-chalk",
        className
      )}
    >
      <div className="container py-7 sm:py-9">
        {breadcrumb && breadcrumb.length > 0 && (
          <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1.5 text-[11px]">
            {breadcrumb.map((crumb, i) => (
              <React.Fragment key={`${crumb.label}-${i}`}>
                {i > 0 && <ChevronRight className={cn("h-3 w-3", ink ? "text-white/25" : "text-navy-300")} />}
                {crumb.to ? (
                  <Link
                    to={crumb.to}
                    className={cn("transition-colors", ink ? "text-fc-cream/50 hover:text-fc-cream" : "text-navy-500 hover:text-fc-earth")}
                  >
                    {crumb.label}
                  </Link>
                ) : (
                  <span className={cn("font-semibold", ink ? "text-fc-cream" : "text-fc-earth")}>{crumb.label}</span>
                )}
              </React.Fragment>
            ))}
          </nav>
        )}

        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            {eyebrow && (
              <p className={cn("mb-2 text-[10px] font-bold uppercase tracking-[0.2em]", ink ? "text-fc-amber" : "text-fc-smoke")}>
                {eyebrow}
              </p>
            )}
            <h1
              className={cn("display", ink ? "text-fc-cream" : "text-fc-earth")}
              style={{ fontSize: "clamp(1.9rem, 3.4vw, 2.7rem)" }}
            >
              {title}
            </h1>
            {description && (
              <p className={cn("mt-2 max-w-xl text-[13px] leading-relaxed", ink ? "text-fc-cream/60" : "text-fc-smoke")}>
                {description}
              </p>
            )}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      </div>
    </div>
  )
}
