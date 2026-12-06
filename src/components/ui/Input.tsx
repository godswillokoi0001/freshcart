import * as React from "react"
import { cn } from "@lib/utils"

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-10.5 w-full rounded-[2px] border border-navy-300 bg-white px-3 py-2 text-[15px] text-fc-earth ring-offset-fc-chalk transition-colors placeholder:text-navy-400 file:border-0 file:bg-transparent file:text-sm file:font-medium hover:border-navy-400 focus-visible:border-fc-leaf focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-fc-leaf disabled:cursor-not-allowed disabled:bg-navy-50 disabled:opacity-60 sm:text-sm",
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Input.displayName = "Input"

export { Input }
