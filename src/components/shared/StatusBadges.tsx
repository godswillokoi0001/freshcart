import type { OrderStatus, PaymentStatus, StockStatus, RiderStatus, Delivery } from "@app-types/index"
import { Badge } from "@components/ui/Badge"

type BadgeVariant = "success" | "warning" | "info" | "destructive" | "default"

const dotTone: Record<BadgeVariant, string> = {
  success: "bg-fc-leaf",
  warning: "bg-warning-500",
  info: "bg-info-500",
  destructive: "bg-danger-500",
  default: "bg-navy-400",
}

function StatusDot({ tone }: { tone: BadgeVariant }) {
  return <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotTone[tone]}`} aria-hidden="true" />
}

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const map: Record<OrderStatus, { label: string; variant: BadgeVariant }> = {
    PENDING: { label: "Pending", variant: "default" },
    CONFIRMED: { label: "Confirmed", variant: "info" },
    PREPARING: { label: "Preparing", variant: "warning" },
    PACKED: { label: "Packed", variant: "info" },
    READY_FOR_PICKUP: { label: "Ready for pickup", variant: "warning" },
    OUT_FOR_DELIVERY: { label: "Out for delivery", variant: "info" },
    DELIVERED: { label: "Delivered", variant: "success" },
    CANCELLED: { label: "Cancelled", variant: "destructive" },
  }
  const { label, variant } = map[status]
  return (
    <Badge variant={variant}>
      <StatusDot tone={variant} />
      {label}
    </Badge>
  )
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const map: Record<PaymentStatus, { label: string; variant: BadgeVariant }> = {
    PAID: { label: "Paid", variant: "success" },
    PENDING: { label: "Pending", variant: "warning" },
    UNPAID: { label: "Unpaid", variant: "warning" },
    REFUNDED: { label: "Refunded", variant: "default" },
  }
  const { label, variant } = map[status]
  return (
    <Badge variant={variant}>
      <StatusDot tone={variant} />
      {label}
    </Badge>
  )
}

export function StockStatusBadge({ status }: { status: StockStatus }) {
  const map: Record<StockStatus, { label: string; variant: BadgeVariant }> = {
    IN_STOCK: { label: "In stock", variant: "success" },
    LOW_STOCK: { label: "Low stock", variant: "warning" },
    OUT_OF_STOCK: { label: "Out of stock", variant: "destructive" },
    DISCONTINUED: { label: "Discontinued", variant: "default" },
  }
  const { label, variant } = map[status]
  return (
    <Badge variant={variant}>
      <StatusDot tone={variant} />
      {label}
    </Badge>
  )
}

export function RiderStatusBadge({ status }: { status: RiderStatus }) {
  const map: Record<RiderStatus, { label: string; variant: BadgeVariant }> = {
    AVAILABLE: { label: "Available", variant: "success" },
    ON_DELIVERY: { label: "On delivery", variant: "info" },
    OFFLINE: { label: "Offline", variant: "default" },
  }
  const { label, variant } = map[status]
  return (
    <Badge variant={variant}>
      <StatusDot tone={variant} />
      {label}
    </Badge>
  )
}

export function DeliveryStatusBadge({ status }: { status: Delivery["status"] }) {
  const map: Record<Delivery["status"], { label: string; variant: BadgeVariant }> = {
    UNASSIGNED: { label: "Unassigned", variant: "destructive" },
    ASSIGNED: { label: "Assigned", variant: "warning" },
    ACCEPTED: { label: "Accepted", variant: "info" },
    GO_TO_STORE: { label: "Going to store", variant: "info" },
    PICKED_UP: { label: "Picked up", variant: "info" },
    OUT_FOR_DELIVERY: { label: "Out for delivery", variant: "info" },
    DELIVERED: { label: "Delivered", variant: "success" },
  }
  const { label, variant } = map[status]
  return (
    <Badge variant={variant}>
      <StatusDot tone={variant} />
      {label}
    </Badge>
  )
}
