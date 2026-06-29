import { PageLayout } from "@/components/layout/PageLayout";
import { useGetOrder, getGetOrderQueryKey } from "@workspace/api-client-react";
import { useParams, Link } from "wouter";
import { formatPrice } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { CheckCircle2 } from "lucide-react";

export default function OrderDetail() {
  const { id } = useParams();
  const orderId = parseInt(id || "0", 10);
  
  const { data: order, isLoading } = useGetOrder(orderId, {
    query: { enabled: !!orderId, queryKey: getGetOrderQueryKey(orderId) }
  });

  if (isLoading) return <PageLayout><div className="flex justify-center py-32"><div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" /></div></PageLayout>;

  if (!order) return <PageLayout><div className="text-center py-32">Order not found</div></PageLayout>;

  return (
    <PageLayout>
      <div className="container mx-auto px-4 py-16 lg:py-24 max-w-3xl">
        <div className="text-center mb-16">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary/5 text-primary mb-6">
            <CheckCircle2 size={32} />
          </div>
          <h1 className="font-serif text-4xl mb-4">Thank you for your order</h1>
          <p className="text-muted-foreground text-lg">Order #{order.id} has been placed successfully.</p>
        </div>

        <div className="bg-card border border-border p-8 md:p-12">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12 mb-12">
            <div>
              <h3 className="text-sm font-medium uppercase tracking-wider text-muted-foreground mb-4">Shipping Address</h3>
              <p className="font-medium">{order.shipping_name}</p>
              <p className="text-muted-foreground mt-1">{order.shipping_address}</p>
              <p className="text-muted-foreground">{order.shipping_city}, {order.shipping_postal_code}</p>
              <p className="text-muted-foreground">{order.shipping_country}</p>
            </div>
            <div>
              <h3 className="text-sm font-medium uppercase tracking-wider text-muted-foreground mb-4">Order Details</h3>
              <p><span className="text-muted-foreground">Date:</span> {new Date(order.created_at).toLocaleDateString()}</p>
              <p className="mt-1"><span className="text-muted-foreground">Status:</span> <span className="capitalize font-medium">{order.status}</span></p>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-medium uppercase tracking-wider text-muted-foreground mb-6 border-b border-border pb-4">Items</h3>
            <div className="space-y-6">
              {order.items.map((item) => (
                <div key={item.id} className="flex gap-4">
                  <div className="w-16 h-20 bg-secondary shrink-0">
                    <img 
                      src={item.product_image || "https://images.unsplash.com/photo-1572635196237-14b3f281503f?auto=format&fit=crop&w=200&q=80"} 
                      alt={item.product_name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1">
                    <p className="font-medium">{item.product_name}</p>
                    <p className="text-sm text-muted-foreground mt-1">Qty: {item.quantity}</p>
                  </div>
                  <div className="font-medium">
                    {formatPrice(item.price * item.quantity)}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-8 pt-6 border-t border-border flex justify-between items-center text-xl font-serif">
              <span>Total</span>
              <span>{formatPrice(order.total)}</span>
            </div>
          </div>
        </div>

        <div className="mt-12 text-center">
          <Button variant="outline" className="rounded-none" asChild>
            <Link href="/products">Continue Shopping</Link>
          </Button>
        </div>
      </div>
    </PageLayout>
  );
}
