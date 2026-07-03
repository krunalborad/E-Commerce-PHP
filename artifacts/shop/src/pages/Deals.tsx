import { useState, useEffect } from "react";
import { Link } from "wouter";
import { Navbar } from "@/components/layout/Navbar";
import { useGetDeals } from "@/hooks/use-shop";
import { useAddCartItem, getGetCartQueryKey } from "@workspace/api-client-react";
import { useSession } from "@/context/SessionContext";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Zap, Clock, ShoppingCart, Tag } from "lucide-react";

function Countdown({ endsAt }: { endsAt: string }) {
  const calcRemaining = () => {
    const diff = Math.max(0, new Date(endsAt).getTime() - Date.now());
    const h = Math.floor(diff / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    return { h, m, s, expired: diff === 0 };
  };

  const [time, setTime] = useState(calcRemaining);

  useEffect(() => {
    const id = setInterval(() => setTime(calcRemaining()), 1000);
    return () => clearInterval(id);
  }, [endsAt]);

  if (time.expired) return <span className="text-xs text-red-500 font-medium">Expired</span>;

  const pad = (n: number) => String(n).padStart(2, "0");

  return (
    <div className="flex items-center gap-1 text-xs font-mono">
      <Clock size={12} className="text-amber-500" />
      <span className="text-amber-600 font-bold">
        {pad(time.h)}:{pad(time.m)}:{pad(time.s)}
      </span>
      <span className="text-muted-foreground">left</span>
    </div>
  );
}

const BADGE_COLORS: Record<string, string> = {
  FLASH: "bg-red-500 text-white",
  HOT:   "bg-orange-500 text-white",
  DEAL:  "bg-blue-600 text-white",
  NEW:   "bg-green-600 text-white",
  PICK:  "bg-purple-600 text-white",
  SALE:  "bg-amber-500 text-white",
};

export default function Deals() {
  const { data: deals, isLoading } = useGetDeals();
  const sessionId = useSession();
  const addToCart = useAddCartItem();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const handleAddToCart = async (productId: number, name: string) => {
    try {
      await addToCart.mutateAsync({ data: { session_id: sessionId, product_id: productId, quantity: 1 } });
      queryClient.invalidateQueries({ queryKey: getGetCartQueryKey({ session_id: sessionId }) });
      toast({ title: "Added to cart", description: name });
    } catch {
      toast({ title: "Error", description: "Could not add to cart", variant: "destructive" });
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />

      {/* Hero banner */}
      <div className="bg-foreground text-background py-12 px-4 text-center">
        <div className="flex items-center justify-center gap-3 mb-3">
          <Zap size={28} className="text-amber-400 fill-amber-400" />
          <h1 className="font-serif text-4xl md:text-5xl">Today's Deals</h1>
          <Zap size={28} className="text-amber-400 fill-amber-400" />
        </div>
        <p className="text-background/70 text-lg max-w-xl mx-auto">
          Limited-time offers on our most popular products. Grab them before time runs out.
        </p>
      </div>

      <main className="flex-1 container mx-auto px-4 py-10">
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1,2,3,4,5,6].map(i => (
              <div key={i} className="animate-pulse bg-secondary/30 rounded-none h-96" />
            ))}
          </div>
        ) : !deals?.length ? (
          <div className="text-center py-24">
            <Tag size={48} className="mx-auto text-muted-foreground mb-4 opacity-40" />
            <h2 className="font-serif text-2xl mb-2">No active deals right now</h2>
            <p className="text-muted-foreground mb-6">Check back soon — new deals drop daily.</p>
            <Button asChild variant="outline" className="rounded-none">
              <Link href="/products">Browse All Products</Link>
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {deals.map((product: any) => {
              const deal = product.deal;
              const badgeClass = BADGE_COLORS[deal?.badge] ?? "bg-foreground text-background";
              const savings = product.original_price
                ? (product.original_price - product.price).toFixed(2)
                : null;

              return (
                <div
                  key={product.id}
                  className="group border border-border bg-background flex flex-col hover:shadow-lg transition-shadow duration-300"
                >
                  {/* Image */}
                  <Link href={`/products/${product.id}`} className="block relative aspect-[4/3] overflow-hidden bg-secondary/20">
                    <img
                      src={product.image_url}
                      alt={product.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    {/* Badges */}
                    <div className="absolute top-3 left-3 flex flex-col gap-1.5">
                      {deal?.badge && (
                        <span className={`text-xs font-bold px-2 py-0.5 rounded-sm ${badgeClass}`}>
                          {deal.badge}
                        </span>
                      )}
                      {product.discount_percent > 0 && (
                        <span className="bg-green-600 text-white text-xs font-bold px-2 py-0.5 rounded-sm">
                          {Math.round(product.discount_percent)}% OFF
                        </span>
                      )}
                    </div>
                    {/* Countdown overlay at bottom */}
                    <div className="absolute bottom-0 left-0 right-0 bg-black/60 px-3 py-2 flex items-center justify-between">
                      <span className="text-white text-xs font-medium">{deal?.label}</span>
                      {deal?.ends_at && <Countdown endsAt={deal.ends_at} />}
                    </div>
                  </Link>

                  {/* Info */}
                  <div className="p-4 flex flex-col flex-1 gap-2">
                    {product.brand && (
                      <p className="text-xs uppercase tracking-widest text-muted-foreground font-medium">
                        {product.brand}
                      </p>
                    )}
                    <Link href={`/products/${product.id}`}>
                      <h3 className="font-serif text-lg leading-snug hover:underline line-clamp-2">
                        {product.name}
                      </h3>
                    </Link>

                    {/* Rating */}
                    {product.rating > 0 && (
                      <div className="flex items-center gap-1.5">
                        <div className="flex">
                          {[1,2,3,4,5].map(s => (
                            <svg key={s} className={`w-3.5 h-3.5 ${s <= Math.round(product.rating) ? "text-amber-400 fill-amber-400" : "text-muted-foreground/30 fill-muted-foreground/30"}`} viewBox="0 0 20 20">
                              <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                            </svg>
                          ))}
                        </div>
                        <span className="text-xs text-muted-foreground">({product.review_count})</span>
                      </div>
                    )}

                    {/* Price */}
                    <div className="flex items-baseline gap-2 mt-auto pt-2">
                      <span className="font-serif text-2xl font-bold">${product.price.toFixed(2)}</span>
                      {product.original_price && (
                        <span className="text-sm text-muted-foreground line-through">
                          ${product.original_price.toFixed(2)}
                        </span>
                      )}
                      {savings && (
                        <span className="text-xs text-green-600 font-semibold">Save ${savings}</span>
                      )}
                    </div>

                    <Button
                      className="w-full rounded-none mt-2 gap-2"
                      onClick={() => handleAddToCart(product.id, product.name)}
                      disabled={addToCart.isPending}
                    >
                      <ShoppingCart size={16} />
                      Add to Cart
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Footer strip */}
      <div className="border-t border-border bg-secondary/20 py-6 text-center text-sm text-muted-foreground">
        Deals refresh daily. <Link href="/products" className="underline hover:text-foreground">Browse all products →</Link>
      </div>
    </div>
  );
}
