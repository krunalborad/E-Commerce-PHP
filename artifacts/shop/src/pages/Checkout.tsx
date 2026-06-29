import { PageLayout } from "@/components/layout/PageLayout";
import { useGetCart, useCreateOrder, getGetCartQueryKey, useClearCart } from "@workspace/api-client-react";
import { getSessionId } from "@/lib/session";
import { formatPrice } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLocation } from "wouter";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/ui/use-toast";

export default function Checkout() {
  const [, setLocation] = useLocation();
  const sessionId = getSessionId();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const { data: cart, isLoading } = useGetCart(
    { session_id: sessionId },
    { query: { enabled: true, queryKey: getGetCartQueryKey({ session_id: sessionId }) } }
  );

  const createOrder = useCreateOrder();
  const clearCart = useClearCart();

  const [formData, setFormData] = useState({
    shipping_name: "",
    email: "",
    shipping_address: "",
    shipping_city: "",
    shipping_postal_code: "",
    shipping_country: "United States"
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!cart || cart.items.length === 0) return;

    createOrder.mutate(
      { 
        data: { 
          session_id: sessionId,
          shipping_name: formData.shipping_name,
          shipping_address: formData.shipping_address,
          shipping_city: formData.shipping_city,
          shipping_postal_code: formData.shipping_postal_code,
          shipping_country: formData.shipping_country
        } 
      },
      {
        onSuccess: (order) => {
          clearCart.mutate({ params: { session_id: sessionId } });
          queryClient.invalidateQueries({ queryKey: getGetCartQueryKey({ session_id: sessionId }) });
          toast({ title: "Order placed successfully!" });
          setLocation(`/orders/${order.id}`);
        },
        onError: () => {
          toast({ variant: "destructive", title: "Checkout failed", description: "Please try again." });
        }
      }
    );
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  if (isLoading) return <PageLayout><div className="container mx-auto py-24 flex justify-center"><div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" /></div></PageLayout>;

  if (!cart || cart.items.length === 0) {
    setLocation("/cart");
    return null;
  }

  return (
    <PageLayout>
      <div className="container mx-auto px-4 py-16 lg:py-24 max-w-6xl">
        <h1 className="font-serif text-4xl mb-12 text-center lg:text-left">Checkout</h1>
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 lg:gap-24">
          
          {/* Form */}
          <form id="checkout-form" onSubmit={handleSubmit} className="space-y-10 order-2 lg:order-1">
            <div>
              <h2 className="text-xl font-medium mb-6 uppercase tracking-wider text-sm">Contact Information</h2>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" name="email" type="email" required onChange={handleChange} className="rounded-none h-12" />
                </div>
              </div>
            </div>
            
            <div>
              <h2 className="text-xl font-medium mb-6 uppercase tracking-wider text-sm">Shipping Address</h2>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="shipping_name">Full Name</Label>
                  <Input id="shipping_name" name="shipping_name" required onChange={handleChange} className="rounded-none h-12" />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="shipping_address">Address</Label>
                  <Input id="shipping_address" name="shipping_address" required onChange={handleChange} className="rounded-none h-12" />
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="shipping_city">City</Label>
                    <Input id="shipping_city" name="shipping_city" required onChange={handleChange} className="rounded-none h-12" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="shipping_postal_code">Postal Code</Label>
                    <Input id="shipping_postal_code" name="shipping_postal_code" required onChange={handleChange} className="rounded-none h-12" />
                  </div>
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="shipping_country">Country</Label>
                  <Input id="shipping_country" name="shipping_country" defaultValue="United States" required onChange={handleChange} className="rounded-none h-12" />
                </div>
              </div>
            </div>
            
            <Button type="submit" size="lg" className="w-full rounded-none h-14 text-base" disabled={createOrder.isPending}>
              {createOrder.isPending ? "Processing..." : "Place Order"}
            </Button>
          </form>
          
          {/* Order Summary Sidebar */}
          <div className="order-1 lg:order-2">
            <div className="bg-secondary/20 p-8 border border-border lg:sticky lg:top-24">
              <h2 className="font-serif text-2xl mb-6">In your bag</h2>
              
              <div className="flex flex-col gap-6 mb-8 max-h-[40vh] overflow-y-auto pr-2">
                {cart.items.map((item) => (
                  <div key={item.id} className="flex gap-4">
                    <div className="w-16 h-20 bg-secondary shrink-0 relative border border-border">
                      <img 
                        src={item.product?.image_url || "https://images.unsplash.com/photo-1572635196237-14b3f281503f?auto=format&fit=crop&w=200&q=80"} 
                        alt={item.product?.name}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute -top-2 -right-2 bg-primary text-primary-foreground w-5 h-5 rounded-full flex items-center justify-center text-[10px]">
                        {item.quantity}
                      </span>
                    </div>
                    <div className="flex-1 flex flex-col justify-center">
                      <span className="font-medium text-sm line-clamp-2 leading-tight">{item.product?.name}</span>
                      <span className="text-muted-foreground text-sm mt-1">{formatPrice(item.price)}</span>
                    </div>
                    <div className="font-medium text-sm flex items-center">
                      {formatPrice(item.price * item.quantity)}
                    </div>
                  </div>
                ))}
              </div>
              
              <div className="space-y-4 pt-6 border-t border-border">
                <div className="flex justify-between text-sm text-muted-foreground">
                  <span>Subtotal</span>
                  <span>{formatPrice(cart.total)}</span>
                </div>
                <div className="flex justify-between text-sm text-muted-foreground">
                  <span>Shipping</span>
                  <span>Free</span>
                </div>
                <div className="flex justify-between font-serif text-2xl mt-4 pt-4 border-t border-border text-foreground">
                  <span>Total</span>
                  <span>{formatPrice(cart.total)}</span>
                </div>
              </div>
            </div>
          </div>
          
        </div>
      </div>
    </PageLayout>
  );
}
