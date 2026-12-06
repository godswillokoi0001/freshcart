import { Link } from "react-router-dom"
import { CategoryCard } from "@components/customer/CategoryCard"
import { categories } from "@data/categories"

export function CategoriesPage() {
  const departments = [
    { title: "Fresh & farm", ids: ["vegetables", "fruits", "eggs", "chicken", "meat", "fish"] },
    { title: "Pantry staples", ids: ["rice", "beans", "garri", "grains", "pasta", "noodles", "cooking-oil", "bread"] },
    { title: "Dairy & drinks", ids: ["milk", "beverages", "cereals", "biscuits"] },
    { title: "Home & care", ids: ["cleaning", "personal-care", "baby-products", "household"] },
  ]

  return (
    <div>
      <header className="border-b border-fc-cream-200 bg-fc-cream">
        <div className="container py-9 sm:py-12">
          <nav className="mb-4 flex items-center gap-1.5 text-[11px] text-navy-500" aria-label="Breadcrumb">
            <Link to="/" className="hover:text-fc-earth">Home</Link>
            <span className="text-navy-300">/</span>
            <span className="font-semibold text-fc-earth">Aisles</span>
          </nav>
          <h1 className="display max-w-2xl text-fc-earth" style={{ fontSize: "clamp(2rem, 4vw, 3rem)" }}>
            Twenty-two aisles, one shop.
          </h1>
          <p className="mt-3 max-w-xl text-[13px] leading-relaxed text-fc-smoke">
            From the butchery counter to the cleaning cupboard — browse the
            supermarket the way you would walk it.
          </p>
        </div>
      </header>

      <div className="container py-10 sm:py-14">
        <div className="space-y-12">
          {departments.map((dept, i) => {
            const list = dept.ids
              .map((id) => categories.find((c) => c.id === id))
              .filter(Boolean) as typeof categories
            if (!list.length) return null
            return (
              <section key={dept.title}>
                <div className="mb-5 flex items-baseline gap-4 border-b border-fc-cream-200 pb-3">
                  <span className="tnum text-[10px] font-semibold text-navy-300">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <h2 className="text-[17px] font-bold tracking-tight text-fc-earth">{dept.title}</h2>
                  <span className="tnum ml-auto text-[10px] uppercase tracking-[0.1em] text-navy-400">
                    {list.length} aisles
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-6">
                  {list.map((c) => (
                    <CategoryCard key={c.id} category={c} />
                  ))}
                </div>
              </section>
            )
          })}
        </div>
      </div>
    </div>
  )
}
