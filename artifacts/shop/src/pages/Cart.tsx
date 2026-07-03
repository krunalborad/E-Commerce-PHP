import { useGetCart, useUpdateCartItem, useRemoveCartItem, getGetCartQueryKey } from "@workspace/api-client-react";
import { useSession } from "@/context/SessionContext";
import { useValidateCoupon, useAddToWishlist } from "@/hooks/use-shop";
import { useQueryClient } from "@tanstack/react-query";
import { Navbar } from "@/components/layout/Navbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/use-toast";
import { Link, useLocation } from "wouter";
import { formatPrice } from "@/lib/utils";
import { Minus, Plus, X, Heart, ShieldCheck, ArrowRight, ShoppingBag, RefreshCw } from "lucide-react";
import { useState } from "react";

export default function Cart() {
  const sessionId = useSession();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const { data: cart, isLoading } = useGetCart(
    { session_id: sessionId },
    { query: { enabled: !!sessionId, queryKey: getGetCartQueryKey({ session_id: sessionId }) } }
  );

  const updateItem = useUpdateCartItem();
  const removeItem = useRemoveCartItem();
  const validateCoupon = useValidateCoupon();
  const addToWishlist = useAddToWishlist();

  const [couponCode, setCouponCode] = useState("");
  const [activeCoupon, setActiveCoupon] = useState<{ code: string; discount: number; type: string } | null>(null);

  const handleUpdateQuantity = (itemId: number, newQuantity: number) => {
    if (newQuantity < 1) return;
    updateItem.mutate(
      { id: itemId, data: { session_id: sessionId, quantity: newQuantity } },
      { onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetCartQueryKey({ session_id: sessionId }) }) }
    );
  };

  const handleRemove = (itemId: number, productId?: number) => {
    removeItem.mutate(
      { id: itemId },
      { onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetCartQueryKey({ session_id: sessionId }) }) }
    );
  };

  const handleMoveToWishlist = (itemId: number, productId: number) => {
    addToWishlist.mutate(productId, {
      onSuccess: () => {
        handleRemove(itemId);
        toast({ title: "Moved to Wishlist", description: "Item saved for later." });
      }
    });
  };

  const handleApplyCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponCode) return;
    if (!cart?.total) return;
    
    validateCoupon.mutate(
      { code: couponCode, subtotal: cart.total },
      {
        onSuccess: (data) => {
          setActiveCoupon(data);
          toast({ title: "Coupon Applied", description: `You saved ${formatPrice(data.discount)}!` });
        },
        onError: (err) => {
          toast({ title: "Invalid Coupon", description: err.message, variant: "destructive" });
        }
      }
    );
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <Navbar />
        <div className="flex-1 container mx-auto px-4 py-16 flex items-center justify-center">
           <div className="w-12 h-12 border-4 border-primary/20 border-t-primary rounded-full animate-spin"></div>
        </div>
      </div>
    );
  }

  const hasItems = cart && cart.items && cart.items.length > 0;
  const subtotal = cart?.total || 0;
  const discount = activeCoupon?.discount || 0;
  const shipping = subtotal > 75 ? 0 : 9.99;
  const total = subtotal - discount + (hasItems ? shipping : 0);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />

      <main className="flex-1 container mx-auto px-4 py-8 md:py-12">
        <h1 className="font-serif text-4xl mb-8">Shopping Bag</h1>

        {!hasItems ? (
          <div className="flex flex-col items-center justify-center py-20 text-center border border-dashed border-border bg-secondary/5">
            <div className="w-20 h-20 bg-secondary/50 rounded-full flex items-center justify-center mb-6">
              <ShoppingBag size={32} className="text-muted-foreground" />
            </div>
            <h2 className="font-serif text-2xl mb-3">Your bag is empty</h2>
            <p className="text-muted-foreground mb-8 max-w-md">Looks like you haven't added anything to your bag yet. Discover our latest arrivals and elevate your style.</p>
            <Button asChild size="lg" className="rounded-none px-12 h-14 text-base">
              <Link href="/products">Shop New Arrivals</Link>
            </Button>
          </div>
        ) : (
          <div className="flex flex-col lg:flex-row gap-12">
            
            {/* Cart Items */}
            <div className="flex-1">
              <div className="hidden md:grid grid-cols-12 gap-4 pb-4 border-b border-border text-xs uppercase tracking-widest text-muted-foreground font-medium">
                <div className="col-span-6">Product</div>
                <div className="col-span-3 text-center">Quantity</div>
                <div className="col-span-3 text-right">Total</div>
              </div>

              <div className="divide-y divide-border border-b border-border mb-8">
                {cart.items.map((item) => (
                  <div key={item.id} className="py-6 flex flex-col md:flex-row md:items-center gap-6">
                    {/* Product Info */}
                    <div className="flex gap-4 md:w-1/2">
                      <Link href={`/products/${item.product_id}`} className="w-24 h-32 shrink-0 bg-secondary/30 relative">
                        <img src={item.product?.image_url} alt={item.product?.name} className="w-full h-full object-cover" />
                      </Link>
                      <div className="flex flex-col">
                        <span className="text-xs uppercase tracking-widest text-muted-foreground mb-1">{item.product?.brand}</span>
                        <Link href={`/products/${item.product_id}`} className="font-serif text-lg leading-tight hover:text-primary transition-colors">
                          {item.product?.name}
                        </Link>
                        <span className="text-sm font-medium mt-1 mb-auto">{formatPrice(item.price)}</span>
                        
                        <div className="flex items-center gap-4 mt-4 text-xs text-muted-foreground">
                          <button onClick={() => handleMoveToWishlist(item.id, item.product_id)} className="flex items-center gap-1 hover:text-foreground transition-colors">
                            <Heart size={14} /> Move to Wishlist
                          </button>
                          <button onClick={() => handleRemove(item.id)} className="flex items-center gap-1 hover:text-destructive transition-colors">
                            <X size={14} /> Remove
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Quantity & Total (Mobile: horizontal row, Desktop: columns) */}
                    <div className="flex items-center justify-between md:w-1/2 md:grid md:grid-cols-2">
                      <div className="flex items-center justify-center border border-border h-10 w-28 bg-background">
                        <button onClick={() => handleUpdateQuantity(item.id, item.quantity - 1)} className="w-8 h-full flex items-center justify-center hover:bg-secondary">
                          <Minus size={14} />
                        </button>
                        <span className="flex-1 text-center text-sm font-medium">{item.quantity}</span>
                        <button onClick={() => handleUpdateQuantity(item.id, item.quantity + 1)} className="w-8 h-full flex items-center justify-center hover:bg-secondary">
                          <Plus size={14} />
                        </button>
                      </div>
                      
                      <div className="text-right font-medium text-lg">
                        {formatPrice(item.price * item.quantity)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Order Summary Sidebar */}
            <div className="w-full lg:w-[380px] shrink-0">
              <div className="bg-secondary/20 border border-border p-6 md:p-8 sticky top-24">
                <h2 className="font-serif text-2xl mb-6">Order Summary</h2>
                
                <div className="space-y-4 text-sm mb-6 border-b border-border pb-6">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Subtotal ({cart.item_count} items)</span>
                    <span>{formatPrice(subtotal)}</span>
                  </div>
                  
                  {activeCoupon && (
                    <div className="flex justify-between text-green-600 font-medium">
                      <span>Discount ({activeCoupon.code})</span>
                      <div className="flex items-center gap-2">
                        <span>-{formatPrice(discount)}</span>
                        <button onClick={() => setActiveCoupon(null)} className="hover:text-red-600" title="Remove coupon">
                          <X size={14} />
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Shipping</span>
                    <span>{shipping === 0 ? <span className="text-green-600 font-medium">Free</span> : formatPrice(shipping)}</span>
                  </div>
                  {shipping > 0 && subtotal < 75 && (
                    <div className="text-xs text-muted-foreground mt-1">
                      Add {formatPrice(75 - subtotal)} more for free shipping.
                    </div>
                  )}
                </div>

                <div className="flex justify-between items-end mb-8">
                  <span className="font-medium uppercase tracking-widest text-sm">Total</span>
                  <div className="text-right">
                    <span className="text-xs text-muted-foreground block mb-1">USD (incl. tax)</span>
                    <span className="font-serif text-3xl leading-none">{formatPrice(total)}</span>
                  </div>
                </div>

                {/* Promo Code */}
                {!activeCoupon && (
                  <form onSubmit={handleApplyCoupon} className="flex gap-2 mb-8">
                    <Input 
                      placeholder="Promo Code" 
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value)}
                      className="rounded-none h-10 bg-background"
                    />
                    <Button type="submit" variant="secondary" className="rounded-none h-10 shrink-0">Apply</Button>
                  </form>
                )}

                <Button 
                  className="w-full h-14 rounded-none text-base mb-6 group"
                  onClick={() => setLocation('/checkout')}
                >
                  Proceed to Checkout <ArrowRight size={18} className="ml-2 group-hover:translate-x-1 transition-transform" />
                </Button>

                <div className="space-y-3 text-xs text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <ShieldCheck size={16} className="text-foreground" />
                    <span>Secure 256-bit SSL encrypted checkout</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <RefreshCw size={16} className="text-foreground" />
                    <span>Free returns within 30 days</span>
                  </div>
                </div>
              </div>
            </div>

          </div>
        )}
      </main>
    </div>
  );
}
