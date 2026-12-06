import * as React from "react"
import { Link, useSearchParams } from "react-router-dom"
import { Search, SlidersHorizontal, X, PackageSearch, ChevronDown } from "lucide-react"
import { Button } from "@components/ui/Button"
import { Checkbox } from "@components/ui/Checkbox"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@components/ui/Select"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger, SheetClose } from "@components/ui/Sheet"
import { EmptyState } from "@components/ui/EmptyState"
import { ProductGrid, ProductGridSkeleton } from "@components/customer/ProductCard"
import { useApi } from "@services/api"
import { formatNaira } from "@lib/format"
import { cn } from "@lib/utils"

const PAGE_SIZE = 20
type SortOption = "popular" | "price-asc" | "price-desc" | "name" | "discount"

const sortLabels: Record<SortOption, string> = {
  popular: "Most popular",
  "price-asc": "Price: low to high",
  "price-desc": "Price: high to low",
  name: "Name A–Z",
  discount: "Biggest saving",
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-fc-cream-200 pt-4 first:border-t-0 first:pt-0">
      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-fc-smoke">{title}</p>
      <div className="mt-3">{children}</div>
    </div>
  )
}

export function ShopPage() {
  const { productApi, categoryApi, brandApi } = useApi()
  const [params, setParams] = useSearchParams()
  const query = params.get("q") ?? ""
  const categoryFilter = params.getAll("category")
  const brandFilter = params.getAll("brand")
  const availability = params.get("availability") ?? "all"
  const maxPrice = Number(params.get("maxPrice") ?? 100000)
  const sort = (params.get("sort") as SortOption) ?? "popular"
  const [visible, setVisible] = React.useState(PAGE_SIZE)
  const [searchInput, setSearchInput] = React.useState(query)
  const [drawerOpen, setDrawerOpen] = React.useState(false)
  const [products, setProducts] = React.useState<any[]>([])
  const [categories, setCategories] = React.useState<any[]>([])
  const [brands, setBrands] = React.useState<any[]>([])
  const [loading, setLoading] = React.useState(true)
  const [loadFailed, setLoadFailed] = React.useState(false)
  const [reloadKey, setReloadKey] = React.useState(0)

  const update = (fn: (p: URLSearchParams) => void) => {
    const next = new URLSearchParams(params)
    fn(next)
    setVisible(PAGE_SIZE)
    setParams(next, { replace: true })
  }

  React.useEffect(() => setSearchInput(query), [query])

  React.useEffect(() => {
    let cancelled = false
    setLoading(true)
    setLoadFailed(false)
    const init = async () => {
      try {
        const [catRes, prodRes, brandRes] = await Promise.all([
          categoryApi.list(),
          productApi.list({ limit: 200 }),
          brandApi.list(),
        ])
        if (cancelled) return
        setCategories(Array.isArray(catRes) ? catRes : [])
        setProducts(prodRes.products || [])
        setBrands(Array.isArray(brandRes) ? brandRes : [])
      } catch (err) {
        console.warn("Shop page data fetch failed:", err)
        if (!cancelled) setLoadFailed(true)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    init()
    return () => {
      cancelled = true
    }
  }, [productApi, categoryApi, brandApi, reloadKey])

  const filtered = React.useMemo(() => {
    let list = [...products]
    if (query) {
      const q = query.toLowerCase()
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.categoryName.toLowerCase().includes(q)
      )
    }
    if (categoryFilter.length) list = list.filter((p) => categoryFilter.includes(p.categoryId))
    if (brandFilter.length) list = list.filter((p) => brandFilter.includes(p.brand))
    if (maxPrice < 100000) list = list.filter((p) => p.price <= maxPrice)
    if (availability === "in-stock") list = list.filter((p) => p.stockStatus === "IN_STOCK" || p.stockStatus === "LOW_STOCK")
    if (availability === "on-sale") list = list.filter((p) => p.compareAtPrice)

    switch (sort) {
      case "price-asc": list.sort((a, b) => a.price - b.price); break
      case "price-desc": list.sort((a, b) => b.price - a.price); break
      case "name": list.sort((a, b) => a.name.localeCompare(b.name)); break
      case "discount":
        list.sort((a, b) => (b.compareAtPrice ? b.compareAtPrice - b.price : 0) - (a.compareAtPrice ? a.compareAtPrice - a.price : 0))
        break
      default: list.sort((a, b) => b.reviewCount - a.reviewCount); break
    }
    return list
  }, [query, categoryFilter, brandFilter, availability, maxPrice, sort])

  const activeFilterCount =
    categoryFilter.length + brandFilter.length + (availability !== "all" ? 1 : 0) + (maxPrice < 100000 ? 1 : 0)

  const toggleArrayParam = (key: string, value: string) => {
    update((p) => {
      const current = p.getAll(key)
      p.delete(key)
      const next = current.includes(value) ? current.filter((v) => v !== value) : [...current, value]
      next.forEach((v) => p.append(key, v))
    })
  }

  const clearAll = () => {
    setParams(new URLSearchParams(query ? { q: query } : {}), { replace: true })
    setVisible(PAGE_SIZE)
  }

  const filtersPanel = (
    <div className="space-y-5">
      {categories.length > 0 && (
      <FilterGroup title="Department">
        <div className="max-h-[260px] space-y-2 overflow-y-auto pr-1">
          {categories.map((c) => (
            <label key={c.id} className="flex cursor-pointer items-center gap-2.5 text-[13px] text-navy-600 transition-colors hover:text-fc-earth">
              <Checkbox
                checked={categoryFilter.includes(c.id)}
                onCheckedChange={() => toggleArrayParam("category", c.id)}
              />
              <span className="flex-1 truncate">{c.name}</span>
              <span className="tnum text-[10px] text-navy-400">{c.productCount}</span>
            </label>
          ))}
        </div>
      </FilterGroup>
      )}

      {brands.length > 0 && (
      <FilterGroup title="Brand">
        <div className="max-h-[210px] space-y-2 overflow-y-auto pr-1">
          {brands.map((b) => (
            <label key={b.id} className="flex cursor-pointer items-center gap-2.5 text-[13px] text-navy-600 transition-colors hover:text-fc-earth">
              <Checkbox
                checked={brandFilter.includes(b.name)}
                onCheckedChange={() => toggleArrayParam("brand", b.name)}
              />
              <span className="truncate">{b.name}</span>
            </label>
          ))}
        </div>
      </FilterGroup>
      )}

      <FilterGroup title="Price ceiling">
        <div className="flex items-baseline justify-between">
          <span className="tnum text-[13px] font-bold text-fc-earth">{formatNaira(maxPrice)}</span>
          <span className="text-[10px] text-navy-400">max</span>
        </div>
        <input
          type="range"
          min={500}
          max={100000}
          step={500}
          value={maxPrice}
          onChange={(e) => update((p) => p.set("maxPrice", e.target.value))}
          className="mt-2.5 w-full accent-fc-leaf"
          aria-label="Maximum price"
        />
      </FilterGroup>

      <FilterGroup title="Availability">
        <div className="space-y-2">
          {[
            { value: "all", label: "All products" },
            { value: "in-stock", label: "In stock only" },
            { value: "on-sale", label: "On sale" },
          ].map((opt) => (
            <label key={opt.value} className="flex cursor-pointer items-center gap-2.5 text-[13px] text-navy-600">
              <input
                type="radio"
                name="availability"
                checked={availability === opt.value}
                onChange={() => update((p) => p.set("availability", opt.value))}
                className="h-3.5 w-3.5 accent-fc-leaf"
              />
              {opt.label}
            </label>
          ))}
        </div>
      </FilterGroup>

      {activeFilterCount > 0 && (
        <button
          type="button"
          onClick={clearAll}
          className="flex w-full items-center justify-center gap-1.5 border border-navy-300 py-2 text-[11px] font-bold uppercase tracking-[0.08em] text-fc-earth transition-colors hover:border-fc-earth hover:bg-fc-cream"
        >
          <X className="h-3 w-3" /> Clear {activeFilterCount} filter{activeFilterCount !== 1 ? "s" : ""}
        </button>
      )}
    </div>
  )

  return (
    <div>
      {/* Page head */}
      <div className="border-b border-fc-cream-200 bg-fc-cream">
        <div className="container py-8 sm:py-10">
          <nav className="mb-4 flex items-center gap-1.5 text-[11px] text-navy-500" aria-label="Breadcrumb">
            <Link to="/" className="hover:text-fc-earth">Home</Link>
            <span className="text-navy-300">/</span>
            <span className="font-semibold text-fc-earth">Shop</span>
          </nav>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="display text-fc-earth" style={{ fontSize: "clamp(2rem, 3.6vw, 2.75rem)" }}>
                {query ? <>Results for &ldquo;{query}&rdquo;</> : "The full supermarket."}
              </h1>
              <p className="mt-2 text-[13px] text-fc-smoke">
                {loading
                  ? "Loading the catalogue…"
                  : loadFailed
                    ? "The catalogue could not be loaded right now"
                    : `${filtered.length} product${filtered.length !== 1 ? "s" : ""}${activeFilterCount > 0 ? " matching your filters" : " across every aisle"} · same-day delivery in Lagos`}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Select value={sort} onValueChange={(v) => update((p) => p.set("sort", v))}>
                <SelectTrigger className="w-[190px] bg-white" aria-label="Sort products">
                  {sortLabels[sort]}
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="popular">Most popular</SelectItem>
                  <SelectItem value="price-asc">Price: low to high</SelectItem>
                  <SelectItem value="price-desc">Price: high to low</SelectItem>
                  <SelectItem value="name">Name A–Z</SelectItem>
                  <SelectItem value="discount">Biggest saving</SelectItem>
                </SelectContent>
              </Select>

              <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
                <SheetTrigger asChild>
                  <Button variant="outline" className="lg:hidden">
                    <SlidersHorizontal className="h-4 w-4" />
                    Filters
                    {activeFilterCount > 0 && (
                      <span className="ml-0.5 flex h-4 min-w-4 items-center justify-center bg-fc-earth px-1 text-[10px] font-bold text-fc-cream">
                        {activeFilterCount}
                      </span>
                    )}
                  </Button>
                </SheetTrigger>
                <SheetContent side="left" className="w-[88vw] max-w-[340px] p-0">
                  <SheetHeader className="border-b border-fc-cream-200 px-5 py-4 text-left">
                    <SheetTitle>Refine results</SheetTitle>
                  </SheetHeader>
                  <div className="flex-1 overflow-y-auto p-5">
                    {filtersPanel}
                    <SheetClose asChild>
                      <Button className="mt-6 w-full">Show {filtered.length} results</Button>
                    </SheetClose>
                  </div>
                </SheetContent>
              </Sheet>
            </div>
          </div>
        </div>
      </div>

      <div className="container py-8">
        {/* Search + applied filters */}
        <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative min-w-0 flex-1 sm:max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-400" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") update((p) => (searchInput ? p.set("q", searchInput) : p.delete("q")))
              }}
              placeholder="Search this aisle…"
              className="h-10 w-full border border-navy-300 bg-white pl-10 pr-3 text-[13px] text-fc-earth outline-none transition-colors placeholder:text-navy-400 hover:border-navy-400 focus:border-fc-earth"
              aria-label="Search products"
            />
          </div>

          {activeFilterCount > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {categoryFilter.map((id) => {
                const label = categories.find((c) => c.id === id)?.name ?? id
                return (
                  <button
                    key={`c-${id}`}
                    onClick={() => toggleArrayParam("category", id)}
                    className="inline-flex items-center gap-1.5 bg-fc-cream px-2.5 py-1 text-[11px] font-semibold text-fc-earth transition-colors hover:bg-fc-cream-200"
                  >
                    {label} <X className="h-3 w-3" />
                  </button>
                )
              })}
              {brandFilter.map((b) => (
                <button
                  key={`b-${b}`}
                  onClick={() => toggleArrayParam("brand", b)}
                  className="inline-flex items-center gap-1.5 bg-fc-cream px-2.5 py-1 text-[11px] font-semibold text-fc-earth"
                >
                  {b} <X className="h-3 w-3" />
                </button>
              ))}
              {availability !== "all" && (
                <button
                  onClick={() => update((p) => p.delete("availability"))}
                  className="inline-flex items-center gap-1.5 bg-fc-cream px-2.5 py-1 text-[11px] font-semibold capitalize text-fc-earth"
                >
                  {availability.replace("-", " ")} <X className="h-3 w-3" />
                </button>
              )}
              <button onClick={clearAll} className="ml-1 text-[11px] font-semibold text-fc-market underline underline-offset-2">
                Clear all
              </button>
            </div>
          )}
        </div>

        <div className="flex gap-10">
          <aside className="hidden w-[232px] shrink-0 lg:block">
            <div className="sticky top-32">{filtersPanel}</div>
          </aside>

          <div className="min-w-0 flex-1">
            {loading ? (
              <ProductGridSkeleton count={PAGE_SIZE} />
            ) : loadFailed ? (
              <div className="border border-danger-200 bg-danger-50/30 px-6 py-14 text-center">
                <p className="text-[15px] font-semibold text-fc-earth">We couldn&rsquo;t load the catalogue.</p>
                <p className="mx-auto mt-1.5 max-w-sm text-[12px] leading-relaxed text-navy-600">
                  This is usually a connection problem. Your cart is safe — try again in a moment.
                </p>
                <Button className="mt-5" onClick={() => setReloadKey((k) => k + 1)}>
                  <ChevronDown className="h-4 w-4 rotate-180" /> Try again
                </Button>
              </div>
            ) : filtered.length === 0 ? (
              <EmptyState
                icon={PackageSearch}
                title={query ? "Nothing matches that search." : "This shelf is empty right now."}
                description={
                  query
                    ? "Try a different keyword, widen the price ceiling, or clear the filters to see the whole supermarket."
                    : "No products are published yet. Check back shortly — the warehouse is still loading the aisles."
                }
                action={{ label: activeFilterCount > 0 || query ? "Clear filters" : "Back to home", onClick: activeFilterCount > 0 || query ? clearAll : undefined, href: activeFilterCount > 0 || query ? undefined : "/" }}
              />
            ) : (
              <>
                <ProductGrid products={filtered.slice(0, visible)} />
                <div className="mt-8 flex flex-col items-center gap-3">
                  {visible < filtered.length && (
                    <Button variant="outline" size="lg" onClick={() => setVisible((v) => v + PAGE_SIZE)}>
                      Load {Math.min(PAGE_SIZE, filtered.length - visible)} more
                      <ChevronDown className="h-4 w-4" />
                    </Button>
                  )}
                  <p className="text-[11px] text-navy-400">
                    Showing {Math.min(visible, filtered.length)} of {filtered.length} products
                  </p>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
