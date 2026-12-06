import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cn } from "@lib/utils"

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    React.RefAttributes<HTMLButtonElement> {
  variant?: "default" | "destructive" | "outline" | "secondary" | "ghost" | "link"
  size?: "default" | "sm" | "lg" | "icon"
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "default", asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(
          "inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-[2px] font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fc-leaf focus-visible:ring-offset-2 focus-visible:ring-offset-fc-chalk disabled:pointer-events-none disabled:opacity-45",
          {
            "bg-fc-earth text-fc-chalk hover:bg-fc-earth-800 active:bg-fc-earth-700": variant === "default",
            "bg-danger-500 text-white hover:bg-danger-600": variant === "destructive",
            "border border-navy-300 bg-transparent text-fc-earth hover:border-fc-earth hover:bg-fc-cream/60": variant === "outline",
            "bg-fc-cream text-fc-earth hover:bg-fc-cream-200": variant === "secondary",
            "bg-transparent text-fc-earth hover:bg-fc-cream": variant === "ghost",
            "text-fc-leaf underline-offset-4 hover:underline": variant === "link",
            "h-10.5 px-4 text-sm": size === "default",
            "h-8 px-3 text-xs": size === "sm",
            "h-12 px-6 text-[15px]": size === "lg",
            "h-10 w-10 p-0": size === "icon",
          },
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button }
