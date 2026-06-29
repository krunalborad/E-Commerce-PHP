import { PageLayout } from "@/components/layout/PageLayout";
import { 
  useGetCart, 
  useUpdateCartItem, 
  useRemoveCartItem, 
  getGetCartQueryKey 
} from "@workspace/api-client-react";
import { getSessionId } from "@/lib/session";
import { formatPrice } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { Minus, Plus, X, ArrowRight } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";

export default function Cart() {
  const sessionId = getSessionId();
  const queryClient = useQueryClient();
  
  const { data: cart, isLoading } = useGetCart(
    { session_id: sessionId },
    { query: { enabled: true, queryKey: getGetCartQueryKey({ session_id: sessionId }) } }
  );

  const updateItem = useUpdateCartItem();
  const removeItem = useRemoveCartItem();

  const handleUpdateQuantity = (itemId: number, newQuantity: number) => {
    if (newQuantity < 1) return;
    
    updateItem.mutate(
      { id: itemId, data: { quantity: newQuantity, session_id: sessionId } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetCartQueryKey({ session_id: sessionId }) });
        }
      }
    );
  };

  const handleRemove = (itemId: number) => {
    removeItem.mutate(
      { id: itemId },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetCartQueryKey({ session_id: sessionId }) });
        }
      }
    );
  };

  const isEmpty = !cart?.items || cart.items.length === 0;

  if (isLoading) {
    return (
      <PageLayout>
        <div className="container mx-auto px-4 py-24">
          <h1 className="font-serif text-4xl mb-12">Shopping Cart</h1>
          <div className="animate-pulse space-y-8">
            <div className="h-32 bg-secondary/50 w-full" />
            <div className="h-32 bg-secondary/50 w-full" />
          </div>
        </div>
      </PageLayout>
    );
  }

  return (
    <PageLayout>
      <div className="container mx-auto px-4 py-16 lg:py-24 max-w-6xl">
        <h1 className="font-serif text-4xl lg:text-5xl mb-12">Shopping Cart</h1>

        {isEmpty ? (
          <div className="text-center py-24 bg-secondary/20 border border-border">
            <h2 className="font-serif text-2xl mb-4">Your cart is empty</h2>
            <p className="text-muted-foreground mb-8">Take a look at our new arrivals and find something you love.</p>
            <Button size="lg" className="rounded-none" asChild>
              <Link href="/products">Continue Shopping</Link>
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-12 lg:gap-16">
            
            {/* Cart Items */}
            <div className="lg:col-span-2 flex flex-col gap-8">
              <div className="hidden md:grid grid-cols-12 gap-4 pb-4 border-b border-border text-sm font-medium text-muted-foreground uppercase tracking-wider">
                <div className="col-span-6">Product</div>
                <div className="col-span-3 text-center">Quantity</div>
                <div className="col-span-2 text-right">Total</div>
                <div className="col-span-1"></div>
              </div>

              <div className="flex flex-col divide-y divide-border">
                {cart.items.map((item) => (
                  <div key={item.id} className="grid grid-cols-1 md:grid-cols-12 gap-6 py-8 items-center">
                    {/* Mobile layout helper: group image + info */}
                    <div className="col-span-1 md:col-span-6 flex gap-6">
                      <Link href={`/products/${item.product_id}`} className="block w-24 h-32 bg-secondary shrink-0">
                        <img 
                          src={item.product?.image_url || `https://images.unsplash.com/photo-[ID]?auto=format&fit=crop&w=300&q=80`} 
                          alt={item.product?.name}
                          className="w-full h-full object-cover"
                          onError={(e) => { e.currentTarget.src = "https://images.unsplash.com/photo-1572635196237-14b3f281503f?auto=format&fit=crop&w=300&q=80" }}
                        />
                      </Link>
                      <div className="flex flex-col justify-center">
                        <Link href={`/products/${item.product_id}`} className="font-serif text-lg leading-tight mb-2 hover:underline decoration-1 underline-offset-4">
                          {item.product?.name}
                        </Link>
                        <span className="text-muted-foreground text-sm mb-4">{formatPrice(item.price)}</span>
                        
                        {/* Mobile Actions */}
                        <div className="md:hidden flex items-center justify-between w-full">
                          <div className="flex items-center border border-input">
                            <button onClick={() => handleUpdateQuantity(item.id, item.quantity - 1)} className="p-2" disabled={updateItem.isPending}>
                              <Minus size={14} />
                            </button>
                            <span className="w-8 text-center text-sm">{item.quantity}</span>
                            <button onClick={() => handleUpdateQuantity(item.id, item.quantity + 1)} className="p-2" disabled={updateItem.isPending}>
                              <Plus size={14} />
                            </button>
                          </div>
                          <button onClick={() => handleRemove(item.id)} className="text-muted-foreground underline text-xs">Remove</button>
                        </div>
                      </div>
                    </div>
                    
                    {/* Desktop Actions */}
                    <div className="hidden md:flex col-span-3 justify-center">
                      <div className="flex items-center border border-input">
                        <button onClick={() => handleUpdateQuantity(item.id, item.quantity - 1)} className="p-2 text-muted-foreground hover:text-foreground" disabled={updateItem.isPending}>
                          <Minus size={14} />
                        </button>
                        <span className="w-10 text-center text-sm font-medium">{item.quantity}</span>
                        <button onClick={() => handleUpdateQuantity(item.id, item.quantity + 1)} className="p-2 text-muted-foreground hover:text-foreground" disabled={updateItem.isPending}>
                          <Plus size={14} />
                        </button>
                      </div>
                    </div>
                    
                    <div className="hidden md:block col-span-2 text-right font-medium">
                      {formatPrice(item.price * item.quantity)}
                    </div>
                    
                    <div className="hidden md:flex col-span-1 justify-end">
                      <button onClick={() => handleRemove(item.id)} className="p-2 text-muted-foreground hover:text-foreground transition-colors" aria-label="Remove item">
                        <X size={20} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Order Summary */}
            <div className="lg:col-span-1">
              <div className="bg-secondary/20 p-8 border border-border sticky top-24">
                <h2 className="font-serif text-2xl mb-6">Order Summary</h2>
                
                <div className="space-y-4 mb-8">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span>{formatPrice(cart.total)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Shipping</span>
                    <span>Calculated at checkout</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Taxes</span>
                    <span>Calculated at checkout</span>
                  </div>
                  
                  <div className="h-px bg-border my-4" />
                  
                  <div className="flex justify-between font-serif text-xl">
                    <span>Total</span>
                    <span>{formatPrice(cart.total)}</span>
                  </div>
                </div>

                <Button size="lg" className="w-full rounded-none h-14 text-base flex justify-between px-6 items-center" asChild>
                  <Link href="/checkout">
                    <span>Checkout</span>
                    <ArrowRight size={18} />
                  </Link>
                </Button>
                
                <div className="mt-6 flex items-center justify-center gap-4 text-muted-foreground">
                  <svg viewBox="0 0 38 24" className="h-6" fill="none"><rect width="38" height="24" rx="4" fill="#222222" /><path d="M11 12.5L14 15.5L25 6.5" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                  {/* Secure checkout indicator */}
                  <span className="text-xs">Secure Encrypted Checkout</span>
                </div>
              </div>
            </div>

          </div>
        )}
      </div>
    </PageLayout>
  );
}
