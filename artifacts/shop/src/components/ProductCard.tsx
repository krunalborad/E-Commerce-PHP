import { Link } from "wouter";
import { formatPrice } from "@/lib/utils";
import type { Product } from "@workspace/api-client-react";
import { motion } from "framer-motion";
import { Heart, Star, StarHalf } from "lucide-react";
import { useGetWishlist, useAddToWishlist, useRemoveFromWishlist } from "@/hooks/use-shop";
import { useAddCartItem, getGetCartQueryKey } from "@workspace/api-client-react";
import { useSession } from "@/context/SessionContext";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";

interface ProductCardProps {
  product: Product;
  priority?: boolean;
}

export function ProductCard({ product, priority = false }: ProductCardProps) {
  const sessionId = useSession();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: wishlist } = useGetWishlist();
  const addToWishlist = useAddToWishlist();
  const removeFromWishlist = useRemoveFromWishlist();
  const addCartItem = useAddCartItem();

  const isWishlisted = wishlist?.some((item: any) => item.product_id === product.id);

  const toggleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (isWishlisted) {
      removeFromWishlist.mutate(product.id, {
        onSuccess: () => toast({ title: "Removed from wishlist", description: `${product.name} has been removed.` })
      });
    } else {
      addToWishlist.mutate(product.id, {
        onSuccess: () => toast({ title: "Added to wishlist", description: `${product.name} has been added.` })
      });
    }
  };

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    addCartItem.mutate(
      { data: { session_id: sessionId, product_id: product.id, quantity: 1 } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetCartQueryKey({ session_id: sessionId }) });
          toast({
            title: "Added to Cart",
            description: `${product.name} added successfully.`,
          });
        }
      }
    );
  };

  const imageUrl = product.image_url || `https://images.unsplash.com/photo-1572635196237-14b3f281503f?auto=format&fit=crop&w=800&q=80`;
  const hoverImageUrl = product.images && product.images.length > 1 ? product.images[1] : imageUrl;
  
  // Fake rating calculation if not provided
  const rating = product.rating || 4.5;
  const fullStars = Math.floor(rating);
  const hasHalfStar = rating % 1 >= 0.5;
  const emptyStars = 5 - fullStars - (hasHalfStar ? 1 : 0);

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-50px" }}
      transition={{ duration: 0.5, ease: "easeOut" }}
      className="group flex flex-col gap-3 relative"
    >
      <Link href={`/products/${product.id}`} className="block relative aspect-[4/5] overflow-hidden bg-secondary/30">
        <motion.img 
          src={imageUrl} 
          alt={product.name}
          className="absolute inset-0 object-cover w-full h-full transition-opacity duration-500 group-hover:opacity-0"
          loading={priority ? "eager" : "lazy"}
        />
        <motion.img 
          src={hoverImageUrl} 
          alt={product.name + " alternate view"}
          className="absolute inset-0 object-cover w-full h-full opacity-0 transition-opacity duration-500 group-hover:opacity-100 group-hover:scale-105"
          loading="lazy"
        />
        
        {/* Wishlist Button */}
        <button 
          onClick={toggleWishlist}
          className="absolute top-3 right-3 p-2 rounded-full bg-background/80 backdrop-blur-sm text-foreground hover:bg-background transition-colors z-10"
        >
          <Heart size={18} className={isWishlisted ? "fill-primary text-primary" : ""} />
        </button>

        {/* Badges */}
        <div className="absolute top-3 left-3 flex flex-col gap-1 z-10">
          {product.discount_percent && product.discount_percent > 0 ? (
             <span className="bg-green-600 text-white px-2 py-1 text-[10px] font-bold uppercase tracking-wider">
               {product.discount_percent}% OFF
             </span>
          ) : null}
          {product.stock <= 0 ? (
            <span className="bg-destructive text-destructive-foreground px-2 py-1 text-[10px] font-bold uppercase tracking-wider">
              Sold Out
            </span>
          ) : product.stock < 5 ? (
            <span className="bg-amber-500 text-white px-2 py-1 text-[10px] font-bold uppercase tracking-wider">
              Only {product.stock} Left!
            </span>
          ) : null}
        </div>

        {/* Hover Add to Cart */}
        <div className="absolute bottom-0 left-0 right-0 p-4 translate-y-full opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300 z-10 bg-gradient-to-t from-black/50 to-transparent">
          <Button 
            onClick={handleAddToCart} 
            className="w-full bg-background text-foreground hover:bg-primary hover:text-primary-foreground font-medium rounded-none h-10"
            disabled={product.stock <= 0}
          >
            {product.stock <= 0 ? "Out of Stock" : "Add to Cart"}
          </Button>
        </div>
      </Link>
      
      <div className="flex flex-col gap-1">
        {/* Brand & Stars */}
        <div className="flex justify-between items-center">
          <span className="text-[10px] text-muted-foreground tracking-widest uppercase font-medium">
            {product.brand || product.category?.name || "Luxe"}
          </span>
          <div className="flex items-center gap-0.5">
            {[...Array(fullStars)].map((_, i) => <Star key={`full-${i}`} size={12} className="fill-amber-500 text-amber-500" />)}
            {hasHalfStar && <StarHalf size={12} className="fill-amber-500 text-amber-500" />}
            {[...Array(emptyStars)].map((_, i) => <Star key={`empty-${i}`} size={12} className="text-muted-foreground/30" />)}
            <span className="text-[10px] text-muted-foreground ml-1">({product.review_count || 0})</span>
          </div>
        </div>

        <Link href={`/products/${product.id}`} className="font-serif text-lg leading-tight hover:text-primary/70 transition-colors line-clamp-1">
          {product.name}
        </Link>
        
        <div className="flex items-center gap-2 mt-1">
          <span className="font-semibold">{formatPrice(product.price)}</span>
          {product.original_price && product.original_price > product.price && (
            <span className="text-sm text-muted-foreground line-through">
              {formatPrice(product.original_price)}
            </span>
          )}
        </div>
      </div>
    </motion.div>
  );
}
