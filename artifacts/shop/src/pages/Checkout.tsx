import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { useGetCart, useCreateOrder, getGetCartQueryKey } from "@workspace/api-client-react";
import { useSession } from "@/context/SessionContext";
import { useProcessPayment } from "@/hooks/use-shop";
import { useQueryClient } from "@tanstack/react-query";
import { formatPrice } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/use-toast";
import { CheckCircle2, ChevronLeft, CreditCard, Wallet, Smartphone, Building2, Package } from "lucide-react";

export default function Checkout() {
  const sessionId = useSession();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const { data: cart, isLoading: cartLoading } = useGetCart(
    { session_id: sessionId },
    { query: { enabled: !!sessionId, queryKey: getGetCartQueryKey({ session_id: sessionId }) } }
  );

  const createOrder = useCreateOrder();
  const processPayment = useProcessPayment();

  // Wizard State
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [createdOrder, setCreatedOrder] = useState<any>(null);
  const [paymentResult, setPaymentResult] = useState<any>(null);

  // Form State
  const [shipping, setShipping] = useState({
    name: "", email: "", phone: "", address: "", city: "", state: "", postal_code: "", country: "US"
  });

  const [paymentMethod, setPaymentMethod] = useState("card");
  const [cardDetails, setCardDetails] = useState({ number: "", expiry: "", cvv: "", name: "" });
  const [upiId, setUpiId] = useState("");
  const [bankCode, setBankCode] = useState("");

  const subtotal = cart?.total || 0;
  const shippingCost = subtotal > 75 ? 0 : 9.99;
  const total = subtotal + (cart?.items?.length ? shippingCost : 0);

  // Auto-format card number
  const handleCardNumber = (e: React.ChangeEvent<HTMLInputElement>) => {
    let value = e.target.value.replace(/\D/g, "");
    if (value.length > 16) value = value.slice(0, 16);
    const formatted = value.replace(/(\d{4})/g, "$1 ").trim();
    setCardDetails(prev => ({ ...prev, number: formatted }));
  };

  const submitShipping = (e: React.FormEvent) => {
    e.preventDefault();
    if (!shipping.name || !shipping.address || !shipping.city || !shipping.postal_code) {
      toast({ title: "Missing fields", description: "Please fill out all required shipping fields.", variant: "destructive" });
      return;
    }
    setStep(2);
  };

  const submitPayment = async () => {
    try {
      // 1. Create Order
      const order = await createOrder.mutateAsync({
        data: {
          session_id: sessionId,
          shipping_name: shipping.name,
          shipping_address: shipping.address,
          shipping_city: shipping.city,
          shipping_postal_code: shipping.postal_code,
          shipping_country: shipping.country,
        }
      });

      // 2. Process Payment
      const paymentData = {
        order_id: order.id,
        payment_method: paymentMethod,
        amount: total,
        ...(paymentMethod === 'card' && { card_number: cardDetails.number.replace(/\s/g, ''), expiry: cardDetails.expiry, cvv: cardDetails.cvv, name_on_card: cardDetails.name }),
        ...(paymentMethod === 'upi' && { upi_id: upiId }),
        ...(paymentMethod === 'netbanking' && { bank_code: bankCode })
      };

      const result = await processPayment.mutateAsync(paymentData);
      
      // 3. Clear cart & show success
      queryClient.invalidateQueries({ queryKey: getGetCartQueryKey({ session_id: sessionId }) });
      setCreatedOrder(order);
      setPaymentResult(result);
      setStep(3);
      window.scrollTo(0, 0);

    } catch (err: any) {
      toast({ title: "Checkout Failed", description: err.message || "An error occurred during checkout.", variant: "destructive" });
    }
  };

  useEffect(() => {
    if (!cartLoading && !cart?.items?.length && step !== 3) {
      setLocation('/cart');
    }
  }, [cartLoading, cart, step, setLocation]);

  if (cartLoading) return null;
  if (!cart?.items?.length && step !== 3) return null;

  return (
    <div className="min-h-screen bg-secondary/10 flex flex-col">
      {/* Minimal Header */}
      <header className="bg-background border-b border-border py-6 text-center shrink-0">
        <Link href="/" className="font-serif text-3xl tracking-widest font-bold">LUXE MARKET</Link>
      </header>

      <main className="flex-1 container mx-auto px-4 py-8 max-w-6xl">
        
        {step !== 3 ? (
          <div className="flex flex-col lg:flex-row gap-12">
            
            {/* Left Column: Form */}
            <div className="flex-1 max-w-3xl">
              
              {/* Stepper */}
              <div className="flex items-center mb-10 text-sm font-medium uppercase tracking-widest">
                <button onClick={() => setStep(1)} className={`flex items-center gap-2 ${step === 1 ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'}`}>
                  <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${step === 1 ? 'bg-foreground text-background' : 'bg-secondary'}`}>1</span>
                  Shipping
                </button>
                <div className="h-px bg-border flex-1 mx-4"></div>
                <div className={`flex items-center gap-2 ${step === 2 ? 'text-foreground' : 'text-muted-foreground'}`}>
                  <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${step === 2 ? 'bg-foreground text-background' : 'bg-secondary'}`}>2</span>
                  Payment
                </div>
              </div>

              <div className="bg-background border border-border p-6 md:p-10">
                {step === 1 && (
                  <form onSubmit={submitShipping} className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-500">
                    <div>
                      <h2 className="font-serif text-2xl mb-6">Contact Information</h2>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label>Email Address</Label>
                          <Input required type="email" value={shipping.email} onChange={e => setShipping(prev => ({...prev, email: e.target.value}))} className="rounded-none bg-secondary/30" />
                        </div>
                        <div className="space-y-2">
                          <Label>Phone Number</Label>
                          <Input required type="tel" value={shipping.phone} onChange={e => setShipping(prev => ({...prev, phone: e.target.value}))} className="rounded-none bg-secondary/30" />
                        </div>
                      </div>
                    </div>

                    <div className="pt-6 border-t border-border">
                      <h2 className="font-serif text-2xl mb-6">Shipping Address</h2>
                      <div className="space-y-4">
                        <div className="space-y-2">
                          <Label>Full Name</Label>
                          <Input required value={shipping.name} onChange={e => setShipping(prev => ({...prev, name: e.target.value}))} className="rounded-none bg-secondary/30" />
                        </div>
                        <div className="space-y-2">
                          <Label>Address</Label>
                          <Input required value={shipping.address} onChange={e => setShipping(prev => ({...prev, address: e.target.value}))} className="rounded-none bg-secondary/30" />
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                          <div className="space-y-2 col-span-2">
                            <Label>City</Label>
                            <Input required value={shipping.city} onChange={e => setShipping(prev => ({...prev, city: e.target.value}))} className="rounded-none bg-secondary/30" />
                          </div>
                          <div className="space-y-2">
                            <Label>State/Province</Label>
                            <Input value={shipping.state} onChange={e => setShipping(prev => ({...prev, state: e.target.value}))} className="rounded-none bg-secondary/30" />
                          </div>
                          <div className="space-y-2">
                            <Label>Postal Code</Label>
                            <Input required value={shipping.postal_code} onChange={e => setShipping(prev => ({...prev, postal_code: e.target.value}))} className="rounded-none bg-secondary/30" />
                          </div>
                        </div>
                        <div className="space-y-2">
                          <Label>Country</Label>
                          <select required value={shipping.country} onChange={e => setShipping(prev => ({...prev, country: e.target.value}))} className="flex h-10 w-full rounded-none border border-input bg-secondary/30 px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
                            <option value="US">United States</option>
                            <option value="CA">Canada</option>
                            <option value="GB">United Kingdom</option>
                            <option value="AU">Australia</option>
                            <option value="IN">India</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    <div className="pt-6 flex justify-between items-center">
                      <Link href="/cart" className="flex items-center text-sm font-medium text-muted-foreground hover:text-foreground">
                        <ChevronLeft size={16} className="mr-1" /> Return to cart
                      </Link>
                      <Button type="submit" size="lg" className="rounded-none px-10">Continue to Payment</Button>
                    </div>
                  </form>
                )}

                {step === 2 && (
                  <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-500">
                    <div className="border border-border divide-y divide-border rounded-sm bg-secondary/10">
                      <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between text-sm">
                        <div className="flex gap-4">
                          <span className="text-muted-foreground w-16">Contact</span>
                          <span className="font-medium">{shipping.email}</span>
                        </div>
                        <button onClick={() => setStep(1)} className="text-primary hover:underline mt-2 sm:mt-0 text-xs uppercase tracking-widest font-medium">Change</button>
                      </div>
                      <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between text-sm">
                        <div className="flex gap-4">
                          <span className="text-muted-foreground w-16">Ship to</span>
                          <span className="font-medium truncate pr-4">{shipping.address}, {shipping.city}, {shipping.postal_code}</span>
                        </div>
                        <button onClick={() => setStep(1)} className="text-primary hover:underline mt-2 sm:mt-0 text-xs uppercase tracking-widest font-medium">Change</button>
                      </div>
                    </div>

                    <div>
                      <h2 className="font-serif text-2xl mb-2">Payment</h2>
                      <p className="text-sm text-muted-foreground mb-6">All transactions are secure and encrypted.</p>

                      <Tabs value={paymentMethod} onValueChange={setPaymentMethod} className="w-full">
                        <TabsList className="w-full grid grid-cols-2 md:grid-cols-4 h-auto p-1 bg-secondary/30 rounded-none mb-6">
                          <TabsTrigger value="card" className="rounded-none py-3 data-[state=active]:bg-background data-[state=active]:shadow-sm flex flex-col gap-2">
                            <CreditCard size={20} /> <span className="text-xs uppercase tracking-wider">Card</span>
                          </TabsTrigger>
                          <TabsTrigger value="upi" className="rounded-none py-3 data-[state=active]:bg-background data-[state=active]:shadow-sm flex flex-col gap-2">
                            <Smartphone size={20} /> <span className="text-xs uppercase tracking-wider">UPI</span>
                          </TabsTrigger>
                          <TabsTrigger value="netbanking" className="rounded-none py-3 data-[state=active]:bg-background data-[state=active]:shadow-sm flex flex-col gap-2">
                            <Building2 size={20} /> <span className="text-xs uppercase tracking-wider">Bank</span>
                          </TabsTrigger>
                          <TabsTrigger value="cod" className="rounded-none py-3 data-[state=active]:bg-background data-[state=active]:shadow-sm flex flex-col gap-2">
                            <Package size={20} /> <span className="text-xs uppercase tracking-wider">COD</span>
                          </TabsTrigger>
                        </TabsList>

                        <div className="border border-border p-6 bg-secondary/10 min-h-[280px]">
                          <TabsContent value="card" className="mt-0 space-y-4">
                            <div className="space-y-2">
                              <Label>Card Number</Label>
                              <div className="relative">
                                <Input placeholder="0000 0000 0000 0000" value={cardDetails.number} onChange={handleCardNumber} className="rounded-none bg-background pr-10 tracking-widest font-mono text-sm" />
                                <CreditCard className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
                              </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                              <div className="space-y-2">
                                <Label>Expiration (MM/YY)</Label>
                                <Input placeholder="MM/YY" maxLength={5} value={cardDetails.expiry} onChange={e => {
                                  let val = e.target.value.replace(/\D/g, "");
                                  if (val.length >= 2) val = val.substring(0,2) + "/" + val.substring(2,4);
                                  setCardDetails(prev => ({...prev, expiry: val}));
                                }} className="rounded-none bg-background font-mono text-sm" />
                              </div>
                              <div className="space-y-2">
                                <Label>Security Code (CVV)</Label>
                                <Input type="password" placeholder="123" maxLength={4} value={cardDetails.cvv} onChange={e => setCardDetails(prev => ({...prev, cvv: e.target.value.replace(/\D/g, "")}))} className="rounded-none bg-background font-mono text-sm" />
                              </div>
                            </div>
                            <div className="space-y-2 pt-2">
                              <Label>Name on Card</Label>
                              <Input placeholder="JOHN DOE" value={cardDetails.name} onChange={e => setCardDetails(prev => ({...prev, name: e.target.value.toUpperCase()}))} className="rounded-none bg-background font-medium" />
                            </div>
                          </TabsContent>

                          <TabsContent value="upi" className="mt-0 flex flex-col items-center justify-center h-full space-y-6 pt-4">
                            <div className="w-full space-y-2 max-w-sm">
                              <Label>Enter UPI ID</Label>
                              <Input placeholder="username@bank" value={upiId} onChange={e => setUpiId(e.target.value)} className="rounded-none bg-background" />
                            </div>
                            <div className="text-center text-sm text-muted-foreground">OR</div>
                            <div className="text-center">
                              <img src="https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=upi://pay?pa=luxemarket@bank&pn=LuxeMarket&am=100.00" alt="UPI QR Code" className="mx-auto w-32 h-32 border border-border p-2 bg-white" />
                              <p className="text-xs text-muted-foreground mt-3">Scan with any UPI app</p>
                            </div>
                          </TabsContent>

                          <TabsContent value="netbanking" className="mt-0 space-y-6 pt-4">
                            <div className="space-y-2">
                              <Label>Select Bank</Label>
                              <select value={bankCode} onChange={e => setBankCode(e.target.value)} className="flex h-12 w-full rounded-none border border-input bg-background px-3 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
                                <option value="" disabled>Choose your bank</option>
                                <option value="sbi">State Bank of India</option>
                                <option value="hdfc">HDFC Bank</option>
                                <option value="icici">ICICI Bank</option>
                                <option value="axis">Axis Bank</option>
                                <option value="kotak">Kotak Mahindra</option>
                                <option value="yes">Yes Bank</option>
                              </select>
                            </div>
                            <p className="text-xs text-muted-foreground text-center pt-8">You will be redirected to your bank's secure portal to complete the payment.</p>
                          </TabsContent>

                          <TabsContent value="cod" className="mt-0 h-full flex flex-col items-center justify-center text-center space-y-4 pt-12">
                            <Package size={48} className="text-primary mb-2 opacity-80" />
                            <div>
                              <h3 className="font-medium text-lg">Cash on Delivery</h3>
                              <p className="text-muted-foreground text-sm max-w-xs mx-auto mt-2">Pay securely with cash or UPI when your order is delivered to your doorstep.</p>
                            </div>
                          </TabsContent>
                        </div>
                      </Tabs>
                    </div>

                    <div className="pt-6 flex justify-between items-center border-t border-border">
                      <button type="button" onClick={() => setStep(1)} className="flex items-center text-sm font-medium text-muted-foreground hover:text-foreground">
                        <ChevronLeft size={16} className="mr-1" /> Back to shipping
                      </button>
                      <Button onClick={submitPayment} size="lg" className="rounded-none px-10" disabled={createOrder.isPending || processPayment.isPending}>
                        {(createOrder.isPending || processPayment.isPending) ? "Processing..." : `Pay ${formatPrice(total)}`}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Order Summary Sidebar */}
            <div className="w-full lg:w-[400px] shrink-0">
              <div className="bg-background border border-border p-6 sticky top-6">
                <h3 className="font-serif text-xl mb-6">Order Summary</h3>
                
                <div className="space-y-4 mb-6 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                  {cart?.items.map((item) => (
                    <div key={item.id} className="flex gap-4">
                      <div className="relative w-16 h-20 shrink-0 bg-secondary/50 border border-border">
                        <img src={item.product?.image_url} alt="" className="w-full h-full object-cover" />
                        <span className="absolute -top-2 -right-2 w-5 h-5 bg-foreground text-background text-[10px] rounded-full flex items-center justify-center font-bold">
                          {item.quantity}
                        </span>
                      </div>
                      <div className="flex-1 min-w-0 py-1">
                        <p className="font-medium text-sm truncate">{item.product?.name}</p>
                        <p className="text-xs text-muted-foreground uppercase">{item.product?.brand}</p>
                      </div>
                      <div className="font-medium text-sm py-1">
                        {formatPrice(item.price * item.quantity)}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="space-y-3 text-sm py-6 border-t border-b border-border mb-6">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span>{formatPrice(subtotal)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Shipping</span>
                    <span>{shippingCost === 0 ? 'Free' : formatPrice(shippingCost)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Taxes</span>
                    <span>Calculated at next step</span>
                  </div>
                </div>

                <div className="flex justify-between items-end">
                  <span className="font-serif text-lg">Total</span>
                  <div className="text-right">
                    <span className="text-xs text-muted-foreground mr-2">USD</span>
                    <span className="font-serif text-2xl">{formatPrice(total)}</span>
                  </div>
                </div>
              </div>
            </div>
            
          </div>
        ) : (
          /* Step 3: Success Screen */
          <div className="max-w-2xl mx-auto py-12 animate-in zoom-in-95 duration-500">
            <div className="bg-background border border-border p-8 md:p-12 text-center shadow-sm">
              <div className="w-20 h-20 bg-green-50 rounded-full flex items-center justify-center mx-auto mb-6">
                <CheckCircle2 size={40} className="text-green-600" />
              </div>
              <h1 className="font-serif text-4xl mb-2">Order Confirmed!</h1>
              <p className="text-muted-foreground mb-8">Thank you for your purchase. We've received your order and will begin processing it right away.</p>
              
              <div className="bg-secondary/30 border border-border p-6 mb-8 text-left space-y-4 rounded-sm">
                <div className="flex justify-between items-center border-b border-border/50 pb-4">
                  <span className="text-muted-foreground text-sm uppercase tracking-widest">Order Number</span>
                  <span className="font-mono font-medium text-lg">#{createdOrder?.id || '10294'}</span>
                </div>
                <div className="flex justify-between items-center border-b border-border/50 pb-4">
                  <span className="text-muted-foreground text-sm uppercase tracking-widest">Tracking Number</span>
                  <span className="font-mono font-medium text-primary">{paymentResult?.tracking_number || 'TRK9302817X'}</span>
                </div>
                <div className="flex justify-between items-center pb-2">
                  <span className="text-muted-foreground text-sm uppercase tracking-widest">Estimated Delivery</span>
                  <span className="font-medium">
                    {new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                  </span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Button asChild size="lg" className="rounded-none px-8">
                  <Link href={`/orders/${createdOrder?.id || 1}`}>Track Order</Link>
                </Button>
                <Button asChild variant="outline" size="lg" className="rounded-none px-8">
                  <Link href="/products">Continue Shopping</Link>
                </Button>
              </div>
            </div>
          </div>
        )}

      </main>
    </div>
  );
}
