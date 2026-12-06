import * as React from "react"
import { cn } from "@lib/utils"

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        className={cn(
          "flex min-h-[92px] w-full rounded-[2px] border border-navy-300 bg-white px-3 py-2.5 text-[15px] leading-relaxed text-fc-earth ring-offset-fc-chalk transition-colors placeholder:text-navy-400 hover:border-navy-400 focus-visible:border-fc-leaf focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-fc-leaf disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm",
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Textarea.displayName = "Textarea"

export { Textarea }
