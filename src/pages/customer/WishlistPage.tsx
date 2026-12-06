import { Link } from "react-router-dom"
import { Heart, Trash2 } from "lucide-react"
import { Button } from "@components/ui/Button"
import { EmptyState } from "@components/ui/EmptyState"
import { ProductCard } from "@components/customer/ProductCard"
import { useWishlist } from "@context/WishlistContext"
import { useAuth } from "@context/AuthContext"

export function WishlistPage() {
  const { user } = useAuth()
  const { products, count, toggle } = useWishlist()

  if (!user) {
    return (
      <div className="container py-10">
        <h1 className="display text-fc-earth" style={{ fontSize: "2rem" }}>Your wishlist</h1>
        <EmptyState
          icon={Heart}
          title="Sign in to keep a wishlist"
          description="Save products now and find them here — on any device you sign in from."
          action={{ label: "Sign in", href: "/sign-in" }}
          secondaryAction={{ label: "Create an account", href: "/sign-up" }}
        />
      </div>
    )
  }

  return (
    <div className="container py-8 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-fc-cream-200 pb-5">
        <div>
          <nav className="mb-3 flex items-center gap-1.5 text-[11px] text-navy-500" aria-label="Breadcrumb">
            <Link to="/" className="hover:text-fc-earth">Home</Link>
            <span className="text-navy-300">/</span>
            <span className="font-semibold text-fc-earth">Wishlist</span>
          </nav>
          <h1 className="display text-fc-earth" style={{ fontSize: "clamp(1.9rem, 3.2vw, 2.5rem)" }}>
            Saved for later
          </h1>
          <p className="mt-1.5 text-[13px] text-fc-smoke">
            {count} item{count !== 1 ? "s" : ""} kept aside
          </p>
        </div>

        {products.length > 0 && (
          <Button
            variant="ghost"
            size="sm"
            className="text-navy-500"
            onClick={() => {
              if (confirm("Remove all items from your wishlist?")) products.forEach((p) => toggle(p))
            }}
          >
            <Trash2 className="h-3.5 w-3.5" /> Clear list
          </Button>
        )}
      </div>

      {products.length === 0 ? (
        <EmptyState
          icon={Heart}
          title="Nothing saved yet."
          description="Tap the heart on any product and it will wait for you here."
          action={{ label: "Start shopping", href: "/shop" }}
          secondaryAction={{ label: "See today's deals", href: "/deals" }}
        />
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-px border border-fc-cream-200 bg-fc-cream-200 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  )
}
