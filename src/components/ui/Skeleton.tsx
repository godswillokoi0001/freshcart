import { cn } from "@lib/utils"

function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("animate-pulse rounded-[1px] bg-navy-200/70", className)}
      {...props}
    />
  )
}

export { Skeleton }
