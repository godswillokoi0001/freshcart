import { type LucideIcon } from "lucide-react"
import { cn } from "@lib/utils"
import { Button } from "./Button"

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  description: string
  action?: {
    label: string
    onClick?: () => void
    href?: string
  }
  secondaryAction?: {
    label: string
    onClick?: () => void
    href?: string
  }
  className?: string
}

export function EmptyState({ icon: Icon, title, description, action, secondaryAction, className }: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-4 py-16 text-center", className)}>
      <div className="flex h-12 w-12 items-center justify-center border border-fc-cream-200 bg-fc-cream/50">
        <Icon className="h-5 w-5 text-navy-400" strokeWidth={1.5} />
      </div>
      <h3 className="mt-5 text-[17px] font-bold tracking-tight text-fc-earth">{title}</h3>
      <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-fc-smoke">{description}</p>
      {(action || secondaryAction) && (
        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          {action &&
            (action.href ? (
              <Button asChild>
                <a href={action.href}>{action.label}</a>
              </Button>
            ) : (
              <Button onClick={action.onClick}>{action.label}</Button>
            ))}
          {secondaryAction &&
            (secondaryAction.href ? (
              <Button variant="outline" asChild>
                <a href={secondaryAction.href}>{secondaryAction.label}</a>
              </Button>
            ) : (
              <Button variant="outline" onClick={secondaryAction.onClick}>
                {secondaryAction.label}
              </Button>
            ))}
        </div>
      )}
    </div>
  )
}
