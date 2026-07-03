import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/context/SessionContext';

// API base
const API_BASE = '/api';

// Wishlist Hooks
export function useGetWishlist() {
  const sessionId = useSession();
  return useQuery({
    queryKey: ['wishlist', sessionId],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/wishlist?session_id=${sessionId}`);
      if (!res.ok) throw new Error('Failed to fetch wishlist');
      return res.json();
    },
    enabled: !!sessionId,
  });
}

export function useAddToWishlist() {
  const sessionId = useSession();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (productId: number) => {
      const res = await fetch(`${API_BASE}/wishlist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_id: sessionId, product_id: productId }),
      });
      if (!res.ok) throw new Error('Failed to add to wishlist');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['wishlist', sessionId] });
    },
  });
}

export function useRemoveFromWishlist() {
  const sessionId = useSession();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (productId: number) => {
      const res = await fetch(`${API_BASE}/wishlist/${productId}?session_id=${sessionId}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to remove from wishlist');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['wishlist', sessionId] });
    },
  });
}

// Deals Hooks
export function useGetDeals() {
  return useQuery({
    queryKey: ['deals'],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/deals`);
      if (!res.ok) throw new Error('Failed to fetch deals');
      return res.json();
    },
  });
}

// Search Suggestions Hook
export function useSearchSuggestions(q: string) {
  return useQuery({
    queryKey: ['search-suggestions', q],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/products/search-suggestions?q=${encodeURIComponent(q)}`);
      if (!res.ok) throw new Error('Failed to fetch search suggestions');
      return res.json();
    },
    enabled: q.length > 1,
  });
}

// Coupons Hook
export function useValidateCoupon() {
  return useMutation({
    mutationFn: async (data: { code: string; subtotal: number }) => {
      const res = await fetch(`${API_BASE}/coupons/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || 'Failed to validate coupon');
      }
      return res.json();
    },
  });
}

// Payment Processing Hook
export function useProcessPayment() {
  return useMutation({
    mutationFn: async (data: any) => {
      const res = await fetch(`${API_BASE}/payment/process`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error('Payment processing failed');
      return res.json();
    },
  });
}

// Tracking Hook
export function useGetOrderTracking(orderId: number | string) {
  return useQuery({
    queryKey: ['order-tracking', orderId],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/orders/${orderId}/tracking`);
      if (!res.ok) throw new Error('Failed to fetch tracking info');
      return res.json();
    },
    enabled: !!orderId,
  });
}
