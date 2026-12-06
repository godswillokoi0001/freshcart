import { Link } from "react-router-dom"
import { Heart, Trash2 } from "lucide-react"
import { Button } from "@components/ui/Button"
import { EmptyState } from "@components/ui/EmptyState"
import { PageHeader } from "@components/shared/PageHeader"
import { ProductCard } from "@components/customer/ProductCard"
import { useWishlist } from "@context/WishlistContext"
import { useAuth } from "@context/AuthContext"

export function WishlistPage() {
  const { user } = useAuth()
  const { products, count, toggle } = useWishlist()

  if (!user) {
    return (
      <div>
        <PageHeader
          title="Your wishlist"
          description="Saved items follow your account, so they are waiting on any device you sign in from."
          breadcrumb={[{ label: "Home", to: "/" }, { label: "Wishlist" }]}
        />
        <div className="container py-6">
          <EmptyState
            icon={Heart}
            title="Sign in to keep a wishlist"
            description="Save products now and find them here — on any device you sign in from."
            action={{ label: "Sign in", href: "/sign-in" }}
            secondaryAction={{ label: "Create an account", href: "/sign-up" }}
          />
        </div>
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title="Saved for later"
        description={`${count} item${count !== 1 ? "s" : ""} kept aside. Move them to the cart when the week is planned.`}
        breadcrumb={[{ label: "Home", to: "/" }, { label: "Wishlist" }]}
        actions={
          products.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (confirm("Remove all items from your wishlist?")) products.forEach((p) => toggle(p))
              }}
            >
              <Trash2 className="h-3.5 w-3.5" /> Clear list
            </Button>
          )
        }
      />

      <div className="container py-7 sm:py-9">
        {products.length === 0 ? (
          <EmptyState
            icon={Heart}
            title="Nothing saved yet."
            description="Tap the heart on any product and it will wait for you here."
            action={{ label: "Start shopping", href: "/shop" }}
            secondaryAction={{ label: "See today's deals", href: "/deals" }}
          />
        ) : (
          <div className="grid grid-cols-2 gap-px border border-fc-cream-200 bg-fc-cream-200 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}

        <p className="mt-6 text-[11px] text-fc-smoke">
          Looking for a past purchase? <Link to="/orders" className="font-semibold text-fc-leaf hover:underline">Your orders</Link> keeps the receipts.
        </p>
      </div>
    </div>
  )
}
