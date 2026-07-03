import { useState, useEffect } from "react";
import { Link } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, ChevronRight, Truck, RefreshCw, Shield, Clock, ArrowRight } from "lucide-react";
import { useGetFeaturedProducts, useListCategories } from "@workspace/api-client-react";
import { useGetDeals } from "@/hooks/use-shop";
import { ProductCard } from "@/components/ProductCard";
import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/utils";

const HERO_SLIDES = [
  {
    id: 1,
    title: "New Season Arrivals",
    subtitle: "Elevate your wardrobe with our meticulously curated collection.",
    image: "https://images.unsplash.com/photo-1607345366928-199ea26cfe3e?auto=format&fit=crop&q=80&w=2000",
    cta: "Shop Clothing",
    link: "/products?category=clothing"
  },
  {
    id: 2,
    title: "Tech That Moves You",
    subtitle: "Experience the perfect blend of performance and aesthetics.",
    image: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&q=80&w=2000",
    cta: "Explore Audio",
    link: "/products?category=electronics"
  },
  {
    id: 3,
    title: "Finish Your Look",
    subtitle: "Details that define your style.",
    image: "https://images.unsplash.com/photo-1611591437281-460bfbe1220a?auto=format&fit=crop&q=80&w=2000",
    cta: "Shop Accessories",
    link: "/products?category=accessories"
  }
];

const VALUE_PROPS = [
  { icon: Truck, title: "Free Shipping", desc: "On orders over $75" },
  { icon: RefreshCw, title: "Easy Returns", desc: "30-day return policy" },
  { icon: Shield, title: "Secure Payment", desc: "100% secure checkout" },
  { icon: Clock, title: "24/7 Support", desc: "Dedicated assistance" }
];

const TRENDING_BRANDS = ["Ralph & Co", "SoundElite", "ChronoX", "PureStep", "WoolCraft", "OpticLux"];

function CountdownTimer({ endsAt }: { endsAt: string }) {
  const [timeLeft, setTimeLeft] = useState({ hours: 0, minutes: 0, seconds: 0 });

  useEffect(() => {
    const calculateTimeLeft = () => {
      const difference = +new Date(endsAt) - +new Date();
      if (difference > 0) {
        setTimeLeft({
          hours: Math.floor((difference / (1000 * 60 * 60)) % 24),
          minutes: Math.floor((difference / 1000 / 60) % 60),
          seconds: Math.floor((difference / 1000) % 60),
        });
      }
    };

    calculateTimeLeft();
    const timer = setInterval(calculateTimeLeft, 1000);
    return () => clearInterval(timer);
  }, [endsAt]);

  return (
    <div className="flex items-center gap-1 text-xs font-mono font-medium bg-red-100 text-red-700 px-2 py-1 rounded">
      <Clock size={12} />
      <span>{String(timeLeft.hours).padStart(2, '0')}:</span>
      <span>{String(timeLeft.minutes).padStart(2, '0')}:</span>
      <span>{String(timeLeft.seconds).padStart(2, '0')}</span>
    </div>
  );
}

export default function Home() {
  const [currentSlide, setCurrentSlide] = useState(0);

  const { data: featuredProducts, isLoading: featuredLoading } = useGetFeaturedProducts();
  const { data: categories } = useListCategories();
  const { data: deals } = useGetDeals();

  // Auto-rotate hero slides
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const nextSlide = () => setCurrentSlide((prev) => (prev + 1) % HERO_SLIDES.length);
  const prevSlide = () => setCurrentSlide((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);

  const CATEGORY_IMAGES: Record<string, string> = {
    clothing:    "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?auto=format&fit=crop&q=80&w=800",
    electronics: "https://images.unsplash.com/photo-1498049794561-7780e7231661?auto=format&fit=crop&q=80&w=800",
    accessories: "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&q=80&w=800",
    shoes:       "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&q=80&w=800",
    watches:     "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&q=80&w=800",
  };
  const CATEGORY_FALLBACK = "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&q=80&w=800";

  return (
    <div className="flex flex-col min-h-screen">
      {/* Hero Carousel */}
      <section className="relative h-[80vh] min-h-[600px] w-full overflow-hidden bg-foreground">
        <AnimatePresence initial={false} mode="wait">
          <motion.div
            key={currentSlide}
            initial={{ opacity: 0, scale: 1.05 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className="absolute inset-0"
          >
            <div className="absolute inset-0 bg-black/40 z-10" />
            <img 
              src={HERO_SLIDES[currentSlide].image} 
              alt={HERO_SLIDES[currentSlide].title}
              className="w-full h-full object-cover object-center"
            />
            <div className="absolute inset-0 z-20 flex items-center justify-center text-center px-4">
              <div className="max-w-3xl flex flex-col items-center gap-6">
                <motion.h1 
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.3, duration: 0.8 }}
                  className="font-serif text-5xl md:text-7xl lg:text-8xl text-white tracking-tight leading-tight"
                >
                  {HERO_SLIDES[currentSlide].title}
                </motion.h1>
                <motion.p 
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.5, duration: 0.8 }}
                  className="text-lg md:text-xl text-white/90 max-w-xl font-light"
                >
                  {HERO_SLIDES[currentSlide].subtitle}
                </motion.p>
                <motion.div
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.7, duration: 0.8 }}
                >
                  <Button asChild size="lg" className="bg-white text-black hover:bg-white/90 rounded-none px-8 h-14 text-base mt-4">
                    <Link href={HERO_SLIDES[currentSlide].link}>
                      {HERO_SLIDES[currentSlide].cta}
                    </Link>
                  </Button>
                </motion.div>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Carousel Controls */}
        <div className="absolute z-30 bottom-8 left-0 right-0 flex justify-center gap-3">
          {HERO_SLIDES.map((_, i) => (
            <button
              key={i}
              onClick={() => setCurrentSlide(i)}
              className={`w-12 h-1 transition-all ${i === currentSlide ? 'bg-white' : 'bg-white/30'}`}
              aria-label={`Go to slide ${i + 1}`}
            />
          ))}
        </div>
        <button onClick={prevSlide} className="absolute z-30 left-4 top-1/2 -translate-y-1/2 p-3 text-white/50 hover:text-white transition-colors">
          <ChevronLeft size={40} strokeWidth={1} />
        </button>
        <button onClick={nextSlide} className="absolute z-30 right-4 top-1/2 -translate-y-1/2 p-3 text-white/50 hover:text-white transition-colors">
          <ChevronRight size={40} strokeWidth={1} />
        </button>
      </section>

      {/* Value Propositions */}
      <section className="border-b border-border bg-secondary/30">
        <div className="container mx-auto px-4 py-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 md:gap-4">
            {VALUE_PROPS.map((prop, i) => (
              <div key={i} className="flex flex-col items-center text-center gap-3 p-4">
                <div className="w-12 h-12 rounded-full bg-background flex items-center justify-center border border-border">
                  <prop.icon size={20} className="text-primary" />
                </div>
                <div>
                  <h3 className="font-serif text-lg">{prop.title}</h3>
                  <p className="text-sm text-muted-foreground mt-1">{prop.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Shop by Category */}
      {categories && categories.length > 0 && (
        <section className="py-20 container mx-auto px-4">
          <div className="flex items-end justify-between mb-10">
            <h2 className="font-serif text-4xl">Shop by Category</h2>
            <Link href="/products" className="text-sm font-medium hover:text-primary/70 flex items-center gap-1 group">
              View All <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>
          <div className="flex overflow-x-auto pb-8 -mx-4 px-4 gap-6 snap-x snap-mandatory hide-scrollbar">
            {categories.slice(0, 5).map((category: any) => (
              <Link
                key={category.id}
                href={`/products?category=${category.slug}`}
                className="group relative flex-none w-[280px] h-[360px] overflow-hidden bg-secondary snap-start cursor-pointer"
              >
                <img
                  src={CATEGORY_IMAGES[category.slug?.toLowerCase()] ?? CATEGORY_FALLBACK}
                  alt={category.name}
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                <div className="absolute bottom-6 left-6 right-6 text-white">
                  <h3 className="font-serif text-2xl mb-1">{category.name}</h3>
                  <p className="text-sm text-white/80 uppercase tracking-widest">{category.product_count || 0} Products</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Flash Deals */}
      {deals && deals.length > 0 && (
        <section className="py-20 bg-secondary/20">
          <div className="container mx-auto px-4">
            <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-4">
              <div>
                <h2 className="font-serif text-4xl text-red-600 flex items-center gap-3">
                  Flash Deals
                  <span className="relative flex h-3 w-3">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
                  </span>
                </h2>
                <p className="text-muted-foreground mt-2">Limited time offers. Grab them before they're gone.</p>
              </div>
              <Link href="/deals" className="text-sm font-medium hover:text-primary/70 flex items-center gap-1 group">
                View All Deals <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
              </Link>
            </div>
            
            <div className="flex overflow-x-auto pb-8 -mx-4 px-4 gap-6 snap-x snap-mandatory hide-scrollbar">
              {deals.map((deal: any) => (
                <div key={deal.id} className="flex-none w-[300px] snap-start">
                  <div className="bg-background border border-border p-4 relative group">
                    <div className="absolute top-4 left-4 z-10">
                      <span className="bg-red-600 text-white px-2 py-1 text-xs font-bold uppercase tracking-wider">
                        {deal.deal?.badge || `${deal.discount_percent}% OFF`}
                      </span>
                    </div>
                    <Link href={`/products/${deal.id}`} className="block relative aspect-square overflow-hidden mb-4 bg-secondary/30">
                      <img 
                        src={deal.image_url} 
                        alt={deal.name}
                        className="object-cover w-full h-full transition-transform duration-500 group-hover:scale-105"
                      />
                    </Link>
                    <div className="flex flex-col gap-2">
                      <div className="flex justify-between items-start">
                        <span className="text-[10px] text-muted-foreground uppercase tracking-widest">{deal.brand}</span>
                        {deal.deal?.ends_at && <CountdownTimer endsAt={deal.deal.ends_at} />}
                      </div>
                      <Link href={`/products/${deal.id}`} className="font-serif text-lg leading-tight hover:text-primary line-clamp-1">
                        {deal.name}
                      </Link>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="font-semibold text-red-600">{formatPrice(deal.price)}</span>
                        <span className="text-sm text-muted-foreground line-through">{formatPrice(deal.original_price)}</span>
                      </div>
                      <Button className="w-full mt-2 rounded-none" asChild>
                        <Link href={`/products/${deal.id}`}>View Deal</Link>
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Featured Products */}
      <section className="py-24 container mx-auto px-4">
        <div className="text-center mb-16 max-w-2xl mx-auto">
          <h2 className="font-serif text-4xl mb-4">Curated For You</h2>
          <p className="text-muted-foreground">Discover our most sought-after pieces, handpicked for their exceptional quality and design.</p>
        </div>
        
        {featuredLoading ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-12">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="animate-pulse flex flex-col gap-3">
                <div className="bg-secondary/50 aspect-[4/5] w-full"></div>
                <div className="h-4 bg-secondary/50 w-2/3 mt-2"></div>
                <div className="h-4 bg-secondary/50 w-1/3"></div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-12">
            {featuredProducts?.slice(0, 8).map((product, i) => (
              <ProductCard key={product.id} product={product} priority={i < 4} />
            ))}
          </div>
        )}
        
        <div className="mt-16 text-center">
          <Button asChild variant="outline" size="lg" className="rounded-none px-8 font-medium">
            <Link href="/products">Shop All Products</Link>
          </Button>
        </div>
      </section>

      {/* Trending Brands Marquee */}
      <section className="py-16 border-y border-border bg-foreground text-background overflow-hidden flex flex-col justify-center h-48">
        <div className="relative flex overflow-x-hidden group">
          <div className="animate-marquee whitespace-nowrap flex items-center gap-16 px-8">
            {[...TRENDING_BRANDS, ...TRENDING_BRANDS, ...TRENDING_BRANDS].map((brand, i) => (
              <span key={i} className="font-serif text-4xl md:text-5xl opacity-50 hover:opacity-100 transition-opacity cursor-pointer">
                {brand}
              </span>
            ))}
          </div>
          <div className="absolute top-0 animate-marquee2 whitespace-nowrap flex items-center gap-16 px-8">
            {[...TRENDING_BRANDS, ...TRENDING_BRANDS, ...TRENDING_BRANDS].map((brand, i) => (
              <span key={`dup-${i}`} className="font-serif text-4xl md:text-5xl opacity-50 hover:opacity-100 transition-opacity cursor-pointer">
                {brand}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Newsletter */}
      <section className="py-24 bg-background">
        <div className="container mx-auto px-4 max-w-4xl text-center">
          <h2 className="font-serif text-4xl md:text-5xl mb-6">Join the Insider List</h2>
          <p className="text-muted-foreground mb-10 text-lg">Subscribe to receive early access to new collections, exclusive events, and styling advice.</p>
          <form className="flex flex-col md:flex-row gap-4 max-w-md mx-auto" onSubmit={(e) => e.preventDefault()}>
            <input 
              type="email" 
              placeholder="Email address" 
              className="flex-1 h-12 bg-transparent border-b border-foreground focus:outline-none px-2 font-medium"
              required
            />
            <Button type="submit" className="h-12 rounded-none px-8">Subscribe</Button>
          </form>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-secondary/30 pt-16 pb-8 border-t border-border">
        <div className="container mx-auto px-4 grid grid-cols-1 md:grid-cols-4 gap-12 mb-16">
          <div className="flex flex-col gap-6">
            <span className="font-serif text-2xl tracking-wide font-bold">LUXE MARKET</span>
            <p className="text-muted-foreground text-sm leading-relaxed">
              Elevating everyday living with thoughtfully designed, meticulously crafted products for the modern aesthetic.
            </p>
          </div>
          <div>
            <h4 className="font-serif text-lg mb-6">Shop</h4>
            <ul className="flex flex-col gap-3 text-sm text-muted-foreground">
              <li><Link href="/products" className="hover:text-primary">All Products</Link></li>
              <li><Link href="/products?category=clothing" className="hover:text-primary">Clothing</Link></li>
              <li><Link href="/products?category=electronics" className="hover:text-primary">Electronics</Link></li>
              <li><Link href="/products?category=accessories" className="hover:text-primary">Accessories</Link></li>
              <li><Link href="/deals" className="hover:text-primary text-red-600">Flash Deals</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="font-serif text-lg mb-6">Support</h4>
            <ul className="flex flex-col gap-3 text-sm text-muted-foreground">
              <li><a href="#" className="hover:text-primary">Contact Us</a></li>
              <li><a href="#" className="hover:text-primary">FAQ</a></li>
              <li><a href="#" className="hover:text-primary">Shipping & Returns</a></li>
              <li><Link href="/orders" className="hover:text-primary">Track Order</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="font-serif text-lg mb-6">Legal</h4>
            <ul className="flex flex-col gap-3 text-sm text-muted-foreground">
              <li><a href="#" className="hover:text-primary">Terms of Service</a></li>
              <li><a href="#" className="hover:text-primary">Privacy Policy</a></li>
              <li><a href="#" className="hover:text-primary">Cookie Policy</a></li>
            </ul>
          </div>
        </div>
        <div className="container mx-auto px-4 pt-8 border-t border-border/50 text-center text-sm text-muted-foreground">
          &copy; {new Date().getFullYear()} Luxe Market. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
