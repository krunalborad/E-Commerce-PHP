import { PageLayout } from "@/components/layout/PageLayout";
import { ProductCard } from "@/components/ProductCard";
import { useListProducts, useListCategories } from "@workspace/api-client-react";
import { useSearch } from "wouter";
import { useState, useEffect } from "react";
import { Search as SearchIcon, Filter, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export default function Products() {
  const searchString = useSearch();
  const searchParams = new URLSearchParams(searchString);
  const initialCategory = searchParams.get("category") || "";
  const initialSearch = searchParams.get("search") || "";
  
  const [category, setCategory] = useState(initialCategory);
  const [search, setSearch] = useState(initialSearch);
  const [sort, setSort] = useState(searchParams.get("sort") || "newest");
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  // Update URL silently
  useEffect(() => {
    const params = new URLSearchParams();
    if (category && category !== "all") params.set("category", category);
    if (search) params.set("search", search);
    if (sort && sort !== "newest") params.set("sort", sort);
    
    const newSearch = params.toString();
    const newUrl = `/products${newSearch ? `?${newSearch}` : ""}`;
    window.history.replaceState({}, "", newUrl);
  }, [category, search, sort]);

  const { data: productsData, isLoading } = useListProducts({
    category: category === "all" ? undefined : category || undefined,
    search: search || undefined,
    sort,
    limit: 24,
  });

  const { data: categories } = useListCategories();

  return (
    <PageLayout>
      <div className="container mx-auto px-4 py-12">
        <div className="mb-12">
          <h1 className="font-serif text-5xl mb-4">Shop</h1>
          <p className="text-muted-foreground">Discover our entire collection.</p>
        </div>

        <div className="flex flex-col lg:flex-row gap-12">
          {/* Mobile Filter Toggle */}
          <div className="lg:hidden flex gap-4">
            <Button variant="outline" className="flex-1 rounded-none" onClick={() => setIsFilterOpen(!isFilterOpen)}>
              <Filter size={16} className="mr-2" /> 
              Filters & Sort
            </Button>
          </div>

          {/* Sidebar / Filters */}
          <div className={`lg:w-64 flex-shrink-0 ${isFilterOpen ? 'block' : 'hidden lg:block'}`}>
            <div className="sticky top-24 space-y-10">
              
              {/* Search */}
              <div>
                <h3 className="text-sm font-medium uppercase tracking-widest mb-4">Search</h3>
                <div className="relative">
                  <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
                  <Input 
                    placeholder="Search products..." 
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-9 rounded-none"
                  />
                </div>
              </div>

              {/* Categories */}
              <div>
                <h3 className="text-sm font-medium uppercase tracking-widest mb-4">Categories</h3>
                <div className="flex flex-col gap-2">
                  <button 
                    onClick={() => setCategory("all")}
                    className={`text-left text-sm transition-colors ${!category || category === "all" ? "text-primary font-medium" : "text-muted-foreground hover:text-primary"}`}
                  >
                    All Categories
                  </button>
                  {categories?.map((cat) => (
                    <button 
                      key={cat.id}
                      onClick={() => setCategory(cat.slug)}
                      className={`text-left text-sm transition-colors ${category === cat.slug ? "text-primary font-medium" : "text-muted-foreground hover:text-primary"}`}
                    >
                      {cat.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Sort */}
              <div>
                <h3 className="text-sm font-medium uppercase tracking-widest mb-4">Sort By</h3>
                <div className="flex flex-col gap-2">
                  {[
                    { value: "newest", label: "Newest Arrivals" },
                    { value: "price_asc", label: "Price: Low to High" },
                    { value: "price_desc", label: "Price: High to Low" }
                  ].map((option) => (
                    <button 
                      key={option.value}
                      onClick={() => setSort(option.value)}
                      className={`text-left text-sm transition-colors ${sort === option.value ? "text-primary font-medium" : "text-muted-foreground hover:text-primary"}`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Product Grid */}
          <div className="flex-1">
            {isLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-x-8 gap-y-12">
                {[1, 2, 3, 4, 5, 6].map(i => (
                  <div key={i} className="animate-pulse flex flex-col gap-4">
                    <div className="bg-secondary/50 aspect-[3/4] w-full" />
                    <div className="h-4 bg-secondary/50 w-2/3" />
                  </div>
                ))}
              </div>
            ) : productsData?.products.length === 0 ? (
              <div className="text-center py-32 bg-secondary/30">
                <h3 className="font-serif text-2xl mb-2">No products found</h3>
                <p className="text-muted-foreground">Try adjusting your search or filters.</p>
                <Button 
                  variant="outline" 
                  className="mt-6 rounded-none"
                  onClick={() => { setCategory("all"); setSearch(""); }}
                >
                  Clear Filters
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-x-8 gap-y-16">
                {productsData?.products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </PageLayout>
  );
}
