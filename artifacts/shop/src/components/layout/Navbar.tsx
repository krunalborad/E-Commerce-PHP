import { Link, useLocation } from "wouter";
import { ShoppingBag, Search, Menu, X, User, Heart } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { useGetCart } from "@workspace/api-client-react";
import { getGetCartQueryKey } from "@workspace/api-client-react";
import { useSession } from "@/context/SessionContext";
import { useGetWishlist, useSearchSuggestions } from "@/hooks/use-shop";
import { cn, formatPrice } from "@/lib/utils";

export function Navbar() {
  const [location] = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const sessionId = useSession();
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  const { data: cart } = useGetCart(
    { session_id: sessionId },
    { query: { enabled: !!sessionId, queryKey: getGetCartQueryKey({ session_id: sessionId }) } }
  );
  
  const { data: wishlist } = useGetWishlist();

  const { data: searchResults, isLoading: isSearchLoading } = useSearchSuggestions(searchQuery);

  const itemCount = cart?.item_count || 0;
  const wishlistCount = wishlist?.length || 0;

  const navLinks = [
    { name: "Shop All", href: "/products" },
    { name: "Deals", href: "/deals" },
    { name: "Categories", href: "/products?category=all" },
  ];

  // Click outside to close search
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setIsSearchOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="flex flex-col w-full z-50 sticky top-0">
      {/* Top Strip */}
      <div className="bg-foreground text-background py-1.5 px-4 text-center text-xs font-medium tracking-wide">
        Free shipping on orders over $75 • Use code WELCOME10 for 10% off • 30-day returns
      </div>

      {/* Main Header */}
      <header className="w-full border-b border-border/40 bg-background/95 backdrop-blur-md">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between gap-4 md:gap-8">
          {/* Left: Logo & Mobile Toggle */}
          <div className="flex items-center gap-4 shrink-0">
            <button
              className="md:hidden p-2 -ml-2 text-foreground"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
            
            <Link href="/" className="font-serif text-2xl tracking-wider font-bold">
              LUXE MARKET
            </Link>

            <nav className="hidden md:flex items-center gap-6 ml-6">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "text-sm font-medium transition-colors hover:text-primary",
                    location === link.href ? "text-primary" : "text-muted-foreground"
                  )}
                >
                  {link.name}
                </Link>
              ))}
            </nav>
          </div>

          {/* Center: Search Bar */}
          <div className="hidden md:block flex-1 max-w-xl relative" ref={searchRef}>
            <div className="relative">
              <input
                type="text"
                placeholder="Search products, brands, categories..."
                className="w-full bg-secondary/50 border border-transparent focus:border-border h-10 px-4 pl-10 text-sm outline-none transition-all"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setIsSearchOpen(true);
                }}
                onFocus={() => setIsSearchOpen(true)}
              />
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" />
            </div>

            {/* Search Suggestions Dropdown */}
            {isSearchOpen && searchQuery.length > 1 && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-background border border-border shadow-lg max-h-96 overflow-y-auto">
                {isSearchLoading ? (
                  <div className="p-4 text-center text-sm text-muted-foreground">Searching...</div>
                ) : searchResults?.length > 0 ? (
                  <div className="py-2">
                    {searchResults.map((item: any) => (
                      <Link 
                        key={item.id} 
                        href={`/products/${item.id}`}
                        onClick={() => {
                          setIsSearchOpen(false);
                          setSearchQuery("");
                        }}
                        className="flex items-center gap-3 p-3 hover:bg-secondary/50 transition-colors"
                      >
                        <img src={item.image_url} alt={item.name} className="w-10 h-10 object-cover" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{item.name}</p>
                          <p className="text-xs text-muted-foreground">{item.brand}</p>
                        </div>
                        <span className="text-sm font-semibold">{formatPrice(item.price)}</span>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 text-center text-sm text-muted-foreground">No results found for "{searchQuery}"</div>
                )}
              </div>
            )}
          </div>

          {/* Right: Icons */}
          <div className="flex items-center gap-2 sm:gap-4 shrink-0">
            <Link href="/admin" className="p-2 text-foreground hover:text-muted-foreground transition-colors hidden sm:block">
              <User size={20} />
            </Link>
            <Link href="/wishlist" className="p-2 text-foreground hover:text-muted-foreground transition-colors relative flex items-center">
              <Heart size={20} />
              {wishlistCount > 0 && (
                <span className="absolute top-0 right-0 -mt-1 -mr-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] font-medium text-primary-foreground">
                  {wishlistCount}
                </span>
              )}
            </Link>
            <Link href="/cart" className="p-2 text-foreground hover:text-muted-foreground transition-colors relative flex items-center">
              <ShoppingBag size={20} />
              {itemCount > 0 && (
                <span className="absolute top-0 right-0 -mt-1 -mr-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] font-medium text-primary-foreground">
                  {itemCount}
                </span>
              )}
            </Link>
          </div>
        </div>

        {/* Mobile Search - Show below header on mobile if needed, or simple icon */}
        <div className="md:hidden px-4 pb-3">
           <div className="relative">
              <input
                type="text"
                placeholder="Search products..."
                className="w-full bg-secondary/50 border border-transparent h-10 px-4 pl-10 text-sm outline-none"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" />
            </div>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-border bg-background absolute w-full z-40 shadow-xl h-[calc(100vh-100px)] overflow-y-auto">
            <nav className="flex flex-col p-4 gap-4">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-xl font-serif py-2 border-b border-border/50"
                >
                  {link.name}
                </Link>
              ))}
              <Link
                href="/orders"
                onClick={() => setMobileMenuOpen(false)}
                className="text-xl font-serif py-2 border-b border-border/50"
              >
                My Orders
              </Link>
              <Link
                href="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="text-xl font-serif py-2"
              >
                Admin Dashboard
              </Link>
            </nav>
          </div>
        )}
      </header>
    </div>
  );
}
