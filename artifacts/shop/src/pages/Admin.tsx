import { PageLayout } from "@/components/layout/PageLayout";
import { useGetStoreSummary } from "@workspace/api-client-react";
import { formatPrice } from "@/lib/utils";
import { Link } from "wouter";

export default function Admin() {
  const { data: summary, isLoading } = useGetStoreSummary();

  if (isLoading) return <PageLayout><div className="flex justify-center py-32"><div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" /></div></PageLayout>;

  if (!summary) return <PageLayout><div className="text-center py-32">Unable to load dashboard data.</div></PageLayout>;

  return (
    <PageLayout>
      <div className="container mx-auto px-4 py-12 lg:py-20 max-w-6xl">
        <h1 className="font-serif text-4xl mb-2">Store Overview</h1>
        <p className="text-muted-foreground mb-12">Monitor your store's performance and recent activity.</p>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-16">
          <div className="border border-border p-6 bg-card">
            <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-2">Total Revenue</h3>
            <p className="font-serif text-4xl">{formatPrice(summary.total_revenue)}</p>
          </div>
          <div className="border border-border p-6 bg-card">
            <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-2">Orders</h3>
            <p className="font-serif text-4xl">{summary.order_count}</p>
          </div>
          <div className="border border-border p-6 bg-card">
            <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-2">Products</h3>
            <p className="font-serif text-4xl">{summary.product_count}</p>
          </div>
          <div className="border border-border p-6 bg-card">
            <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-2">Categories</h3>
            <p className="font-serif text-4xl">{summary.category_count}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
          {/* Recent Orders */}
          <div className="lg:col-span-2">
            <h2 className="font-serif text-2xl mb-6 flex justify-between items-end">
              Recent Orders
              <span className="text-sm font-sans font-medium text-muted-foreground tracking-widest uppercase underline decoration-1 underline-offset-4 cursor-pointer">View All</span>
            </h2>
            <div className="border border-border overflow-hidden bg-card">
              <table className="w-full text-left text-sm">
                <thead className="bg-secondary/50 border-b border-border">
                  <tr>
                    <th className="p-4 font-medium uppercase tracking-wider text-muted-foreground">Order ID</th>
                    <th className="p-4 font-medium uppercase tracking-wider text-muted-foreground">Date</th>
                    <th className="p-4 font-medium uppercase tracking-wider text-muted-foreground">Customer</th>
                    <th className="p-4 font-medium uppercase tracking-wider text-muted-foreground">Status</th>
                    <th className="p-4 font-medium uppercase tracking-wider text-muted-foreground text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {summary.recent_orders.map((order) => (
                    <tr key={order.id} className="hover:bg-secondary/20 transition-colors">
                      <td className="p-4"><Link href={`/orders/${order.id}`} className="hover:underline">#{order.id}</Link></td>
                      <td className="p-4 text-muted-foreground">{new Date(order.created_at).toLocaleDateString()}</td>
                      <td className="p-4">{order.shipping_name || 'Guest'}</td>
                      <td className="p-4"><span className="capitalize inline-block px-2 py-1 bg-secondary text-xs">{order.status}</span></td>
                      <td className="p-4 text-right font-medium">{formatPrice(order.total)}</td>
                    </tr>
                  ))}
                  {summary.recent_orders.length === 0 && (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-muted-foreground">No recent orders found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Top Products */}
          <div className="lg:col-span-1">
            <h2 className="font-serif text-2xl mb-6">Top Products</h2>
            <div className="border border-border bg-card">
              <div className="divide-y divide-border">
                {summary.top_products.map((product) => (
                  <div key={product.id} className="p-4 flex gap-4 items-center">
                    <div className="w-12 h-16 bg-secondary shrink-0">
                      <img 
                        src={product.image_url || "https://images.unsplash.com/photo-1572635196237-14b3f281503f?auto=format&fit=crop&w=100&q=80"} 
                        alt={product.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <Link href={`/products/${product.id}`} className="font-medium truncate block hover:underline decoration-1 underline-offset-4">{product.name}</Link>
                      <p className="text-xs text-muted-foreground mt-1">Stock: {product.stock}</p>
                    </div>
                    <div className="font-medium text-sm">
                      {formatPrice(product.price)}
                    </div>
                  </div>
                ))}
                {summary.top_products.length === 0 && (
                  <div className="p-8 text-center text-muted-foreground">No products found.</div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </PageLayout>
  );
}
