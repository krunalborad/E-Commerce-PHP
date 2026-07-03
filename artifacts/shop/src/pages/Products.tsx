import { useState, useMemo } from "react";
import { useListProducts, useListCategories } from "@workspace/api-client-react";
import { ProductCard } from "@/components/ProductCard";
import { Navbar } from "@/components/layout/Navbar";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { SlidersHorizontal, X, ChevronDown, PackageOpen } from "lucide-react";
import { useLocation } from "wouter";

export default function Products() {
  const [location] = useLocation();
  const searchParams = new URLSearchParams(window.location.search);
  const categoryParam = searchParams.get('category') || 'all';

  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);
  const [filters, setFilters] = useState({
    category: categoryParam,
    minPrice: '',
    maxPrice: '',
    minRating: 'all',
    discount: 'all',
    brands: [] as string[],
    sort: 'relevance'
  });

  // Derived params for API
  const queryParams = {
    category: filters.category !== 'all' ? filters.category : undefined,
    min_price: filters.minPrice ? Number(filters.minPrice) : undefined,
    max_price: filters.maxPrice ? Number(filters.maxPrice) : undefined,
    min_rating: filters.minRating !== 'all' ? Number(filters.minRating) : undefined,
    on_sale: filters.discount !== 'all' ? '1' : undefined,
    sort: filters.sort !== 'relevance' ? filters.sort : undefined,
    brand: filters.brands.length > 0 ? filters.brands.join(',') : undefined,
  };

  const { data: productsData, isLoading } = useListProducts(queryParams);
  const products = productsData?.products;
  const totalCount = productsData?.total ?? 0;
  const { data: categories } = useListCategories();

  // Extract unique brands from current products to populate filter
  const availableBrands = useMemo(() => {
    if (!products) return [];
    const brands = new Set(products.map(p => p.brand).filter(Boolean));
    return Array.from(brands) as string[];
  }, [products]);

  const handleBrandToggle = (brand: string) => {
    setFilters(prev => ({
      ...prev,
      brands: prev.brands.includes(brand)
        ? prev.brands.filter(b => b !== brand)
        : [...prev.brands, brand]
    }));
  };

  const applyPriceFilter = (e: React.FormEvent) => {
    e.preventDefault();
    // triggers re-render with new params
  };

  const clearFilters = () => {
    setFilters({
      category: 'all',
      minPrice: '',
      maxPrice: '',
      minRating: 'all',
      discount: 'all',
      brands: [],
      sort: 'relevance'
    });
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />

      <main className="flex-1 container mx-auto px-4 py-8 flex flex-col md:flex-row gap-8">
        
        {/* Mobile Filters Toggle */}
        <div className="md:hidden flex items-center justify-between mb-4">
          <h1 className="font-serif text-3xl">Shop</h1>
          <Button variant="outline" onClick={() => setIsMobileFiltersOpen(true)} className="flex items-center gap-2 rounded-none">
            <SlidersHorizontal size={16} /> Filters
          </Button>
        </div>

        {/* Sidebar Filters */}
        <aside className={`
          w-full md:w-64 shrink-0 
          ${isMobileFiltersOpen ? 'fixed inset-0 z-50 bg-background p-6 overflow-y-auto block' : 'hidden md:block'}
        `}>
          {isMobileFiltersOpen && (
            <div className="flex items-center justify-between mb-8 md:hidden">
              <h2 className="font-serif text-2xl">Filters</h2>
              <button onClick={() => setIsMobileFiltersOpen(false)}><X size={24} /></button>
            </div>
          )}

          <div className="space-y-8">
            <div className="flex items-center justify-between">
              <h3 className="font-medium uppercase tracking-wider text-sm">Filters</h3>
              <button onClick={clearFilters} className="text-xs text-muted-foreground hover:text-primary underline underline-offset-2">
                Clear All
              </button>
            </div>

            {/* Category Filter */}
            <div className="space-y-4">
              <h4 className="font-serif text-xl">Category</h4>
              <RadioGroup 
                value={filters.category} 
                onValueChange={(val) => setFilters(prev => ({ ...prev, category: val }))}
              >
                <div className="flex items-center space-x-2 mb-2">
                  <RadioGroupItem value="all" id="cat-all" />
                  <Label htmlFor="cat-all" className="font-normal cursor-pointer text-sm">All Categories</Label>
                </div>
                {categories?.map((cat) => (
                  <div key={cat.id} className="flex items-center space-x-2 mb-2">
                    <RadioGroupItem value={cat.slug} id={`cat-${cat.slug}`} />
                    <Label htmlFor={`cat-${cat.slug}`} className="font-normal cursor-pointer text-sm">{cat.name}</Label>
                  </div>
                ))}
              </RadioGroup>
            </div>

            <hr className="border-border" />

            {/* Price Filter */}
            <div className="space-y-4">
              <h4 className="font-serif text-xl">Price Range</h4>
              <form onSubmit={applyPriceFilter} className="flex items-center gap-2">
                <Input 
                  type="number" 
                  placeholder="Min" 
                  className="rounded-none h-9 text-sm"
                  value={filters.minPrice}
                  onChange={(e) => setFilters(prev => ({ ...prev, minPrice: e.target.value }))}
                />
                <span className="text-muted-foreground">-</span>
                <Input 
                  type="number" 
                  placeholder="Max" 
                  className="rounded-none h-9 text-sm"
                  value={filters.maxPrice}
                  onChange={(e) => setFilters(prev => ({ ...prev, maxPrice: e.target.value }))}
                />
                <Button type="submit" size="sm" variant="secondary" className="rounded-none h-9">Go</Button>
              </form>
            </div>

            <hr className="border-border" />

            {/* Rating Filter */}
            <div className="space-y-4">
              <h4 className="font-serif text-xl">Rating</h4>
              <RadioGroup 
                value={filters.minRating} 
                onValueChange={(val) => setFilters(prev => ({ ...prev, minRating: val }))}
              >
                {[ { v: 'all', l: 'Any Rating' }, { v: '4', l: '4★ & above' }, { v: '3', l: '3★ & above' } ].map(opt => (
                  <div key={opt.v} className="flex items-center space-x-2 mb-2">
                    <RadioGroupItem value={opt.v} id={`rate-${opt.v}`} />
                    <Label htmlFor={`rate-${opt.v}`} className="font-normal cursor-pointer text-sm">{opt.l}</Label>
                  </div>
                ))}
              </RadioGroup>
            </div>

            <hr className="border-border" />

            {/* Discount Filter */}
            <div className="space-y-4">
              <h4 className="font-serif text-xl">Promotions</h4>
              <RadioGroup 
                value={filters.discount} 
                onValueChange={(val) => setFilters(prev => ({ ...prev, discount: val }))}
              >
                <div className="flex items-center space-x-2 mb-2">
                  <RadioGroupItem value="all" id="disc-all" />
                  <Label htmlFor="disc-all" className="font-normal cursor-pointer text-sm">All Items</Label>
                </div>
                <div className="flex items-center space-x-2 mb-2">
                  <RadioGroupItem value="sale" id="disc-sale" />
                  <Label htmlFor="disc-sale" className="font-normal cursor-pointer text-sm text-red-600">On Sale</Label>
                </div>
              </RadioGroup>
            </div>

            <hr className="border-border" />

            {/* Brand Filter */}
            {availableBrands.length > 0 && (
              <div className="space-y-4">
                <h4 className="font-serif text-xl">Brands</h4>
                <div className="space-y-3 max-h-48 overflow-y-auto pr-2 custom-scrollbar">
                  {availableBrands.map(brand => (
                    <div key={brand} className="flex items-center space-x-2">
                      <Checkbox 
                        id={`brand-${brand}`} 
                        checked={filters.brands.includes(brand)}
                        onCheckedChange={() => handleBrandToggle(brand)}
                        className="rounded-none border-foreground/30 data-[state=checked]:bg-foreground data-[state=checked]:text-background"
                      />
                      <Label htmlFor={`brand-${brand}`} className="font-normal cursor-pointer text-sm">{brand}</Label>
                    </div>
                  ))}
                </div>
              </div>
            )}
            
            {isMobileFiltersOpen && (
              <Button className="w-full mt-8 rounded-none h-12" onClick={() => setIsMobileFiltersOpen(false)}>
                Show Results
              </Button>
            )}
          </div>
        </aside>

        {/* Product Grid Area */}
        <div className="flex-1 min-w-0">
          
          {/* Top Bar */}
          <div className="hidden md:flex items-center justify-between mb-8 pb-4 border-b border-border">
            <div>
              <h1 className="font-serif text-3xl mb-1">
                {filters.category !== 'all' 
                  ? categories?.find(c => c.slug === filters.category)?.name || 'Products' 
                  : 'All Products'}
              </h1>
              <p className="text-sm text-muted-foreground">
                Showing {totalCount} results
              </p>
            </div>
            
            <div className="flex items-center gap-3">
              <Label className="text-sm text-muted-foreground">Sort by:</Label>
              <div className="relative">
                <select 
                  className="appearance-none bg-transparent border border-border pl-3 pr-8 py-2 text-sm focus:outline-none focus:border-foreground rounded-none"
                  value={filters.sort}
                  onChange={(e) => setFilters(prev => ({ ...prev, sort: e.target.value }))}
                >
                  <option value="relevance">Relevance</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                  <option value="rating">Top Rated</option>
                  <option value="discount">Biggest Discounts</option>
                </select>
                <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          </div>

          {/* Mobile Top Bar additions */}
          <div className="md:hidden flex items-center justify-between mb-6">
            <p className="text-sm text-muted-foreground">{totalCount} results</p>
            <div className="relative">
                <select 
                  className="appearance-none bg-transparent border-none text-sm font-medium focus:outline-none pr-4"
                  value={filters.sort}
                  onChange={(e) => setFilters(prev => ({ ...prev, sort: e.target.value }))}
                >
                  <option value="relevance">Relevance</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                </select>
                <ChevronDown size={14} className="absolute right-0 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
          </div>

          {/* Grid */}
          {isLoading ? (
            <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-10 md:gap-x-6 md:gap-y-12">
              {[1, 2, 3, 4, 5, 6, 7, 8].map(i => (
                <div key={i} className="animate-pulse flex flex-col gap-3">
                  <div className="bg-secondary/50 aspect-[4/5] w-full"></div>
                  <div className="h-4 bg-secondary/50 w-2/3 mt-2"></div>
                  <div className="h-4 bg-secondary/50 w-1/3"></div>
                </div>
              ))}
            </div>
          ) : products && products.length > 0 ? (
            <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-10 md:gap-x-6 md:gap-y-12">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-32 text-center border border-dashed border-border bg-secondary/10">
              <PackageOpen size={48} className="text-muted-foreground mb-4 opacity-50" />
              <h3 className="font-serif text-2xl mb-2">No products found</h3>
              <p className="text-muted-foreground max-w-md mb-6">We couldn't find anything matching your current filters. Try adjusting them or clearing filters to see more.</p>
              <Button onClick={clearFilters} variant="outline" className="rounded-none">Clear All Filters</Button>
            </div>
          )}

        </div>
      </main>
    </div>
  );
}
