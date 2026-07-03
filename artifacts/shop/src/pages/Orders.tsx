import { PageLayout } from "@/components/layout/PageLayout";
import { useListOrders, getListOrdersQueryKey } from "@workspace/api-client-react";
import { useSession } from "@/context/SessionContext";
import { formatPrice } from "@/lib/utils";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";

export default function Orders() {
  const sessionId = useSession();
  
  const { data: orders, isLoading } = useListOrders(
    { session_id: sessionId },
    { query: { enabled: true, queryKey: getListOrdersQueryKey({ session_id: sessionId }) } }
  );

  if (isLoading) return <PageLayout><div className="flex justify-center py-32"><div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" /></div></PageLayout>;

  return (
    <PageLayout>
      <div className="container mx-auto px-4 py-16 lg:py-24 max-w-4xl">
        <h1 className="font-serif text-4xl mb-12">Order History</h1>

        {!orders || orders.length === 0 ? (
          <div className="text-center py-24 bg-secondary/20 border border-border">
            <h2 className="font-serif text-2xl mb-4">No orders yet</h2>
            <p className="text-muted-foreground mb-8">You haven't placed any orders with us.</p>
            <Button size="lg" className="rounded-none" asChild>
              <Link href="/products">Start Shopping</Link>
            </Button>
          </div>
        ) : (
          <div className="space-y-8">
            {orders.map((order) => (
              <div key={order.id} className="border border-border bg-card p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                  <p className="text-sm text-muted-foreground uppercase tracking-wider mb-2">
                    Order #{order.id}
                  </p>
                  <p className="font-serif text-2xl mb-1">{formatPrice(order.total)}</p>
                  <div className="flex items-center gap-3 text-sm text-muted-foreground mt-2">
                    <span>{new Date(order.created_at).toLocaleDateString()}</span>
                    <span className="w-1 h-1 rounded-full bg-border" />
                    <span className="capitalize">{order.status}</span>
                    <span className="w-1 h-1 rounded-full bg-border" />
                    <span>{order.items.length} item{order.items.length !== 1 ? 's' : ''}</span>
                  </div>
                </div>
                
                {/* Preview images */}
                <div className="flex -space-x-4">
                  {order.items.slice(0, 3).map((item, i) => (
                    <div key={item.id} className={`w-16 h-16 rounded-full border-2 border-card overflow-hidden bg-secondary z-[${3-i}]`}>
                      <img src={item.product_image || "https://images.unsplash.com/photo-1572635196237-14b3f281503f?auto=format&fit=crop&w=200&q=80"} alt={item.product_name} className="w-full h-full object-cover" />
                    </div>
                  ))}
                  {order.items.length > 3 && (
                    <div className="w-16 h-16 rounded-full border-2 border-card bg-secondary flex items-center justify-center text-sm font-medium z-0">
                      +{order.items.length - 3}
                    </div>
                  )}
                </div>

                <Button variant="outline" className="rounded-none shrink-0" asChild>
                  <Link href={`/orders/${order.id}`}>View Details <ArrowRight size={16} className="ml-2" /></Link>
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </PageLayout>
  );
}
