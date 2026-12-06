import * as React from "react"
import { Link, useParams } from "react-router-dom"
import { ChevronRight, Heart, ShoppingBag, Truck, RotateCcw, ShieldCheck, Minus, Plus } from "lucide-react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@components/ui/Tabs"
import { EmptyState } from "@components/ui/EmptyState"
import { ProductImage } from "@components/shared/ProductImage"
import { RatingStars } from "@components/shared/RatingStars"
import { StockStatusBadge } from "@components/shared/StatusBadges"
import { ReviewCard } from "@components/customer/ReviewCard"
import { ProductCard } from "@components/customer/ProductCard"
import { formatNaira, discountPercent } from "@lib/format"
import { useCart } from "@context/CartContext"
import { useWishlist } from "@context/WishlistContext"
import { useAuth } from "@context/AuthContext"
import { useToast } from "@context/ToastContext"
import { useApi, reviewApi } from "@services/api"
import type { Review } from "@app-types/index"
import { cn } from "@lib/utils"

const inputClass =
  "mt-1.5 h-10 w-full border border-navy-300 bg-white px-3 text-[13px] text-fc-earth outline-none transition-colors placeholder:text-navy-400 hover:border-navy-400 focus:border-fc-earth"

export function ProductPage() {
  const { product } = useParams()
  const { productApi } = useApi()
  const [productData, setProductData] = React.useState<any>(null)
  const [reviewsList, setReviewsList] = React.useState<Review[]>([])
  const [related, setRelated] = React.useState<any[]>([])
  const [loading, setLoading] = React.useState(true)
  const [selectedImage, setSelectedImage] = React.useState<string | undefined>(undefined)
  const [showReviewForm, setShowReviewForm] = React.useState(false)
  const [newReviewName, setNewReviewName] = React.useState("")
  const [newReviewRating, setNewReviewRating] = React.useState(5)
  const [newReviewTitle, setNewReviewTitle] = React.useState("")
  const [newReviewComment, setNewReviewComment] = React.useState("")
  const [submittingReview, setSubmittingReview] = React.useState(false)
  const [qty, setQty] = React.useState(1)
  const { addItem, setQuantity, getQuantity } = useCart()
  const { has, toggle } = useWishlist()
  const { user } = useAuth()
  const { success, error: toastError } = useToast()

  React.useEffect(() => {
    let cancelled = false
    const init = async () => {
      setLoading(true)
      setProductData(null)
      try {
        const data = await productApi.get(product ?? "")
        if (cancelled) return
        setProductData(data)
        setReviewsList((data.reviews || []) as Review[])
        setSelectedImage(data.imageUrl)
        if (data.categoryId) {
          const relRes = await productApi.list({ category: data.categoryId, limit: 6 })
          if (!cancelled) {
            setRelated(((relRes.products || []) as any[]).filter((p) => p.id !== data.id).slice(0, 5))
          }
        }
      } catch (err) {
        console.warn("Product page data fetch failed:", err)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    init()
    return () => {
      cancelled = true
    }
  }, [product, productApi])

  React.useEffect(() => {
    setQty(1)
    setShowReviewForm(false)
  }, [product])

  const data = productData

  if (loading) {
    return (
      <div className="container py-8">
        <div className="grid gap-8 lg:grid-cols-2 lg:gap-14">
          <div className="aspect-square w-full animate-pulse bg-navy-100" />
          <div className="space-y-4">
            <div className="h-3 w-24 animate-pulse bg-navy-100" />
            <div className="h-8 w-3/4 animate-pulse bg-navy-100" />
            <div className="h-3 w-40 animate-pulse bg-navy-100" />
            <div className="h-16 w-full animate-pulse bg-navy-100" />
            <div className="h-24 w-full animate-pulse bg-navy-100" />
          </div>
        </div>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="container py-16">
        <EmptyState
          icon={ShoppingBag}
          title="We couldn't find that product."
          description="It may have sold out for the season or been removed from the shelf."
          action={{ label: "Back to the shop", href: "/shop" }}
        />
      </div>
    )
  }

  const discount = discountPercent(data.price, data.compareAtPrice)
  const outOfStock = data.stockStatus === "OUT_OF_STOCK"
  const inCartQty = getQuantity(data.id)

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newReviewTitle.trim() || !newReviewComment.trim()) return

    if (!user) {
      toastError("Sign in to review", "Only customers who have received this product can review it.")
      return
    }

    setSubmittingReview(true)
    try {
      // Reviews are written server-side; the API verifies a delivered purchase.
      const created = await reviewApi.submit({
        productId: data.id,
        rating: newReviewRating,
        title: newReviewTitle.trim(),
        comment: newReviewComment.trim(),
      })
      const newRev = (created?.review ?? created) as Review
      if (newRev?.id) setReviewsList([newRev, ...reviewsList])
      setNewReviewTitle("")
      setNewReviewComment("")
      setShowReviewForm(false)
      success("Review submitted", "Thank you — your review is live on this product.")
    } catch (err: any) {
      toastError("Review not saved", err.message || "We couldn't submit your review. Please try again.")
    } finally {
      setSubmittingReview(false)
    }
  }

  const galleryImages =
    Array.isArray(data.images) && data.images.length > 0 ? data.images.filter(Boolean) : [data.imageUrl]

  return (
    <div className="container py-6 sm:py-8">
      <nav className="mb-6 flex flex-wrap items-center gap-1.5 text-[11px] text-navy-500" aria-label="Breadcrumb">
        <Link to="/" className="hover:text-fc-earth">Home</Link>
        <ChevronRight className="h-3 w-3 text-navy-300" />
        <Link to="/shop" className="hover:text-fc-earth">Shop</Link>
        <ChevronRight className="h-3 w-3 text-navy-300" />
        <Link to={`/categories/${data.categoryId}`} className="hover:text-fc-earth">{data.categoryName}</Link>
        <ChevronRight className="h-3 w-3 text-navy-300" />
        <span className="max-w-[14rem] truncate font-semibold text-fc-earth">{data.name}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-2 lg:gap-14">
        {/* Gallery */}
        <div className="lg:sticky lg:top-28 lg:self-start">
          <div className="overflow-hidden bg-fc-cream">
            <ProductImage
              productName={data.name}
              categoryName={data.categoryName}
              imageUrl={selectedImage}
              className="aspect-square w-full"
              size="xl"
            />
          </div>
          {galleryImages.length > 1 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {galleryImages.map((img, i) => (
                <button
                  type="button"
                  key={i}
                  onClick={() => setSelectedImage(img)}
                  aria-label={`View image ${i + 1}`}
                  aria-pressed={selectedImage === img}
                  className={cn(
                    "h-16 w-16 overflow-hidden border transition-all",
                    selectedImage === img
                      ? "border-fc-earth ring-1 ring-fc-earth"
                      : "border-fc-cream-200 opacity-70 hover:opacity-100"
                  )}
                >
                  <ProductImage
                    productName={data.name}
                    categoryName={data.categoryName}
                    imageUrl={img}
                    className="h-full w-full"
                    size="sm"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Purchase panel */}
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-fc-leaf">{data.brand}</p>
            <span className="h-2.5 w-px bg-fc-cream-200" />
            <StockStatusBadge status={data.stockStatus} />
          </div>

          <h1
            className="mt-3 font-bold leading-[1.1] tracking-[-0.025em] text-fc-earth"
            style={{ fontSize: "clamp(1.7rem, 3vw, 2.25rem)" }}
          >
            {data.name}
          </h1>

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <RatingStars rating={data.rating} showValue count={data.reviewCount} />
            <a href="#reviews" className="text-[11px] font-semibold text-fc-earth underline decoration-navy-300 underline-offset-4 hover:decoration-fc-earth">
              Read reviews
            </a>
            <span className="text-[11px] text-navy-400">SKU {data.sku}</span>
          </div>

          <div className="mt-6 flex flex-wrap items-baseline gap-3 border-y border-fc-cream-200 py-5">
            <span className="tnum text-[30px] font-bold leading-none tracking-tight text-fc-earth">
              {formatNaira(data.price)}
            </span>
            <span className="text-[13px] text-fc-smoke">/ {data.unit}</span>
            {data.compareAtPrice && (
              <>
                <span className="tnum text-[14px] text-navy-400 line-through">{formatNaira(data.compareAtPrice)}</span>
                <span className="bg-fc-market px-2 py-0.5 text-[10px] font-bold text-white">
                  SAVE {discount}%
                </span>
              </>
            )}
          </div>

          <p className="mt-5 max-w-prose text-[14px] leading-relaxed text-navy-600">{data.description}</p>

          {data.stock > 0 && data.stock <= 10 && !outOfStock && (
            <p className="mt-4 flex items-center gap-1.5 text-[12px] font-semibold text-warning-700">
              Only {data.stock} left in this batch — order soon.
            </p>
          )}

          <div className="mt-6 flex flex-wrap items-stretch gap-2.5">
            <div className="inline-flex items-center border border-navy-300 bg-white">
              <button
                type="button"
                aria-label="Decrease quantity"
                className="flex h-12 w-11 items-center justify-center text-navy-600 transition-colors hover:bg-fc-cream disabled:opacity-30"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                disabled={qty <= 1 || outOfStock}
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="tnum w-10 text-center text-[13px] font-bold text-fc-earth">{qty}</span>
              <button
                type="button"
                aria-label="Increase quantity"
                className="flex h-12 w-11 items-center justify-center text-navy-600 transition-colors hover:bg-fc-cream disabled:opacity-30"
                onClick={() => setQty((q) => Math.min(data.stock, q + 1))}
                disabled={qty >= data.stock || outOfStock}
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={outOfStock}
              onClick={() => {
                if (inCartQty > 0) setQuantity(data.id, inCartQty + qty)
                else addItem(data, qty)
              }}
              className="flex h-12 min-w-[160px] flex-1 items-center justify-center gap-2 bg-fc-earth px-6 text-[12px] font-bold uppercase tracking-[0.08em] text-fc-cream transition-colors hover:bg-fc-market disabled:cursor-not-allowed disabled:bg-navy-300"
            >
              <ShoppingBag className="h-4 w-4" />
              {outOfStock ? "Sold out" : inCartQty > 0 ? "Add more to cart" : "Add to cart"}
            </button>

            <button
              type="button"
              aria-label={has(data.id) ? "Remove from wishlist" : "Save to wishlist"}
              aria-pressed={has(data.id)}
              onClick={() => toggle(data)}
              className="flex h-12 w-12 items-center justify-center border border-navy-300 text-fc-earth transition-colors hover:border-fc-earth hover:bg-fc-cream"
            >
              <Heart className={cn("h-4 w-4", has(data.id) && "fill-fc-market text-fc-market")} />
            </button>
          </div>

          {inCartQty > 0 && (
            <p className="mt-2.5 text-[11px] text-fc-smoke">
              {inCartQty} already in your cart ·{" "}
              <Link to="/cart" className="font-semibold text-fc-earth underline underline-offset-2">View cart</Link>
            </p>
          )}

          <div className="mt-7 divide-y divide-fc-cream-200 border-t border-fc-cream-200">
            {[
              { icon: Truck, title: "Same-day delivery", copy: "Order before 2 PM, Monday to Saturday, across Lagos." },
              { icon: RotateCcw, title: "Freshness guarantee", copy: "Not up to standard? We replace or refund at the door." },
              { icon: ShieldCheck, title: "Secure payment", copy: "Card, bank transfer, or cash on delivery." },
            ].map((row) => (
              <div key={row.title} className="flex items-start gap-3 py-3.5">
                <row.icon className="mt-0.5 h-4 w-4 shrink-0 text-fc-leaf" strokeWidth={1.6} />
                <div>
                  <p className="text-[12px] font-bold text-fc-earth">{row.title}</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-fc-smoke">{row.copy}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Detail tabs */}
      <Tabs defaultValue="information" className="mt-12">
        <TabsList>
          <TabsTrigger value="information">Product information</TabsTrigger>
          <TabsTrigger value="delivery">Delivery &amp; returns</TabsTrigger>
          <TabsTrigger value="reviews" id="reviews">Reviews ({reviewsList.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="information">
          <dl className="grid max-w-3xl gap-x-12 sm:grid-cols-2">
            {(Array.isArray(data.details) ? data.details : []).map((d: { label: string; value: string }) => (
              <div key={d.label} className="flex justify-between gap-4 border-b border-fc-cream-200 py-3">
                <dt className="text-[12px] text-fc-smoke">{d.label}</dt>
                <dd className="text-right text-[12px] font-semibold text-fc-earth">{d.value}</dd>
              </div>
            ))}
          </dl>
        </TabsContent>

        <TabsContent value="delivery">
          <div className="max-w-2xl space-y-5 text-[13px] leading-relaxed text-navy-600">
            <div>
              <h3 className="text-[13px] font-bold text-fc-earth">Delivery</h3>
              <p className="mt-1.5">
                We deliver across Lagos daily with express (two-hour) and scheduled windows.
                Orders above ₦50,000 qualify for free standard delivery.
              </p>
            </div>
            <div>
              <h3 className="text-[13px] font-bold text-fc-earth">Returns</h3>
              <p className="mt-1.5">
                Fresh items can be refused at the door if they do not meet our standard.
                Sealed pantry goods can be returned within 24 hours, unopened. Raise either
                from your order page and we will arrange a pickup or refund.
              </p>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="reviews">
          <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <div className="border border-fc-cream-200 bg-fc-cream/40 p-5">
                <p className="tnum text-[40px] font-bold leading-none tracking-tight text-fc-earth">
                  {data.rating.toFixed(1)}
                </p>
                <RatingStars rating={data.rating} className="mt-2" />
                <p className="mt-2 text-[11px] text-fc-smoke">{reviewsList.length} verified reviews</p>
                <button
                  type="button"
                  onClick={() => setShowReviewForm(!showReviewForm)}
                  className="mt-4 w-full border border-fc-earth py-2 text-[11px] font-bold uppercase tracking-[0.08em] text-fc-earth transition-colors hover:bg-fc-earth hover:text-fc-cream"
                >
                  {showReviewForm ? "Cancel" : "Write a review"}
                </button>
              </div>
            </div>

            <div className="min-w-0">
              {showReviewForm && (
                <form onSubmit={handleReviewSubmit} className="mb-6 border border-fc-cream-200 bg-white p-5">
                  <h4 className="text-[14px] font-bold text-fc-earth">Share your experience</h4>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="text-[11px] font-semibold text-navy-600" htmlFor="rv-name">Your name</label>
                      <input
                        id="rv-name"
                        type="text"
                        placeholder={user?.name ?? "Signed-in customer"}
                        value={user ? newReviewName || user.name : newReviewName}
                        onChange={(e) => setNewReviewName(e.target.value)}
                        className={inputClass}
                        disabled={!user}
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-navy-600" htmlFor="rv-rating">Rating</label>
                      <select
                        id="rv-rating"
                        value={newReviewRating}
                        onChange={(e) => setNewReviewRating(Number(e.target.value))}
                        className={inputClass}
                      >
                        <option value={5}>5 — Excellent</option>
                        <option value={4}>4 — Very good</option>
                        <option value={3}>3 — Acceptable</option>
                        <option value={2}>2 — Below expectations</option>
                        <option value={1}>1 — Disappointed</option>
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="text-[11px] font-semibold text-navy-600" htmlFor="rv-title">Headline</label>
                      <input
                        id="rv-title"
                        type="text"
                        required
                        placeholder="e.g. Fresh, neatly packed, arrived early"
                        value={newReviewTitle}
                        onChange={(e) => setNewReviewTitle(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="text-[11px] font-semibold text-navy-600" htmlFor="rv-body">Review</label>
                      <textarea
                        id="rv-body"
                        required
                        rows={3}
                        placeholder="Tell other shoppers about freshness, packaging or taste…"
                        value={newReviewComment}
                        onChange={(e) => setNewReviewComment(e.target.value)}
                        className="mt-1.5 w-full border border-navy-300 bg-white px-3 py-2 text-[13px] leading-relaxed text-fc-earth outline-none transition-colors placeholder:text-navy-400 focus:border-fc-earth"
                      />
                    </div>
                  </div>
                  <div className="mt-4 flex justify-end">
                    <button
                      type="submit"
                      disabled={submittingReview}
                      className="bg-fc-earth px-4 py-2.5 text-[11px] font-bold uppercase tracking-[0.08em] text-fc-cream transition-colors hover:bg-fc-earth-800 disabled:opacity-50"
                    >
                      {submittingReview ? "Submitting…" : "Submit review"}
                    </button>
                  </div>
                </form>
              )}

              {reviewsList.length === 0 ? (
                <p className="border border-dashed border-navy-200 py-10 text-center text-[13px] text-fc-smoke">
                  No reviews yet. Be the first to write one.
                </p>
              ) : (
                <div className="divide-y divide-fc-cream-200 border-t border-fc-cream-200">
                  {reviewsList.map((r) => (
                    <ReviewCard key={r.id} review={r} />
                  ))}
                </div>
              )}
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {related.length > 0 && (
        <section className="mt-14 border-t border-fc-cream-200 pt-10">
          <div className="mb-5 flex items-end justify-between">
            <h2 className="display text-fc-earth" style={{ fontSize: "clamp(1.5rem, 2.6vw, 1.9rem)" }}>
              From the same aisle
            </h2>
            <Link
              to={`/categories/${data.categoryId}`}
              className="text-[11px] font-bold uppercase tracking-[0.08em] text-fc-earth underline decoration-navy-300 underline-offset-4 hover:decoration-fc-earth"
            >
              All {data.categoryName}
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-px border border-fc-cream-200 bg-fc-cream-200 sm:grid-cols-3 lg:grid-cols-5">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
