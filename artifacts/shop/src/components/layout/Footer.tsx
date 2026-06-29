import { Link } from "wouter";

export function Footer() {
  return (
    <footer className="border-t border-border bg-background py-16 mt-20">
      <div className="container mx-auto px-4 grid grid-cols-1 md:grid-cols-4 gap-12">
        <div className="col-span-1 md:col-span-2">
          <Link href="/" className="font-serif text-2xl tracking-wide mb-4 inline-block">
            LUXE MARKET
          </Link>
          <p className="text-muted-foreground max-w-sm">
            A curated lifestyle marketplace. Elevating everyday objects into objects of desire.
          </p>
        </div>
        
        <div>
          <h4 className="font-medium mb-4">Shop</h4>
          <ul className="space-y-3 text-sm text-muted-foreground">
            <li><Link href="/products" className="hover:text-foreground transition-colors">All Products</Link></li>
            <li><Link href="/products?featured=true" className="hover:text-foreground transition-colors">Featured</Link></li>
            <li><Link href="/products?sort=newest" className="hover:text-foreground transition-colors">New Arrivals</Link></li>
          </ul>
        </div>
        
        <div>
          <h4 className="font-medium mb-4">Support</h4>
          <ul className="space-y-3 text-sm text-muted-foreground">
            <li><Link href="/orders" className="hover:text-foreground transition-colors">Order History</Link></li>
            <li><Link href="/admin" className="hover:text-foreground transition-colors">Admin Panel</Link></li>
            <li><a href="#" className="hover:text-foreground transition-colors">Contact Us</a></li>
          </ul>
        </div>
      </div>
      <div className="container mx-auto px-4 mt-16 pt-8 border-t border-border flex flex-col md:flex-row justify-between items-center text-xs text-muted-foreground">
        <p>&copy; {new Date().getFullYear()} Luxe Market. All rights reserved.</p>
        <div className="flex gap-4 mt-4 md:mt-0">
          <a href="#" className="hover:text-foreground">Privacy Policy</a>
          <a href="#" className="hover:text-foreground">Terms of Service</a>
        </div>
      </div>
    </footer>
  );
}
