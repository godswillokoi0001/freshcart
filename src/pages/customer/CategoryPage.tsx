import { Link, useParams } from "react-router-dom"
import * as React from "react"
import { PackageSearch } from "lucide-react"
import { CategoryBanner } from "@components/customer/CategoryCard"
import { ProductGrid } from "@components/customer/ProductCard"
import { EmptyState } from "@components/ui/EmptyState"
import { useApi } from "@services/api"
import { categories } from "@data/categories"
import { products as catalogProducts } from "@data/products"
export function CategoryPage() {
  const { productApi, categoryApi } = useApi()
  const { category } = useParams()
  const [cat, setCat] = React.useState<any>(null)
  const [list, setList] = React.useState<any[]>([])
  const [others, setOthers] = React.useState<any[]>([])

  React.useEffect(() => {
    let cancelled = false
    const init = async () => {
      try {
        const allCats = await categoryApi.list()
        const found = (allCats || []).find(
          (c: any) => c.slug === category || c.id === category
        )
        if (cancelled || !found) return
        setCat(found)
        setOthers((allCats || []).filter((c: any) => c.id !== found.id).slice(0, 6))

        const prodRes = await productApi.list({ category: found.id, limit: 200 })
        if (!cancelled) setList(prodRes.products || [])
      } catch (err) {
        console.warn("Category page data fetch failed, using local catalogue:", err)
        const found = categories.find((c) => c.slug === category || c.id === category)
        if (cancelled || !found) return
        setCat(found)
        setOthers(categories.filter((c) => c.id !== found.id).slice(0, 6))
        setList(catalogProducts.filter((p) => p.categoryId === found.id))
      }
    }
    init()
    return () => {
      cancelled = true
    }
  }, [category, productApi, categoryApi])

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
                Filter & sort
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
