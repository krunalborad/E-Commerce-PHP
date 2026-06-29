import { Link } from "wouter";
import { formatPrice } from "@/lib/utils";
import type { Product } from "@workspace/api-client-react";
import { motion } from "framer-motion";

interface ProductCardProps {
  product: Product;
  priority?: boolean;
}

export function ProductCard({ product, priority = false }: ProductCardProps) {
  // Use generated image url or fallback
  const imageUrl = product.image_url || `https://images.unsplash.com/photo-1572635196237-14b3f281503f?auto=format&fit=crop&w=800&q=80`;

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-50px" }}
      transition={{ duration: 0.5, ease: "easeOut" }}
      className="group flex flex-col gap-3"
    >
      <Link href={`/products/${product.id}`} className="block relative aspect-[3/4] overflow-hidden bg-secondary/50">
        <motion.img 
          src={imageUrl} 
          alt={product.name}
          className="object-cover w-full h-full transition-transform duration-700 ease-out group-hover:scale-105"
          loading={priority ? "eager" : "lazy"}
        />
        {product.stock <= 0 && (
          <div className="absolute top-3 left-3 bg-background px-2 py-1 text-xs font-medium uppercase tracking-wider">
            Sold Out
          </div>
        )}
      </Link>
      
      <div className="flex flex-col gap-1">
        {product.category?.name && (
          <span className="text-xs text-muted-foreground tracking-widest uppercase">
            {product.category.name}
          </span>
        )}
        <div className="flex justify-between items-start gap-4">
          <Link href={`/products/${product.id}`} className="font-serif text-lg leading-tight hover:underline underline-offset-4 decoration-1">
            {product.name}
          </Link>
          <span className="font-medium whitespace-nowrap">{formatPrice(product.price)}</span>
        </div>
      </div>
    </motion.div>
  );
}
