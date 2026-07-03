import { useState, useRef } from "react";
import { useParams, Link, useLocation } from "wouter";
import { useGetProduct, useListProducts, useListProductReviews, useAddCartItem, getGetCartQueryKey, getGetProductQueryKey, getListProductReviewsQueryKey, getListProductsQueryKey } from "@workspace/api-client-react";
import { useSession } from "@/context/SessionContext";
import { useQueryClient } from "@tanstack/react-query";
import { useAddToWishlist, useGetWishlist, useRemoveFromWishlist } from "@/hooks/use-shop";
import { Navbar } from "@/components/layout/Navbar";
import { ProductCard } from "@/components/ProductCard";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { formatPrice } from "@/lib/utils";
import { Star, StarHalf, Minus, Plus, Heart, Truck, Shield, RefreshCw, ChevronRight, CheckCircle2, ThumbsUp } from "lucide-react";

export default function ProductDetail() {
  const { id } = useParams<{ id: string }>();
  const productId = Number(id);
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  
  const sessionId = useSession();
  const queryClient = useQueryClient();
  const addCartItem = useAddCartItem();

  const { data: product, isLoading } = useGetProduct(productId, { query: { enabled: !!productId, queryKey: getGetProductQueryKey(productId) } });
  const { data: reviews } = useListProductReviews(productId, { query: { enabled: !!productId, queryKey: getListProductReviewsQueryKey(productId) } });
  
  // You might also like (same category)
  const relatedParams = { category: product?.category?.slug };
  const { data: relatedProductsData } = useListProducts(
    relatedParams,
    { query: { enabled: !!product?.category?.slug, queryKey: getListProductsQueryKey(relatedParams) } }
  );

  const { data: wishlist } = useGetWishlist();
  const addToWishlist = useAddToWishlist();
  const removeFromWishlist = useRemoveFromWishlist();
  const isWishlisted = wishlist?.some((item: any) => item.product_id === productId);

  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [selectedColor, setSelectedColor] = useState<string | null>(null);

  const reviewsRef = useRef<HTMLDivElement>(null);
  const [isZooming, setIsZooming] = useState(false);
  const [zoomPos, setZoomPos] = useState({ x: 0, y: 0 });

  if (isLoading || !product) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <Navbar />
        <div className="flex-1 container mx-auto px-4 py-8 flex items-center justify-center">
          <div className="w-12 h-12 border-4 border-primary/20 border-t-primary rounded-full animate-spin"></div>
        </div>
      </div>
    );
  }

  const images = product.images?.length ? product.images : [product.image_url || ''];
  const activeImage = selectedImage || images[0];

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const { left, top, width, height } = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - left) / width) * 100;
    const y = ((e.clientY - top) / height) * 100;
    setZoomPos({ x, y });
  };

  const handleAddToCart = (redirect = false) => {
    if (product.sizes?.length && !selectedSize) {
      toast({ title: "Please select a size", variant: "destructive" });
      return;
    }
    if (product.colors?.length && !selectedColor) {
      toast({ title: "Please select a color", variant: "destructive" });
      return;
    }

    addCartItem.mutate(
      { data: { session_id: sessionId, product_id: product.id, quantity } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetCartQueryKey({ session_id: sessionId }) });
          if (redirect) {
            setLocation('/checkout');
          } else {
            toast({
              title: "Added to Cart",
              description: `${quantity}x ${product.name} added successfully.`,
            });
          }
        }
      }
    );
  };

  const toggleWishlist = () => {
    if (isWishlisted) {
      removeFromWishlist.mutate(product.id, {
        onSuccess: () => toast({ title: "Removed from wishlist" })
      });
    } else {
      addToWishlist.mutate(product.id, {
        onSuccess: () => toast({ title: "Added to wishlist" })
      });
    }
  };

  const scrollToReviews = () => {
    reviewsRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const renderStars = (rating: number) => {
    const fullStars = Math.floor(rating);
    const hasHalfStar = rating % 1 >= 0.5;
    const emptyStars = 5 - fullStars - (hasHalfStar ? 1 : 0);
    return (
      <div className="flex items-center gap-0.5">
        {[...Array(fullStars)].map((_, i) => <Star key={`full-${i}`} size={16} className="fill-amber-500 text-amber-500" />)}
        {hasHalfStar && <StarHalf size={16} className="fill-amber-500 text-amber-500" />}
        {[...Array(emptyStars)].map((_, i) => <Star key={`empty-${i}`} size={16} className="text-muted-foreground/30" />)}
      </div>
    );
  };

  // Fake estimated delivery (3 days from now)
  const deliveryDate = new Date();
  deliveryDate.setDate(deliveryDate.getDate() + 3);
  const deliveryString = deliveryDate.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

  // Split description into bullet points if it's long
  const highlights = product.description ? product.description.split('. ').filter(s => s.length > 5) : [];

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />

      {/* Breadcrumb */}
      <div className="border-b border-border bg-secondary/10">
        <div className="container mx-auto px-4 py-3 flex items-center gap-2 text-xs text-muted-foreground uppercase tracking-widest font-medium">
          <Link href="/" className="hover:text-primary">Home</Link>
          <ChevronRight size={12} />
          <Link href="/products" className="hover:text-primary">Shop</Link>
          {product.category && (
            <>
              <ChevronRight size={12} />
              <Link href={`/products?category=${product.category.slug}`} className="hover:text-primary">
                {product.category.name}
              </Link>
            </>
          )}
          <ChevronRight size={12} />
          <span className="text-foreground truncate max-w-[200px]">{product.brand || 'Product'}</span>
        </div>
      </div>

      <main className="flex-1 container mx-auto px-4 py-8 md:py-12">
        
        {/* Top Product Section */}
        <div className="flex flex-col lg:flex-row gap-12 mb-20">
          
          {/* Images Column */}
          <div className="w-full lg:w-1/2 flex flex-col-reverse md:flex-row gap-4">
            {/* Thumbnails */}
            <div className="flex md:flex-col gap-3 overflow-x-auto md:w-24 shrink-0 hide-scrollbar">
              {images.map((img, i) => (
                <button 
                  key={i}
                  onClick={() => setSelectedImage(img)}
                  className={`relative aspect-[4/5] w-20 md:w-full shrink-0 border-2 transition-all overflow-hidden bg-secondary ${activeImage === img ? 'border-primary' : 'border-transparent opacity-60 hover:opacity-100'}`}
                >
                  <img src={img} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
            
            {/* Main Image */}
            <div 
              className="relative flex-1 aspect-[4/5] bg-secondary overflow-hidden cursor-crosshair group"
              onMouseEnter={() => setIsZooming(true)}
              onMouseLeave={() => setIsZooming(false)}
              onMouseMove={handleMouseMove}
            >
              <img 
                src={activeImage} 
                alt={product.name}
                className={`w-full h-full object-cover transition-opacity duration-300 ${isZooming ? 'opacity-0' : 'opacity-100'}`}
              />
              {isZooming && (
                <div 
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    backgroundImage: `url(${activeImage})`,
                    backgroundPosition: `${zoomPos.x}% ${zoomPos.y}%`,
                    backgroundSize: '250%',
                    backgroundRepeat: 'no-repeat'
                  }}
                />
              )}
              {product.discount_percent && product.discount_percent > 0 && (
                <div className="absolute top-4 left-4 bg-red-600 text-white px-3 py-1.5 text-xs font-bold uppercase tracking-wider">
                  {product.discount_percent}% OFF
                </div>
              )}
            </div>
          </div>

          {/* Details Column */}
          <div className="w-full lg:w-1/2 flex flex-col pt-2">
            <h1 className="font-serif text-4xl lg:text-5xl leading-tight mb-2">{product.name}</h1>
            
            <div className="flex items-center gap-4 mb-6">
              <span className="text-sm uppercase tracking-widest text-muted-foreground font-medium">
                {product.brand}
              </span>
              <div className="w-1 h-1 bg-border rounded-full" />
              <button onClick={scrollToReviews} className="flex items-center gap-2 group">
                {renderStars(product.rating || 4.5)}
                <span className="text-sm text-muted-foreground group-hover:text-primary transition-colors underline-offset-4 group-hover:underline">
                  ({product.review_count || 0} reviews)
                </span>
              </button>
            </div>

            <div className="flex items-end gap-3 mb-8">
              <span className="text-3xl font-semibold tracking-tight">{formatPrice(product.price)}</span>
              {product.original_price && product.original_price > product.price && (
                <>
                  <span className="text-xl text-muted-foreground line-through mb-1">{formatPrice(product.original_price)}</span>
                  <span className="text-sm font-medium text-green-600 mb-1">
                    You save {formatPrice(product.original_price - product.price)}
                  </span>
                </>
              )}
            </div>

            {/* Sizes */}
            {product.sizes && product.sizes.length > 0 && (
              <div className="mb-6">
                <div className="flex justify-between items-center mb-3">
                  <span className="text-sm font-medium uppercase tracking-wider">Size</span>
                  <button className="text-xs text-muted-foreground underline underline-offset-2 hover:text-primary">Size Guide</button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {product.sizes.map(size => (
                    <button
                      key={size}
                      onClick={() => setSelectedSize(size)}
                      className={`min-w-12 h-10 px-3 border border-border text-sm flex items-center justify-center transition-all
                        ${selectedSize === size ? 'bg-foreground text-background border-foreground font-medium' : 'hover:border-foreground/40'}
                      `}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Colors */}
            {product.colors && product.colors.length > 0 && (
              <div className="mb-8">
                <span className="text-sm font-medium uppercase tracking-wider block mb-3">Color: <span className="text-muted-foreground ml-1 capitalize">{selectedColor || 'Select'}</span></span>
                <div className="flex flex-wrap gap-3">
                  {product.colors.map(color => (
                    <button
                      key={color}
                      onClick={() => setSelectedColor(color)}
                      className={`w-8 h-8 rounded-full border-2 transition-all ${selectedColor === color ? 'border-primary ring-2 ring-primary ring-offset-2' : 'border-transparent hover:scale-110'}`}
                      style={{ backgroundColor: color.toLowerCase() }}
                      title={color}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Quantity & Actions */}
            <div className="flex flex-col gap-4 mb-10 pt-6 border-t border-border">
              {product.stock <= 0 ? (
                 <div className="bg-destructive/10 text-destructive text-center py-4 font-medium uppercase tracking-widest">
                   Out of Stock
                 </div>
              ) : (
                <>
                  <div className="flex items-center gap-4">
                    <div className="flex items-center border border-border h-12 w-32">
                      <button 
                        onClick={() => setQuantity(Math.max(1, quantity - 1))}
                        className="w-10 h-full flex items-center justify-center hover:bg-secondary transition-colors"
                      >
                        <Minus size={16} />
                      </button>
                      <span className="flex-1 text-center font-medium">{quantity}</span>
                      <button 
                        onClick={() => setQuantity(Math.min(product.stock, quantity + 1))}
                        className="w-10 h-full flex items-center justify-center hover:bg-secondary transition-colors"
                      >
                        <Plus size={16} />
                      </button>
                    </div>
                    {product.stock < 10 && (
                      <span className="text-sm text-amber-600 font-medium">Only {product.stock} left in stock!</span>
                    )}
                  </div>
                  
                  <div className="flex gap-4">
                    <Button 
                      onClick={() => handleAddToCart(false)} 
                      className="flex-1 h-14 rounded-none text-base"
                    >
                      Add to Cart
                    </Button>
                    <Button 
                      onClick={toggleWishlist}
                      variant="outline"
                      className={`w-14 h-14 shrink-0 rounded-none border-border ${isWishlisted ? 'bg-primary/5 border-primary' : ''}`}
                    >
                      <Heart className={isWishlisted ? "fill-primary text-primary" : ""} />
                    </Button>
                  </div>
                  <Button 
                    onClick={() => handleAddToCart(true)} 
                    variant="secondary"
                    className="w-full h-14 rounded-none text-base bg-foreground text-background hover:bg-foreground/90"
                  >
                    Buy It Now
                  </Button>
                </>
              )}
            </div>

            {/* Trust Badges */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-10 text-sm">
              <div className="flex items-center gap-3 p-3 bg-secondary/30">
                <Truck size={20} className="text-primary" />
                <div>
                  <span className="block font-medium">Free Delivery</span>
                  <span className="text-muted-foreground text-xs">Arrives by {deliveryString}</span>
                </div>
              </div>
              <div className="flex items-center gap-3 p-3 bg-secondary/30">
                <RefreshCw size={20} className="text-primary" />
                <div>
                  <span className="block font-medium">Easy Returns</span>
                  <span className="text-muted-foreground text-xs">30-day return policy</span>
                </div>
              </div>
            </div>

            {/* Description & Highlights */}
            <div className="space-y-6">
              <div>
                <h3 className="font-serif text-xl mb-3">Description</h3>
                <p className="text-muted-foreground leading-relaxed text-sm">
                  {product.description || "Experience uncompromising quality with this meticulously crafted piece. Designed to elevate your everyday, it combines premium materials with thoughtful engineering to deliver exceptional performance and lasting durability."}
                </p>
              </div>
              
              {highlights.length > 1 && (
                <div>
                  <h3 className="font-serif text-xl mb-3">Highlights</h3>
                  <ul className="space-y-2">
                    {highlights.map((highlight, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                        <CheckCircle2 size={16} className="text-primary shrink-0 mt-0.5" />
                        <span>{highlight.trim() + (highlight.endsWith('.') ? '' : '.')}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

          </div>
        </div>

        {/* Related Products */}
        {relatedProductsData?.products && relatedProductsData.products.length > 1 && (
          <div className="mb-20 pt-12 border-t border-border">
            <h2 className="font-serif text-3xl mb-8">You May Also Like</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              {relatedProductsData.products.filter(p => p.id !== product.id).slice(0, 4).map(p => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </div>
        )}

        {/* Reviews Section */}
        <div ref={reviewsRef} className="pt-12 border-t border-border scroll-mt-20">
          <h2 className="font-serif text-3xl mb-8">Customer Reviews</h2>
          
          <div className="flex flex-col md:flex-row gap-12">
            {/* Reviews Summary */}
            <div className="w-full md:w-1/3 shrink-0">
              <div className="flex items-center gap-4 mb-6">
                <span className="text-6xl font-serif leading-none">{product.rating?.toFixed(1) || "4.5"}</span>
                <div className="flex flex-col gap-1">
                  {renderStars(product.rating || 4.5)}
                  <span className="text-sm text-muted-foreground">Based on {product.review_count || 0} reviews</span>
                </div>
              </div>
              
              <div className="space-y-3 mb-8">
                {[5, 4, 3, 2, 1].map(star => {
                  const percent = star === 5 ? 70 : star === 4 ? 20 : star === 3 ? 5 : star === 2 ? 3 : 2; // Mock distribution
                  return (
                    <div key={star} className="flex items-center gap-3 text-sm">
                      <span className="w-12 text-muted-foreground">{star} Stars</span>
                      <div className="flex-1 h-2 bg-secondary rounded-full overflow-hidden">
                        <div className="h-full bg-foreground" style={{ width: `${percent}%` }} />
                      </div>
                      <span className="w-10 text-right text-muted-foreground">{percent}%</span>
                    </div>
                  );
                })}
              </div>
              
              <Button variant="outline" className="w-full rounded-none h-12">Write a Review</Button>
            </div>

            {/* Review List */}
            <div className="flex-1 space-y-8">
              {reviews && reviews.length > 0 ? (
                reviews.map((review) => (
                  <div key={review.id} className="pb-8 border-b border-border last:border-0">
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        {renderStars(review.rating)}
                        <h4 className="font-semibold mt-2">Verified Review</h4>
                      </div>
                      <span className="text-sm text-muted-foreground">
                        {new Date(review.created_at).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-muted-foreground text-sm leading-relaxed mb-4">{review.comment}</p>
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-foreground">{review.user_name || "Verified Buyer"}</span>
                        <CheckCircle2 size={12} className="text-green-600" />
                        <span>Verified Purchase</span>
                      </div>
                      <button className="flex items-center gap-1 hover:text-foreground transition-colors">
                        <ThumbsUp size={14} /> Helpful ({(review as any).helpful_count || Math.floor(Math.random() * 10)})
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-12 bg-secondary/10 border border-border border-dashed">
                  <h3 className="font-serif text-xl mb-2">No reviews yet</h3>
                  <p className="text-muted-foreground text-sm">Be the first to review this product.</p>
                </div>
              )}
            </div>
          </div>
        </div>

      </main>
    </div>
  );
}
