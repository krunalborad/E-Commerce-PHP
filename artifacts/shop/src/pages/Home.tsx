import { PageLayout } from "@/components/layout/PageLayout";
import { Button } from "@/components/ui/button";
import { ProductCard } from "@/components/ProductCard";
import { useGetFeaturedProducts, useListCategories } from "@workspace/api-client-react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";

export default function Home() {
  const { data: featuredProducts, isLoading: productsLoading } = useGetFeaturedProducts();
  const { data: categories, isLoading: categoriesLoading } = useListCategories();

  return (
    <PageLayout>
      {/* Hero Section */}
      <section className="relative h-[85vh] w-full bg-secondary overflow-hidden flex items-center">
        <div className="absolute inset-0 z-0">
          <div className="absolute inset-0 bg-black/20 z-10" />
          <img 
            src="https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=2000&q=80" 
            alt="Hero Background" 
            className="w-full h-full object-cover object-center"
          />
        </div>
        
        <div className="container mx-auto px-4 z-20">
          <motion.div 
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2 }}
            className="max-w-2xl text-white"
          >
            <h1 className="font-serif text-6xl md:text-8xl mb-6 leading-none tracking-tight">
              Curated objects<br />for modern living
            </h1>
            <p className="text-lg md:text-xl mb-10 max-w-md font-light text-white/90">
              Discover our latest collection of premium clothing, accessories, and essentials.
            </p>
            <Button size="lg" asChild className="bg-white text-black hover:bg-white/90 rounded-none px-8">
              <Link href="/products">Shop the Collection</Link>
            </Button>
          </motion.div>
        </div>
      </section>

      {/* Featured Products */}
      <section className="py-24 container mx-auto px-4">
        <div className="flex justify-between items-end mb-12">
          <div>
            <h2 className="font-serif text-4xl mb-3">Trending Now</h2>
            <p className="text-muted-foreground">The pieces everyone is talking about.</p>
          </div>
          <Link href="/products" className="hidden md:flex items-center gap-2 text-sm font-medium hover:text-muted-foreground transition-colors uppercase tracking-widest">
            View All <ArrowRight size={16} />
          </Link>
        </div>

        {productsLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="animate-pulse flex flex-col gap-4">
                <div className="bg-secondary/50 aspect-[3/4] w-full" />
                <div className="h-4 bg-secondary/50 w-2/3" />
                <div className="h-4 bg-secondary/50 w-1/3" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-12">
            {featuredProducts?.slice(0, 4).map((product, i) => (
              <ProductCard key={product.id} product={product} priority={i < 2} />
            ))}
          </div>
        )}
        
        <div className="mt-12 text-center md:hidden">
          <Button variant="outline" className="w-full" asChild>
            <Link href="/products">View All Products</Link>
          </Button>
        </div>
      </section>

      {/* Categories */}
      <section className="py-24 bg-secondary/30">
        <div className="container mx-auto px-4">
          <h2 className="font-serif text-4xl mb-12 text-center">Shop by Category</h2>
          
          {categoriesLoading ? (
             <div className="flex justify-center"><div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" /></div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {categories?.slice(0, 3).map((category, i) => (
                <Link key={category.id} href={`/products?category=${category.slug}`}>
                  <motion.div 
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: i * 0.1 }}
                    className="group relative aspect-square overflow-hidden bg-secondary/50 cursor-pointer"
                  >
                    <img 
                      src={category.image_url || `https://images.unsplash.com/photo-[ID]?auto=format&fit=crop&w=600&q=80`}
                      alt={category.name}
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                      onError={(e) => {
                        // Fallback generic images per category index if image_url fails or is missing
                        const fallbacks = [
                          "https://images.unsplash.com/photo-1434389678232-04022422c08c?auto=format&fit=crop&w=600&q=80",
                          "https://images.unsplash.com/photo-1523206489230-c012c64b2b48?auto=format&fit=crop&w=600&q=80",
                          "https://images.unsplash.com/photo-1524805444758-089113d48a6d?auto=format&fit=crop&w=600&q=80"
                        ];
                        e.currentTarget.src = fallbacks[i % fallbacks.length];
                      }}
                    />
                    <div className="absolute inset-0 bg-black/20 group-hover:bg-black/40 transition-colors duration-500" />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <h3 className="text-white font-serif text-3xl tracking-wide">{category.name}</h3>
                    </div>
                  </motion.div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Newsletter */}
      <section className="py-32 container mx-auto px-4 text-center max-w-2xl">
        <h2 className="font-serif text-4xl mb-4">Join the Club</h2>
        <p className="text-muted-foreground mb-8">
          Subscribe to receive updates, access to exclusive deals, and more.
        </p>
        <form className="flex flex-col sm:flex-row gap-4 max-w-md mx-auto" onSubmit={(e) => e.preventDefault()}>
          <input 
            type="email" 
            placeholder="Enter your email address" 
            className="flex h-12 w-full border border-input bg-transparent px-4 py-2 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring flex-1 rounded-none"
            required
          />
          <Button type="submit" size="lg" className="rounded-none sm:w-auto w-full">Subscribe</Button>
        </form>
      </section>
    </PageLayout>
  );
}
