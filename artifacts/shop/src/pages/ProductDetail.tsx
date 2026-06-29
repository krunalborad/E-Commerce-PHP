import { PageLayout } from "@/components/layout/PageLayout";
import { useParams } from "wouter";
import { useGetProduct, useListProductReviews, useAddCartItem, getGetCartQueryKey } from "@workspace/api-client-react";
import { formatPrice } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useState, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getSessionId } from "@/lib/session";
import { Minus, Plus, ShoppingBag, Star, StarHalf } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";

export default function ProductDetail() {
  const { id } = useParams();
  const productId = parseInt(id || "0", 10);
  const { data: product, isLoading } = useGetProduct(productId);
  const { data: reviews } = useListProductReviews(productId);
  const [quantity, setQuantity] = useState(1);
  const { toast } = useToast();
  
  const queryClient = useQueryClient();
  const addCartItem = useAddCartItem();
  const sessionId = getSessionId();

  const handleAddToCart = () => {
    if (!product) return;
    
    addCartItem.mutate(
      { data: { product_id: product.id, quantity, session_id: sessionId } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetCartQueryKey({ session_id: sessionId }) });
          toast({
            title: "Added to cart",
            description: `${quantity} × ${product.name}`,
          });
        },
        onError: () => {
          toast({
            variant: "destructive",
            title: "Error",
            description: "Could not add item to cart.",
          });
        }
      }
    );
  };

  if (isLoading) {
    return (
      <PageLayout>
        <div className="container mx-auto px-4 py-12">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12 animate-pulse">
            <div className="aspect-[3/4] bg-secondary/50 w-full" />
            <div className="space-y-6 py-12">
              <div className="h-10 bg-secondary/50 w-3/4" />
              <div className="h-6 bg-secondary/50 w-1/4" />
              <div className="space-y-2">
                <div className="h-4 bg-secondary/50 w-full" />
                <div className="h-4 bg-secondary/50 w-full" />
                <div className="h-4 bg-secondary/50 w-2/3" />
              </div>
            </div>
          </div>
        </div>
      </PageLayout>
    );
  }

  if (!product) {
    return (
      <PageLayout>
        <div className="container mx-auto px-4 py-32 text-center">
          <h1 className="font-serif text-3xl mb-4">Product Not Found</h1>
          <Button variant="outline" asChild className="rounded-none">
            <a href="/products">Back to Shop</a>
          </Button>
        </div>
      </PageLayout>
    );
  }

  const imageUrl = product.image_url || `https://images.unsplash.com/photo-1572635196237-14b3f281503f?auto=format&fit=crop&w=1200&q=80`;

  return (
    <PageLayout>
      <div className="container mx-auto px-4 py-12 lg:py-24">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-12 lg:gap-24">
          
          {/* Images */}
          <div className="relative aspect-[3/4] bg-secondary/30 overflow-hidden">
            <img 
              src={imageUrl} 
              alt={product.name} 
              className="w-full h-full object-cover"
            />
          </div>

          {/* Details */}
          <div className="flex flex-col py-6 lg:py-12">
            {product.category?.name && (
              <span className="text-sm tracking-widest uppercase text-muted-foreground mb-4">
                {product.category.name}
              </span>
            )}
            
            <h1 className="font-serif text-4xl lg:text-5xl mb-4 leading-tight">{product.name}</h1>
            
            <div className="flex items-center gap-4 mb-8">
              <span className="text-xl font-medium">{formatPrice(product.price)}</span>
              
              {product.rating !== undefined && product.review_count !== undefined && product.review_count > 0 && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground border-l border-border pl-4">
                  <div className="flex text-amber-500">
                    {[...Array(5)].map((_, i) => (
                      <Star key={i} size={16} fill={i < Math.floor(product.rating!) ? "currentColor" : "none"} className={i < Math.floor(product.rating!) ? "" : "text-border"} />
                    ))}
                  </div>
                  <span>({product.review_count})</span>
                </div>
              )}
            </div>

            <p className="text-muted-foreground leading-relaxed mb-10">
              {product.description || "No description available for this product. Please check back later."}
            </p>

            <div className="h-px bg-border w-full mb-10" />

            {/* Actions */}
            {product.stock > 0 ? (
              <div className="flex flex-col gap-6">
                <div>
                  <span className="text-sm font-medium mb-3 block">Quantity</span>
                  <div className="flex items-center border border-input w-fit">
                    <button 
                      className="p-3 text-muted-foreground hover:bg-secondary transition-colors"
                      onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    >
                      <Minus size={16} />
                    </button>
                    <span className="w-12 text-center text-sm font-medium">{quantity}</span>
                    <button 
                      className="p-3 text-muted-foreground hover:bg-secondary transition-colors"
                      onClick={() => setQuantity(Math.min(product.stock, quantity + 1))}
                    >
                      <Plus size={16} />
                    </button>
                  </div>
                </div>

                <Button 
                  size="lg" 
                  className="rounded-none h-14 w-full flex items-center gap-2 text-base"
                  onClick={handleAddToCart}
                  disabled={addCartItem.isPending}
                >
                  <ShoppingBag size={20} />
                  {addCartItem.isPending ? "Adding..." : "Add to Cart"}
                </Button>
                <p className="text-xs text-muted-foreground text-center mt-2">
                  Free shipping on orders over $150
                </p>
              </div>
            ) : (
              <div className="bg-secondary/50 p-6 text-center">
                <span className="font-medium text-lg block mb-2">Out of Stock</span>
                <span className="text-muted-foreground text-sm">We're restocking soon. Check back later.</span>
              </div>
            )}
          </div>
        </div>

        {/* Reviews Section */}
        {reviews && reviews.length > 0 && (
          <div className="mt-32 max-w-4xl mx-auto">
            <h2 className="font-serif text-3xl mb-10 text-center">Customer Reviews</h2>
            <div className="space-y-10">
              {reviews.map((review) => (
                <div key={review.id} className="border-b border-border pb-10 last:border-0">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <span className="font-medium block mb-1">{review.user_name}</span>
                      <span className="text-xs text-muted-foreground">{new Date(review.created_at).toLocaleDateString()}</span>
                    </div>
                    <div className="flex text-amber-500">
                      {[...Array(5)].map((_, i) => (
                        <Star key={i} size={14} fill={i < review.rating ? "currentColor" : "none"} className={i < review.rating ? "" : "text-border"} />
                      ))}
                    </div>
                  </div>
                  {review.comment && (
                    <p className="text-muted-foreground text-sm leading-relaxed">{review.comment}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </PageLayout>
  );
}
