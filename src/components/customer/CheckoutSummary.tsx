import type { ReactNode } from "react"
import { formatNaira } from "@lib/format"
import { cn } from "@lib/utils"

export function CheckoutSummary({
  subtotal,
  deliveryFee,
  discount,
  total,
  freeDeliveryThreshold,
  itemCount,
  children,
  className,
}: {
  subtotal: number
  deliveryFee: number
  discount: number
  total: number
  freeDeliveryThreshold?: number
  itemCount?: number
  children?: ReactNode
  className?: string
}) {
  const remaining = freeDeliveryThreshold ? Math.max(0, freeDeliveryThreshold - subtotal) : 0
  const progress = freeDeliveryThreshold ? Math.min(100, (subtotal / freeDeliveryThreshold) * 100) : 100

  return (
    <div className={cn("border border-fc-cream-200 bg-white", className)}>
      <div className="flex items-baseline justify-between border-b border-fc-cream-200 px-5 py-4">
        <h2 className="text-[13px] font-bold uppercase tracking-[0.1em] text-fc-earth">Order summary</h2>
        {itemCount !== undefined && (
          <span className="tnum text-[11px] text-fc-smoke">{itemCount} items</span>
        )}
      </div>

      <dl className="space-y-2.5 px-5 py-4 text-[13px]">
        <div className="flex justify-between">
          <dt className="text-navy-500">Subtotal</dt>
          <dd className="tnum font-medium text-fc-earth">{formatNaira(subtotal)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-navy-500">Delivery</dt>
          <dd className={cn("tnum font-medium", deliveryFee === 0 ? "text-fc-leaf" : "text-fc-earth")}>
            {deliveryFee === 0 ? "Free" : formatNaira(deliveryFee)}
          </dd>
        </div>
        {discount > 0 && (
          <div className="flex justify-between">
            <dt className="text-navy-500">Discount</dt>
            <dd className="tnum font-medium text-fc-leaf">−{formatNaira(discount)}</dd>
          </div>
        )}
      </dl>

      <div className="flex items-baseline justify-between border-t border-fc-cream-200 px-5 py-4">
        <span className="text-[13px] font-bold text-fc-earth">Total</span>
        <span className="tnum text-[20px] font-bold tracking-tight text-fc-earth">{formatNaira(total)}</span>
      </div>

      <div className="px-5 pb-5">
        {children}
      </div>

      {freeDeliveryThreshold !== undefined && (
        <div className="border-t border-fc-cream-200 bg-fc-chalk px-5 py-3.5">
          {remaining > 0 ? (
            <>
              <p className="text-[11px] text-navy-500">
                <span className="tnum font-bold text-fc-earth">{formatNaira(remaining)}</span> more for free delivery
              </p>
              <div className="mt-2 h-[3px] w-full bg-fc-cream-200">
                <div className="h-full bg-fc-leaf transition-all duration-500" style={{ width: `${progress}%` }} />
              </div>
            </>
          ) : (
            <p className="text-[11px] font-semibold text-fc-leaf">
              Free delivery unlocked on this order
            </p>
          )}
        </div>
      )}
    </div>
  )
}
