import { Link, useParams } from "react-router-dom"
import * as React from "react"
import { PackageSearch } from "lucide-react"
import { CategoryBanner } from "@components/customer/CategoryCard"
import { ProductGrid, ProductGridSkeleton } from "@components/customer/ProductCard"
import { EmptyState } from "@components/ui/EmptyState"
import { useApi } from "@services/api"
import type { Category, Product } from "@app-types/index"

export function CategoryPage() {
  const { productApi, categoryApi } = useApi()
  const { category } = useParams()
  const [cat, setCat] = React.useState<Category | null>(null)
  const [list, setList] = React.useState<Product[]>([])
  const [others, setOthers] = React.useState<Category[]>([])
  const [loading, setLoading] = React.useState(true)

  React.useEffect(() => {
    let cancelled = false
    const init = async () => {
      setLoading(true)
      setCat(null)
      try {
        const allCats = (await categoryApi.list()) as Category[]
        const categories = Array.isArray(allCats) ? allCats : []
        const match = categories.find((c) => c.slug === category || c.id === category) ?? null
        if (cancelled) return
        setCat(match)
        setOthers(categories.filter((c) => c.id !== match?.id).slice(0, 6))
        if (match) {
          const prodRes = await productApi.list({ category: match.id, limit: 200 })
          if (!cancelled) setList((prodRes.products || []) as Product[])
        }
      } catch (err) {
        console.warn("Category page data fetch failed:", err)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    init()
    return () => {
      cancelled = true
    }
  }, [category, productApi, categoryApi])

  if (loading) {
    return (
      <div>
        <div className="border-b border-fc-cream-200 bg-fc-cream">
          <div className="container py-8 sm:py-10">
            <div className="h-3 w-40 animate-pulse bg-fc-cream-200" />
            <div className="mt-5 h-10 w-64 animate-pulse bg-fc-cream-200" />
            <div className="mt-3 h-3 w-80 animate-pulse bg-fc-cream-200" />
          </div>
        </div>
        <div className="container py-8">
          <ProductGridSkeleton count={10} />
        </div>
      </div>
    )
  }

  if (!cat) {
    return (
      <div className="container py-16">
        <EmptyState
          icon={PackageSearch}
          title="That aisle doesn't exist."
          description="The category you're looking for may have been renamed or retired."
          action={{ label: "Browse all aisles", href: "/categories" }}
        />
      </div>
    )
  }

  return (
    <div>
      <div className="border-b border-fc-cream-200 bg-fc-cream">
        <div className="container py-8 sm:py-10">
          <nav className="mb-5 flex items-center gap-1.5 text-[11px] text-navy-500" aria-label="Breadcrumb">
            <Link to="/" className="hover:text-fc-earth">Home</Link>
            <span className="text-navy-300">/</span>
            <Link to="/categories" className="hover:text-fc-earth">Aisles</Link>
            <span className="text-navy-300">/</span>
            <span className="font-semibold text-fc-earth">{cat.name}</span>
          </nav>
          <CategoryBanner category={cat} />
        </div>
      </div>

      <div className="container py-8 sm:py-10">
        {list.length === 0 ? (
          <EmptyState
            icon={PackageSearch}
            title={`Nothing in ${cat.name} right now.`}
            description="We're restocking this aisle. In the meantime, the rest of the supermarket is open."
            action={{ label: "Shop all products", href: "/shop" }}
          />
        ) : (
          <>
            <div className="mb-5 flex items-baseline justify-between gap-4">
              <p className="text-[12px] text-fc-smoke">
                <span className="font-bold text-fc-earth">{list.length}</span> products in {cat.name}
              </p>
              <Link
                to={`/shop?category=${cat.id}`}
                className="text-[11px] font-bold uppercase tracking-[0.08em] text-fc-earth underline decoration-navy-300 underline-offset-4 hover:decoration-fc-earth"
              >
                Filter &amp; sort
              </Link>
            </div>
            <ProductGrid products={list} />
          </>
        )}

        <section className="mt-14">
          <h2 className="text-[13px] font-bold uppercase tracking-[0.12em] text-fc-smoke">Continue shopping</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {others.map((c) => (
              <Link
                key={c.id}
                to={`/categories/${c.slug}`}
                className="border border-fc-cream-200 bg-white px-3 py-1.5 text-[12px] font-medium text-fc-earth transition-colors hover:border-fc-earth hover:bg-fc-cream"
              >
                {c.name}
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
