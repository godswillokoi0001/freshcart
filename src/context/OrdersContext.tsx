import * as React from "react"
import type { Order, OrderStatus, Address, OrderItem, OrderTimelineEvent, PaymentStatus } from "@app-types/index"
import { useToast } from "./ToastContext"
import { useAuth } from "./AuthContext"
import { orderApi, addressApi } from "../services/api"

interface OrdersContextValue {
  orders: Order[]
  addresses: Address[]
  loading: boolean
  error: string | null
  createOrder: (data: {
    customerId: string
    customerName: string
    customerEmail?: string
    customerPhone: string
    items: OrderItem[]
    subtotal: number
    deliveryFee: number
    discount: number
    total: number
    paymentMethod: "Card" | "Bank Transfer" | "Pay on Delivery"
    paymentStatus?: PaymentStatus
    address: Address
    deliverySlotId: string
    deliverySlot: string
    deliveryNotes?: string
    couponCode?: string
  }) => Promise<{ order: Order; serverSubtotal: number; serverDeliveryFee: number; serverDiscount: number; serverTotal: number }>
  updateOrderStatus: (orderId: string, status: OrderStatus, note?: string) => Promise<void>
  assignRider: (orderId: string, riderId: string, riderName?: string) => Promise<void>
  updateOrderItemStatus: (
    orderId: string,
    productId: string,
    pickedStatus: "PENDING" | "PICKED" | "OUT_OF_STOCK" | "SUBSTITUTED",
    substitutionNote?: string
  ) => Promise<void>
  cancelOrder: (orderId: string, reason?: string) => Promise<void>
  getOrder: (idOrNumber: string) => Order | undefined
  fetchOrderById: (idOrNumber: string) => Promise<Order | null>
  addAddress: (address: Omit<Address, "id">) => Promise<Address>
  setDefaultAddress: (addressId: string) => Promise<void>
  deleteAddress: (addressId: string) => Promise<void>
  refreshOrders: () => Promise<void>
}

const OrdersContext = React.createContext<OrdersContextValue | null>(null)

function buildTimeline(status: OrderStatus, placedAt: string): OrderTimelineEvent[] {
  const t = (hours: number) => new Date(new Date(placedAt).getTime() + hours * 3600 * 1000).toISOString()
  const base = [
    { label: "Order placed", timestamp: placedAt },
    { label: "Payment confirmed", timestamp: t(0.05) },
    { label: "Order confirmed", timestamp: t(0.2) },
    { label: "Being prepared", timestamp: t(0.8) },
    { label: "Packed", timestamp: t(1.5) },
    { label: "Rider assigned", timestamp: t(2.0) },
    { label: "Out for delivery", timestamp: t(2.5) },
    { label: "Delivered", timestamp: t(3.5) },
  ]
  const statusIdx: Record<OrderStatus, number> = {
    PENDING: 0,
    CONFIRMED: 2,
    PREPARING: 3,
    PACKED: 4,
    READY_FOR_PICKUP: 4,
    OUT_FOR_DELIVERY: 6,
    DELIVERED: 7,
    CANCELLED: 1,
  }
  const upto = statusIdx[status] ?? 0
  return base.map((e, i) => ({
    label: e.label,
    timestamp: e.timestamp,
    completed: status === "CANCELLED" ? i === 0 : i <= upto,
    current: i === upto,
  }))
}

export function OrdersProvider({ children }: { children: React.ReactNode }) {
  const [orders, setOrders] = React.useState<Order[]>([])
  const [addresses, setAddresses] = React.useState<Address[]>([])
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const { success } = useToast()
  const { isSignedIn, token } = useAuth()

  const fetchOrder = React.useCallback(async (idOrNumber: string) => {
    const ord = await orderApi.get(idOrNumber)
    return ord as Order
  }, [])

  const refreshOrders = React.useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const backendOrders = await orderApi.list()
      setOrders(Array.isArray(backendOrders) ? (backendOrders as Order[]) : [])
    } catch (e: any) {
      setError(e.message || "Could not load your orders.")
      throw e
    } finally {
      setLoading(false)
    }
  }, [])

  const refreshAddresses = React.useCallback(async () => {
    try {
      const backendAddrs = await addressApi.list()
      setAddresses(Array.isArray(backendAddrs) ? (backendAddrs as Address[]) : [])
    } catch (e: any) {
      setError(e.message || "Could not load your saved addresses.")
    }
  }, [])

  React.useEffect(() => {
    if (isSignedIn && token) {
      refreshOrders().catch(() => {})
      refreshAddresses().catch(() => {})
    } else if (!isSignedIn) {
      setOrders([])
      setAddresses([])
      setError(null)
    }
  }, [isSignedIn, token, refreshOrders, refreshAddresses])

  const createOrder = React.useCallback(
    async (data: Parameters<OrdersContextValue["createOrder"]>[0]) => {
      // No optimistic/local fallback: if the backend fails, checkout fails.
      const res = await orderApi.checkout({
        items: data.items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
        deliveryAddress: data.address,
        deliverySlotId: data.deliverySlotId,
        deliverySlot: data.deliverySlot,
        deliveryNotes: data.deliveryNotes,
        paymentMethod: data.paymentMethod,
        couponCode: data.couponCode,
        guestEmail: data.customerEmail,
      })

      const now = new Date().toISOString()
      const newOrder: Order = {
        id: res.orderId,
        orderNumber: res.orderNumber,
        customerId: data.customerId,
        customerName: data.customerName,
        customerPhone: data.customerPhone,
        items: data.items.map((i) => ({ ...i, pickedStatus: "PENDING" })),
        subtotal: res.subtotal,
        deliveryFee: res.deliveryFee,
        discount: res.discount,
        total: res.total,
        paymentMethod: data.paymentMethod,
        paymentStatus: (res.paymentStatus as PaymentStatus) || "PENDING",
        status: (res.status as OrderStatus) || "PENDING",
        address: data.address,
        deliverySlot: data.deliverySlot,
        deliveryNotes: data.deliveryNotes,
        createdAt: now,
        timeline: buildTimeline((res.status as OrderStatus) || "PENDING", now),
        couponCode: data.couponCode,
      }

      setOrders((prev) => [newOrder, ...prev.filter((o) => o.id !== newOrder.id)])
      return {
        order: newOrder,
        serverSubtotal: res.subtotal,
        serverDeliveryFee: res.deliveryFee,
        serverDiscount: res.discount,
        serverTotal: res.total,
      }
    },
    []
  )

  const refreshOne = React.useCallback(async (orderId: string) => {
    const fresh = await fetchOrder(orderId)
    setOrders((prev) => {
      const exists = prev.some((o) => o.id === fresh.id)
      return exists ? prev.map((o) => (o.id === fresh.id ? fresh : o)) : [fresh, ...prev]
    })
    return fresh
  }, [fetchOrder])

  const updateOrderStatus = React.useCallback(
    async (orderId: string, status: OrderStatus, note?: string) => {
      await orderApi.updateStatus(orderId, { status, note })
      await refreshOne(orderId)
      success("Status Updated", `Order updated to ${status.replace(/_/g, " ")}`)
    },
    [refreshOne, success]
  )

  const assignRider = React.useCallback(
    async (orderId: string, riderId: string, riderName?: string) => {
      await orderApi.assignRider(orderId, riderId)
      await refreshOne(orderId)
      success("Rider Assigned", `${riderName || "Rider"} assigned to deliver.`)
    },
    [refreshOne, success]
  )

  const updateOrderItemStatus = React.useCallback(
    async (
      orderId: string,
      productId: string,
      pickedStatus: "PENDING" | "PICKED" | "OUT_OF_STOCK" | "SUBSTITUTED",
      substitutionNote?: string
    ) => {
      await orderApi.updateItemStatus(orderId, productId, pickedStatus, substitutionNote)
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId || o.orderNumber === orderId
            ? {
                ...o,
                items: o.items.map((it) =>
                  it.productId === productId
                    ? { ...it, pickedStatus, substitutionNote: substitutionNote ?? it.substitutionNote }
                    : it
                ),
              }
            : o
        )
      )
    },
    []
  )

  const cancelOrder = React.useCallback(
    async (orderId: string, reason?: string) => {
      await orderApi.cancel(orderId, reason)
      await refreshOne(orderId)
      success("Order Cancelled", reason ?? "Your order has been cancelled.")
    },
    [refreshOne, success]
  )

  const getOrder = React.useCallback(
    (idOrNumber: string) =>
      orders.find(
        (o) => o.id === idOrNumber || o.orderNumber.toUpperCase() === idOrNumber.toUpperCase()
      ),
    [orders]
  )

  const fetchOrderById = React.useCallback(
    async (idOrNumber: string): Promise<Order | null> => {
      const ord = await fetchOrder(idOrNumber)
      if (!ord) return null
      setOrders((prev) => [ord, ...prev.filter((o) => o.id !== ord.id && o.orderNumber !== ord.orderNumber)])
      return ord
    },
    [fetchOrder]
  )

  const addAddress = React.useCallback(async (addrData: Omit<Address, "id">): Promise<Address> => {
    const res = (await addressApi.create(addrData)) as Address
    setAddresses((prev) => {
      const without = prev.filter((a) => a.id !== res.id)
      return res.isDefault ? [res, ...without.map((a) => ({ ...a, isDefault: false }))] : [...without, res]
    })
    success("Address Saved", `${res.label} address has been added.`)
    return res
  }, [success])

  const setDefaultAddress = React.useCallback(
    async (addressId: string) => {
      await addressApi.setDefault(addressId)
      setAddresses((prev) => prev.map((a) => ({ ...a, isDefault: a.id === addressId })))
    },
    []
  )

  const deleteAddress = React.useCallback(
    async (addressId: string) => {
      await addressApi.delete(addressId)
      setAddresses((prev) => prev.filter((a) => a.id !== addressId))
      success("Address Removed", "The delivery address was deleted.")
    },
    [success]
  )

  return (
    <OrdersContext.Provider
      value={{
        orders,
        addresses,
        loading,
        error,
        createOrder,
        updateOrderStatus,
        assignRider,
        updateOrderItemStatus,
        cancelOrder,
        getOrder,
        fetchOrderById,
        addAddress,
        setDefaultAddress,
        deleteAddress,
        refreshOrders,
      }}
    >
      {children}
    </OrdersContext.Provider>
  )
}

export function useOrders() {
  const ctx = React.useContext(OrdersContext)
  if (!ctx) throw new Error("useOrders must be used within OrdersProvider")
  return ctx
}
