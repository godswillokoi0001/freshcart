import * as React from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { ArrowLeft, ArrowRight, MapPin, Truck, CreditCard, Check, PackageSearch, ShieldCheck, Plus, Landmark, Banknote } from "lucide-react"
import { Button } from "@components/ui/Button"
import { Input } from "@components/ui/Input"
import { Label } from "@components/ui/Label"
import { AddressCard } from "@components/customer/AddressCard"
import { CheckoutSummary } from "@components/customer/CheckoutSummary"
import { EmptyState } from "@components/ui/EmptyState"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@components/ui/Sheet"
import { useCart, FREE_DELIVERY_THRESHOLD } from "@context/CartContext"
import { useAuth } from "@context/AuthContext"
import { useToast } from "@context/ToastContext"
import { useOrders } from "@context/OrdersContext"
import { paymentApi } from "../../services/api"
import { formatNaira } from "@lib/format"
import { cn } from "@lib/utils"

type Step = "address" | "delivery" | "summary" | "payment" | "confirmation"

const steps: { id: Step; label: string; icon: React.ReactNode }[] = [
  { id: "address", label: "Address", icon: <MapPin className="h-3.5 w-3.5" /> },
  { id: "delivery", label: "Delivery", icon: <Truck className="h-3.5 w-3.5" /> },
  { id: "summary", label: "Review", icon: <PackageSearch className="h-3.5 w-3.5" /> },
  { id: "payment", label: "Payment", icon: <CreditCard className="h-3.5 w-3.5" /> },
  { id: "confirmation", label: "Done", icon: <Check className="h-3.5 w-3.5" /> },
]

const deliverySlots = [
  { id: "express", label: "Express", description: "Within 2 hours", price: 2000, available: true },
  { id: "morning", label: "Morning", description: "8:00 – 12:00", price: 1500, available: true },
  { id: "afternoon", label: "Afternoon", description: "12:00 – 16:00", price: 1500, available: true },
  { id: "evening", label: "Evening", description: "16:00 – 20:00", price: 1500, available: true },
  { id: "tomorrow", label: "Tomorrow", description: "First available slot", price: 1000, available: true },
]

const paymentMethods = [
  { id: "card", label: "Debit / credit card", description: "Paystack — Mastercard, Visa, Verve", icon: <CreditCard className="h-4 w-4" /> },
  { id: "transfer", label: "Bank transfer", description: "Transfer to the FreshCart account", icon: <Landmark className="h-4 w-4" /> },
  { id: "cod", label: "Pay on delivery", description: "Cash or POS when the rider arrives", icon: <Banknote className="h-4 w-4" /> },
]

function RadioDot({ selected }: { selected: boolean }) {
  return (
    <span
      className={cn(
        "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors",
        selected ? "border-fc-leaf bg-fc-leaf" : "border-navy-300 bg-white"
      )}
    >
      {selected && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
    </span>
  )
}

function Panel({ title, description, action, children }: { title: string; description?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="border border-fc-cream-200 bg-white">
      <div className="flex items-start justify-between gap-4 border-b border-fc-cream-200 px-5 py-4">
        <div>
          <h2 className="text-[14px] font-bold tracking-tight text-fc-earth">{title}</h2>
          {description && <p className="mt-0.5 text-[11px] text-fc-smoke">{description}</p>}
        </div>
        {action}
      </div>
      <div className="p-5">{children}</div>
    </section>
  )
}

export function CheckoutPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { user } = useAuth()
  const { success, error: toastError } = useToast()
  const { createOrder, addresses, addAddress } = useOrders()
  const { lines, subtotal, deliveryFee, discount, total, itemCount, clearCart, applyCoupon, removeCoupon, couponCode } = useCart()

  const [step, setStep] = React.useState<Step>("address")
  const [selectedAddress, setSelectedAddress] = React.useState(addresses[0]?.id || "")
  const [deliverySlot, setDeliverySlot] = React.useState(deliverySlots[0].id)
  const [paymentMethod, setPaymentMethod] = React.useState(paymentMethods[0].id)
  const [couponInput, setCouponInput] = React.useState(couponCode ?? "")
  const [couponLoading, setCouponLoading] = React.useState(false)
  const [deliveryNotes, setDeliveryNotes] = React.useState("")
  const [newAddressSheet, setNewAddressSheet] = React.useState(false)
  const [isProcessing, setIsProcessing] = React.useState(false)
  const [confirmedOrderNumber, setConfirmedOrderNumber] = React.useState<string | null>(null)
  const [newAddress, setNewAddress] = React.useState({
    fullName: "", phone: "", line1: "", line2: "",     city: "Owerri", state: "Imo State", label: "Home",
  })

  // Paystack redirect callback — only reports success after server verification.
  React.useEffect(() => {
    const reference = searchParams.get("reference")
    if (reference) {
      setIsProcessing(true)
      paymentApi
        .verify(reference)
        .then((res) => {
          clearCart()
          success("Payment verified", "Your order is paid and confirmed.")
          navigate(`/orders/${res.orderNumber || res.orderId}`)
        })
        .catch((err) => {
          toastError(
            "Payment not confirmed",
            err.message || "We couldn't confirm the payment. Check your order for its current status."
          )
          navigate("/orders")
        })
        .finally(() => setIsProcessing(false))
    }
  }, [searchParams, clearCart, navigate, success, toastError])

  React.useEffect(() => {
    if (!selectedAddress && addresses.length > 0) setSelectedAddress(addresses[0].id)
  }, [addresses, selectedAddress])

  if (lines.length === 0 && !confirmedOrderNumber) {
    return (
      <div className="container py-10">
        <h1 className="display text-fc-earth" style={{ fontSize: "2rem" }}>Checkout</h1>
        <EmptyState
          icon={PackageSearch}
          title="Your cart is empty"
          description="Add a few items before checking out — the aisles are one click away."
          action={{ label: "Start shopping", href: "/shop" }}
        />
      </div>
    )
  }

  const stepIndex = steps.findIndex((s) => s.id === step)
  const canProceed = stepIndex === 0 ? !!selectedAddress : true

  const nextStep = () => {
    if (stepIndex === steps.length - 2) handlePlaceOrder()
    else if (stepIndex < steps.length - 1 && canProceed) setStep(steps[stepIndex + 1].id)
  }
  const prevStep = () => {
    if (stepIndex > 0) setStep(steps[stepIndex - 1].id)
  }

  const handlePlaceOrder = async () => {
    if (!user) {
      toastError("Sign in required", "Please sign in before placing an order.")
      return
    }
    const activeAddress = addresses.find((a) => a.id === selectedAddress) || addresses[0]
    if (!activeAddress) {
      toastError("Address required", "Add a delivery address before placing the order.")
      return
    }

    setIsProcessing(true)

    try {
      const chosenSlot = deliverySlots.find((s) => s.id === deliverySlot) || deliverySlots[0]
      const methodStr: "Card" | "Bank Transfer" | "Pay on Delivery" =
        paymentMethod === "card" ? "Card" : paymentMethod === "transfer" ? "Bank Transfer" : "Pay on Delivery"

      const orderItems = lines.map((l) => ({
        productId: l.productId,
        name: l.name,
        brand: l.brand,
        unit: l.unit,
        imageUrl: l.imageUrl,
        price: l.price,
        quantity: l.quantity,
      }))

      // Server recalculates prices, stock, coupon and delivery fee. A failure here
      // surfaces to the user; no local order is fabricated.
      const { order: createdOrder } = await createOrder({
        customerId: user.id,
        customerName: user.name || "Valued Customer",
        customerEmail: user.email,
        customerPhone: activeAddress.phone || user.phone || "",
        items: orderItems,
        subtotal,
        deliveryFee: displayDeliveryFee,
        discount,
        total: displayTotal,
        paymentMethod: methodStr,
        paymentStatus: "PENDING",
        address: activeAddress,
        deliverySlotId: chosenSlot.id,
        deliverySlot: `${chosenSlot.label} (${chosenSlot.description})`,
        deliveryNotes: deliveryNotes.trim() || undefined,
        couponCode: couponCode || undefined,
      })

      setConfirmedOrderNumber(createdOrder.orderNumber)
      // The order now exists server-side, so the cart may be cleared safely.
      clearCart()

      if (paymentMethod === "card") {
        try {
          const initRes = await paymentApi.initialize(createdOrder.id)
          const config = await paymentApi.getConfig()

          if (!config.configured) {
            throw new Error("Card payments are temporarily unavailable. Your order is saved as unpaid.")
          }

          if ((window as any).PaystackPop && config.publicKey && config.publicKey.startsWith("pk_")) {
            const handler = (window as any).PaystackPop.setup({
              key: config.publicKey,
              email: user.email,
              amount: Math.round(createdOrder.total * 100),
              ref: initRes.reference,
              onClose: () => {
                setIsProcessing(false)
                toastError(
                  "Payment not completed",
                  `Order #${createdOrder.orderNumber} is saved as unpaid. You can retry payment from the order page.`
                )
                navigate(`/orders/${createdOrder.orderNumber}`)
              },
              callback: async (response: any) => {
                try {
                  await paymentApi.verify(response.reference)
                  setIsProcessing(false)
                  setStep("confirmation")
                  success("Payment verified", "Your order is paid and confirmed.")
                  setTimeout(() => navigate(`/orders/${createdOrder.orderNumber}`), 1200)
                } catch (err: any) {
                  setIsProcessing(false)
                  toastError(
                    "Payment not confirmed",
                    err.message || `Order #${createdOrder.orderNumber} is saved as unpaid.`
                  )
                  navigate(`/orders/${createdOrder.orderNumber}`)
                }
              },
            })
            handler.openIframe()
            return
          }

          throw new Error("The Paystack checkout could not be opened. Your order is saved as unpaid.")
        } catch (payErr: any) {
          setIsProcessing(false)
          toastError("Payment not completed", payErr.message || "Your order is saved as unpaid.")
          navigate(`/orders/${createdOrder.orderNumber}`)
          return
        }
      }

      setIsProcessing(false)
      setStep("confirmation")
      success("Order placed", `Order #${createdOrder.orderNumber} is being prepared.`)
      setTimeout(() => navigate(`/orders/${createdOrder.orderNumber}`), 1500)
    } catch (err: any) {
      setIsProcessing(false)
      toastError("Checkout error", err.message || "We couldn't place the order. Please try again.")
    }
  }

  const handleAddAddress = async () => {
    if (!newAddress.fullName.trim() || !newAddress.line1.trim() || !newAddress.phone.trim()) {
      toastError("Missing information", "Please add a name, phone number and street address.")
      return
    }
    try {
      const created = await addAddress({
        fullName: newAddress.fullName,
        phone: newAddress.phone,
        line1: newAddress.line1,
        line2: newAddress.line2 || undefined,
        city: newAddress.city || "Owerri",
        state: newAddress.state || "Imo State",
        label: newAddress.label || "Home",
        isDefault: addresses.length === 0,
      })
      setSelectedAddress(created.id)
      setNewAddressSheet(false)
      setNewAddress({ fullName: "", phone: "", line1: "", line2: "", city: "Owerri", state: "Imo State", label: "Home" })
      success("Address saved", "Delivery address added to your profile.")
    } catch (err: any) {
      toastError("Address error", err.message || "Could not save the address.")
    }
  }

  const activeSlot = deliverySlots.find((s) => s.id === deliverySlot)
  const displayDeliveryFee = subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : (activeSlot?.price ?? 1500)
  const displayTotal = Math.max(0, subtotal + displayDeliveryFee - discount)

  return (
    <div className="container max-w-6xl py-8 sm:py-10">
      <nav className="mb-3 flex items-center gap-1.5 text-[11px] text-navy-500" aria-label="Breadcrumb">
        <button onClick={() => navigate("/cart")} className="hover:text-fc-earth">Cart</button>
        <span className="text-navy-300">/</span>
        <span className="font-semibold text-fc-earth">Checkout</span>
      </nav>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="display text-fc-earth" style={{ fontSize: "clamp(1.9rem, 3.2vw, 2.5rem)" }}>Checkout</h1>
        <p className="text-[11px] text-fc-smoke">{itemCount} items · {formatNaira(displayTotal)}</p>
      </div>

      {/* Progress */}
      <ol className="mt-6 flex items-center gap-0 overflow-x-auto border-y border-fc-cream-200 py-3 scrollbar-hide">
        {steps.filter((s) => s.id !== "confirmation").map((s, i) => {
          const done = i < stepIndex
          const active = s.id === step
          return (
            <li key={s.id} className="flex min-w-max items-center">
              <span
                className={cn(
                  "flex items-center gap-2 px-1 text-[11px] font-semibold uppercase tracking-[0.06em]",
                  active ? "text-fc-earth" : done ? "text-fc-leaf" : "text-navy-400"
                )}
              >
                <span
                  className={cn(
                    "flex h-5 w-5 items-center justify-center text-[10px] font-bold",
                    active
                      ? "bg-fc-earth text-fc-cream"
                      : done
                        ? "bg-fc-leaf text-white"
                        : "border border-navy-300 text-navy-400"
                  )}
                >
                  {done ? <Check className="h-3 w-3" /> : String(i + 1).padStart(2, "0")}
                </span>
                {s.label}
              </span>
              {i < steps.filter((x) => x.id !== "confirmation").length - 1 && (
                <span className={cn("mx-3 h-px w-6 sm:w-10", done ? "bg-fc-leaf/50" : "bg-navy-200")} />
              )}
            </li>
          )
        })}
      </ol>

      <div className="mt-7 grid gap-8 lg:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          {step === "address" && (
            <Panel
              title="Where should we deliver?"
              description="Choose a saved address or add a new one."
              action={
                <button
                  type="button"
                  onClick={() => setNewAddressSheet(true)}
                  className="inline-flex shrink-0 items-center gap-1 border border-navy-300 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.06em] text-fc-earth transition-colors hover:border-fc-earth"
                >
                  <Plus className="h-3 w-3" /> New
                </button>
              }
            >
              {addresses.length === 0 ? (
                <div className="border border-dashed border-navy-300 px-5 py-8 text-center">
                  <MapPin className="mx-auto h-6 w-6 text-navy-400" strokeWidth={1.5} />
                  <p className="mt-2 text-[13px] font-semibold text-fc-earth">No delivery address yet</p>
                  <p className="mt-0.5 text-[11px] text-fc-smoke">Add where you'd like this order delivered.</p>
                  <Button size="sm" className="mt-4" onClick={() => setNewAddressSheet(true)}>
                    Add address
                  </Button>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {addresses.map((addr) => (
                    <div
                      key={addr.id}
                      role="radio"
                      aria-checked={selectedAddress === addr.id}
                      tabIndex={0}
                      onClick={() => setSelectedAddress(addr.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelectedAddress(addr.id) }
                      }}
                      className={cn(
                        "flex cursor-pointer items-start gap-2.5 border p-3.5 transition-colors",
                        selectedAddress === addr.id
                          ? "border-fc-leaf bg-fc-leaf-50/40"
                          : "border-navy-200 hover:border-navy-300"
                      )}
                    >
                      <span className="mt-1"><RadioDot selected={selectedAddress === addr.id} /></span>
                      <div className="min-w-0 flex-1">
                        <AddressCard address={addr} className="border-0 bg-transparent p-0" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          )}

          {step === "delivery" && (
            <Panel title="When should it arrive?" description="Owerri delivery windows, seven days a week.">
              <div className="grid gap-2.5 sm:grid-cols-2">
                {deliverySlots.map((slot) => (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => setDeliverySlot(slot.id)}
                    aria-pressed={deliverySlot === slot.id}
                    className={cn(
                      "flex items-center justify-between gap-3 border px-4 py-3.5 text-left transition-colors",
                      deliverySlot === slot.id
                        ? "border-fc-leaf bg-fc-leaf-50"
                        : "border-navy-200 hover:border-navy-300"
                    )}
                  >
                    <span className="flex items-start gap-2.5">
                      <span className="mt-0.5"><RadioDot selected={deliverySlot === slot.id} /></span>
                      <span>
                        <span className="block text-[13px] font-bold text-fc-earth">{slot.label}</span>
                        <span className="mt-0.5 block text-[11px] text-fc-smoke">{slot.description}</span>
                      </span>
                    </span>
                    <span className="tnum shrink-0 text-[12px] font-semibold text-fc-earth">{formatNaira(slot.price)}</span>
                  </button>
                ))}
              </div>
            </Panel>
          )}

          {step === "summary" && (
            <Panel title="Review your order" description="Add a coupon or instructions for the rider.">
              <div className="space-y-4">
                <div>
                  <Label htmlFor="coupon">Coupon code</Label>
                  <div className="mt-1.5 flex gap-2">
                    <Input
                      id="coupon"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      placeholder="e.g. FRESH500"
                      className="uppercase placeholder:normal-case"
                    />
                    <Button
                      variant="outline"
                      disabled={couponLoading}
                      onClick={async () => {
                        if (couponCode) {
                          removeCoupon()
                          setCouponInput("")
                          return
                        }
                        setCouponLoading(true)
                        const ok = await applyCoupon(couponInput)
                        setCouponLoading(false)
                        if (ok) setCouponInput(couponInput.trim().toUpperCase())
                      }}
                    >
                      {couponCode ? "Remove" : "Apply"}
                    </Button>
                  </div>
                </div>
                <div>
                  <Label htmlFor="notes">Delivery instructions <span className="font-normal text-navy-400">(optional)</span></Label>
                  <textarea
                    id="notes"
                    value={deliveryNotes}
                    onChange={(e) => setDeliveryNotes(e.target.value)}
                    className="mt-1.5 w-full border border-navy-300 bg-white px-3 py-2.5 text-[13px] leading-relaxed text-fc-earth outline-none transition-colors placeholder:text-navy-400 focus:border-fc-earth"
                    rows={3}
                    placeholder="e.g. Ring the bell at flat 4B; leave with security if nobody answers."
                  />
                </div>
                <div className="border-t border-fc-cream-200 pt-4">
                  <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-fc-smoke">Delivering to</p>
                  <p className="mt-1.5 text-[13px] font-semibold text-fc-earth">
                    {addresses.find((a) => a.id === selectedAddress)?.fullName || "—"}
                  </p>
                  <p className="text-[12px] text-navy-500">
                    {addresses.find((a) => a.id === selectedAddress)?.line1}
                    {addresses.find((a) => a.id === selectedAddress)?.line2 ? `, ${addresses.find((a) => a.id === selectedAddress)?.line2}` : ""}
                    , {addresses.find((a) => a.id === selectedAddress)?.city}
                  </p>
                  <p className="mt-1 text-[12px] text-navy-500">
                    {activeSlot?.label} · {activeSlot?.description}
                  </p>
                </div>
              </div>
            </Panel>
          )}

          {step === "payment" && (
            <Panel title="How would you like to pay?" description="All card payments run through Paystack.">
              <div className="space-y-2.5">
                {paymentMethods.map((pm) => (
                  <button
                    key={pm.id}
                    type="button"
                    onClick={() => setPaymentMethod(pm.id)}
                    aria-pressed={paymentMethod === pm.id}
                    className={cn(
                      "flex w-full items-center justify-between gap-4 border px-4 py-3.5 text-left transition-colors",
                      paymentMethod === pm.id ? "border-fc-leaf bg-fc-leaf-50" : "border-navy-200 hover:border-navy-300"
                    )}
                  >
                    <span className="flex items-center gap-3">
                      <span className={cn("flex h-9 w-9 items-center justify-center", paymentMethod === pm.id ? "bg-fc-leaf text-white" : "bg-fc-cream text-fc-earth")}>
                        {pm.icon}
                      </span>
                      <span>
                        <span className="block text-[13px] font-bold text-fc-earth">{pm.label}</span>
                        <span className="mt-0.5 block text-[11px] text-fc-smoke">{pm.description}</span>
                      </span>
                    </span>
                    <RadioDot selected={paymentMethod === pm.id} />
                  </button>
                ))}
              </div>
              <div className="mt-4 flex items-start gap-2.5 border border-fc-cream-200 bg-fc-chalk p-3.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-fc-leaf" strokeWidth={1.6} />
                <p className="text-[11px] leading-relaxed text-navy-500">
                  <span className="font-semibold text-fc-earth">256-bit encrypted.</span> Card details are handled
                  by Paystack's PCI-DSS Level 1 gateway — FreshCart never stores them.
                </p>
              </div>
            </Panel>
          )}

          {step === "confirmation" && (
            <div className="border border-fc-cream-200 bg-white px-6 py-14 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-fc-leaf text-white">
                <Check className="h-6 w-6" />
              </div>
              <h2 className="display mt-5 text-fc-earth" style={{ fontSize: "1.9rem" }}>Order received.</h2>
              <p className="mt-2 text-[13px] text-navy-500">
                {confirmedOrderNumber ? `Order #${confirmedOrderNumber} is being prepared.` : "We're processing your order."}
              </p>
              <p className="mt-1 text-[11px] text-navy-400">Taking you to live order status…</p>
            </div>
          )}

          <div className="flex items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={prevStep}
              disabled={stepIndex === 0 || isProcessing}
              className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-fc-earth transition-colors hover:text-fc-market disabled:opacity-30"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back
            </button>
            {step === "confirmation" ? (
              <Button size="lg" onClick={() => navigate("/orders")}>View my orders</Button>
            ) : (
              <Button size="lg" onClick={nextStep} disabled={!canProceed || isProcessing} className="rounded-none uppercase tracking-[0.06em]">
                {isProcessing
                  ? "Processing…"
                  : stepIndex === steps.length - 2
                    ? `Place order · ${formatNaira(displayTotal)}`
                    : "Continue"}
                <ArrowRight className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>

        <aside className="lg:sticky lg:top-28 lg:self-start">
          <CheckoutSummary
            subtotal={subtotal}
            deliveryFee={displayDeliveryFee}
            discount={discount}
            total={displayTotal}
            freeDeliveryThreshold={FREE_DELIVERY_THRESHOLD}
            itemCount={itemCount}
          />
          <div className="mt-3 border border-fc-cream-200 bg-white px-5 py-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-fc-smoke">In this order</p>
            <ul className="mt-2.5 space-y-1.5">
              {lines.slice(0, 5).map((l) => (
                <li key={l.productId} className="flex justify-between gap-3 text-[11px]">
                  <span className="truncate text-navy-600">{l.quantity} × {l.name}</span>
                  <span className="tnum shrink-0 text-fc-earth">{formatNaira(l.price * l.quantity)}</span>
                </li>
              ))}
              {lines.length > 5 && <li className="text-[11px] text-navy-400">+ {lines.length - 5} more</li>}
            </ul>
          </div>
        </aside>
      </div>

      <Sheet open={newAddressSheet} onOpenChange={setNewAddressSheet}>
        <SheetContent className="overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Add a delivery address</SheetTitle>
          </SheetHeader>
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="fullName">Full name</Label>
                <Input id="fullName" value={newAddress.fullName} onChange={(e) => setNewAddress({ ...newAddress, fullName: e.target.value })} placeholder="e.g. Amaka Obi" className="mt-1.5" />
              </div>
              <div>
                <Label htmlFor="phone">Phone number</Label>
                <Input id="phone" type="tel" value={newAddress.phone} onChange={(e) => setNewAddress({ ...newAddress, phone: e.target.value })} placeholder="+234 803 000 0000" className="mt-1.5" />
              </div>
            </div>
            <div>
              <Label htmlFor="line1">Street address</Label>
                              <Input id="line1" value={newAddress.line1} onChange={(e) => setNewAddress({ ...newAddress, line1: e.target.value })} placeholder="e.g. 14 Wetheral Road" className="mt-1.5" />
            </div>
            <div>
              <Label htmlFor="line2">Apartment / suite <span className="font-normal text-navy-400">(optional)</span></Label>
              <Input id="line2" value={newAddress.line2} onChange={(e) => setNewAddress({ ...newAddress, line2: e.target.value })} placeholder="Flat 3B" className="mt-1.5" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="city">City / area</Label>
                <Input id="city" value={newAddress.city} onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })} placeholder="Owerri Municipal" className="mt-1.5" />
              </div>
              <div>
                <Label htmlFor="state">State</Label>
                <Input id="state" value={newAddress.state} onChange={(e) => setNewAddress({ ...newAddress, state: e.target.value })} placeholder="Imo State" className="mt-1.5" />
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <Button className="flex-1" onClick={handleAddAddress}>Save address</Button>
              <Button variant="outline" onClick={() => setNewAddressSheet(false)}>Cancel</Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}
