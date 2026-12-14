import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { format, addMinutes } from 'date-fns';
import { Gift, Star, CalendarClock, QrCode } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '../../store';
import type { Order, Payment, PaymentMethod } from '../../types';
import { money, round2 } from '../../lib/pricing';
import { ONLINE_METHODS, PAYMENT_LABEL, orderNumber } from '../../lib/orders';
import { isStoreOpen } from '../../lib/hours';
import { useCartPricing } from '../../hooks/useCartPricing';
import { OrderSummaryLines, PromoCodeBox } from './CartPage';
import PaymentModal from '../../components/PaymentModal';

type OrderType = Order['type'];

function Err({ msg }: { msg?: string }) {
  return msg ? <p className="text-red-600 text-sm mt-1">{msg}</p> : null;
}

const PH_MOBILE = /^(09|\+639)\d{9}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function CheckoutPage() {
  const navigate = useNavigate();
  const { cart, tables, clearCart, createOrder, settings, giftCards, qrTable, setQrTable, cartPromoCode } = useStore();
  const [orderType, setOrderType] = useState<OrderType>(qrTable ? 'dine-in' : 'takeaway');
  const [paymentMethod, setPaymentMethod] = useState<Exclude<PaymentMethod, 'giftcard'>>('cash');
  const [pointsToRedeem, setPointsToRedeem] = useState(0);
  const pricing = useCartPricing({ pointsToRedeem, delivery: orderType === 'delivery' });
  const { customer, totals, promo } = pricing;
  const [info, setInfo] = useState({
    name: customer ? `${customer.firstName} ${customer.lastName}` : '',
    phone: customer?.phone ?? '',
    email: customer?.email ?? '',
    address: customer?.address ?? '',
    notes: '',
  });
  const [tableNumber, setTableNumber] = useState(qrTable ? String(qrTable) : '');
  const [when, setWhen] = useState<'asap' | 'later'>('asap');
  const [scheduledFor, setScheduledFor] = useState('');
  const [giftCode, setGiftCode] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [placed, setPlaced] = useState<Order | null>(null);

  const freeTables = tables.filter((t) => t.status === 'available' || t.number === qrTable);
  const open = isStoreOpen(settings);
  const card = giftCards.find((g) => g.code.toUpperCase() === giftCode.trim().toUpperCase());
  const giftAmount = card ? round2(Math.min(card.balance, totals.total)) : 0;
  const due = round2(totals.total - giftAmount);
  const methods = (Object.keys(settings.paymentMethods) as Array<keyof typeof settings.paymentMethods>).filter((m) => settings.paymentMethods[m]);
  const minSchedule = format(addMinutes(new Date(), 30), "yyyy-MM-dd'T'HH:mm");

  // After placing, the cart empties — don't bounce to the menu in that case
  if (cart.length === 0 && !placed) return <Navigate to="/menu" replace />;

  const validate = () => {
    const e: Record<string, string> = {};
    if (!info.name.trim()) e.name = 'Please enter your name';
    if (!PH_MOBILE.test(info.phone.replace(/[\s-]/g, ''))) e.phone = 'Enter a valid mobile number (e.g. 0917 123 4567)';
    if (info.email && !EMAIL.test(info.email)) e.email = 'Enter a valid email';
    if (orderType === 'dine-in' && !tableNumber) e.table = 'Please choose a table';
    if (orderType === 'delivery' && info.address.trim().length < 10) e.address = 'Please enter your full delivery address';
    if (when === 'later') {
      if (!scheduledFor || scheduledFor < minSchedule) e.schedule = 'Pick a time at least 30 minutes from now';
      else if (!isStoreOpen(settings, new Date(scheduledFor))) e.schedule = 'We’re closed at that time — check our hours';
    } else if (!open) e.schedule = 'We’re closed right now — schedule your order for later';
    if (giftCode && !card) e.gift = 'Gift card not found';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handlePlaceOrder = () => {
    if (!validate()) {
      toast.error('Please check the highlighted fields');
      return;
    }
    // Ask while we still have the click gesture, so status updates can notify
    if ('Notification' in window && Notification.permission === 'default') void Notification.requestPermission();
    const now = Date.now();
    const payments: Payment[] = [];
    if (giftAmount > 0) payments.push({ method: 'giftcard', amount: giftAmount, reference: card!.code });
    if (due > 0) payments.push({ method: paymentMethod, amount: due });
    const needsOnlinePayment = due > 0 && ONLINE_METHODS.includes(paymentMethod);
    const order: Order = {
      id: `ORD-${now}`,
      orderNumber: orderNumber('BB'),
      source: 'online',
      type: orderType,
      tableNumber: orderType === 'dine-in' ? Number(tableNumber) : undefined,
      customerId: customer?.id,
      customerName: info.name.trim(),
      customerPhone: info.phone.trim(),
      customerEmail: info.email.trim() || undefined,
      deliveryAddress: orderType === 'delivery' ? info.address.trim() : undefined,
      notes: info.notes.trim() || undefined,
      scheduledFor: when === 'later' ? new Date(scheduledFor).toISOString() : undefined,
      items: cart.map((item) => ({
        id: crypto.randomUUID(),
        productId: item.product.id,
        productName: item.product.name,
        quantity: item.quantity,
        price: item.unitPrice,
        customizations: item.customizations,
        station: item.product.station,
        status: 'pending' as const,
      })),
      subtotal: totals.subtotal,
      discount: totals.discount,
      discountType: promo.total > 0 ? 'voucher' : undefined,
      promoCode: promo.codeApplied ? cartPromoCode.toUpperCase() : undefined,
      promoLabel: promo.applied.map((a) => a.label).join(', ') || undefined,
      pointsRedeemed: pricing.points || undefined,
      deliveryFee: totals.deliveryFee || undefined,
      tax: totals.vat,
      total: totals.total,
      paymentMethod: payments.length > 1 ? 'split' : payments[0]?.method ?? 'cash',
      payments,
      // Cash is collected on pick-up/delivery; online methods wait for verification
      paymentStatus: due === 0 ? 'paid' : 'unpaid',
      status: needsOnlinePayment ? 'pending' : 'confirmed',
      createdAt: new Date(now).toISOString(),
      cashierId: 'online',
    };

    setPlaced(order);
    createOrder(order, { giftCardCode: card?.code });
    clearCart();
    if (qrTable) setQrTable(null);
    if (!needsOnlinePayment) {
      toast.success('Order placed! We’re on it.');
      navigate(`/track/${order.id}`, { replace: true });
    }
  };

  const field = (key: string) =>
    `w-full p-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-caramel ${errors[key] ? 'border-red-400' : 'border-gray-200'}`;
  const seg = (active: boolean) =>
    `px-4 py-3 rounded-xl font-medium border transition-colors ${active ? 'bg-espresso border-espresso text-cream' : 'bg-white border-gray-200 hover:border-caramel'}`;

  const orderTypes: { value: OrderType; label: string }[] = [
    { value: 'takeaway', label: 'Pick-up' },
    { value: 'dine-in', label: 'Dine-in' },
    ...(settings.deliveryEnabled ? [{ value: 'delivery' as const, label: 'Delivery' }] : []),
  ];

  return (
    <div className="container mx-auto px-4 py-10">
      <h1 className="font-display text-4xl font-black text-espresso mb-2">Checkout</h1>
      {!customer && (
        <p className="text-gray-600 mb-8">
          Checking out as a guest. <Link to="/account?next=/checkout" className="text-caramel font-semibold">Sign in or create an account</Link> to earn points.
        </p>
      )}
      {customer && <p className="text-gray-600 mb-8">Signed in as {customer.firstName} · {customer.loyaltyPoints} points</p>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <section className="bg-white rounded-2xl shadow-md p-6">
            <h2 className="text-xl font-bold mb-4">Your details</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <input type="text" autoComplete="name" placeholder="Full name *" value={info.name} onChange={(e) => setInfo({ ...info, name: e.target.value })} className={field('name')} />
                <Err msg={errors.name} />
              </div>
              <div>
                <input type="tel" autoComplete="tel" placeholder="Mobile number *" value={info.phone} onChange={(e) => setInfo({ ...info, phone: e.target.value })} className={field('phone')} />
                <Err msg={errors.phone} />
              </div>
              <div className="md:col-span-2">
                <input type="email" autoComplete="email" placeholder="Email (optional, for your receipt)" value={info.email} onChange={(e) => setInfo({ ...info, email: e.target.value })} className={field('email')} />
                <Err msg={errors.email} />
              </div>
            </div>
          </section>

          <section className="bg-white rounded-2xl shadow-md p-6">
            <h2 className="text-xl font-bold mb-4">How would you like it?</h2>
            {qrTable && (
              <p className="mb-4 flex items-center gap-2 text-sm bg-caramel/10 text-espresso rounded-xl px-3 py-2">
                <QrCode className="w-4 h-4 text-caramel" /> Ordering from Table {qrTable} via QR code
              </p>
            )}
            <div className={`grid gap-3 mb-4 ${orderTypes.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
              {orderTypes.map((t) => (
                <button key={t.value} type="button" onClick={() => setOrderType(t.value)} className={seg(orderType === t.value)}>
                  {t.label}
                </button>
              ))}
            </div>
            {orderType === 'dine-in' && (
              <div className="mb-4">
                <select value={tableNumber} onChange={(e) => setTableNumber(e.target.value)} className={field('table')}>
                  <option value="">{freeTables.length ? 'Choose your table' : 'No tables free right now'}</option>
                  {freeTables.map((t) => (
                    <option key={t.id} value={t.number}>Table {t.number} · seats {t.capacity}</option>
                  ))}
                </select>
                <Err msg={errors.table} />
              </div>
            )}
            {orderType === 'delivery' && (
              <div className="mb-4">
                <textarea rows={2} autoComplete="street-address" placeholder="Delivery address *" value={info.address} onChange={(e) => setInfo({ ...info, address: e.target.value })} className={field('address')} />
                <Err msg={errors.address} />
                <p className="text-xs text-gray-500 mt-1">
                  Delivery fee {money(settings.deliveryFee)} · free on orders over {money(settings.freeDeliveryMin)}
                </p>
              </div>
            )}

            <h3 className="font-semibold mb-2 flex items-center gap-2"><CalendarClock className="w-4 h-4 text-caramel" /> When</h3>
            <div className="grid grid-cols-2 gap-3 mb-3">
              <button type="button" onClick={() => setWhen('asap')} className={seg(when === 'asap')} disabled={!open}>
                As soon as possible
              </button>
              <button type="button" onClick={() => setWhen('later')} className={seg(when === 'later')}>
                Schedule for later
              </button>
            </div>
            {when === 'later' && (
              <input type="datetime-local" min={minSchedule} value={scheduledFor} onChange={(e) => setScheduledFor(e.target.value)} className={field('schedule')} />
            )}
            <Err msg={errors.schedule} />

            <textarea rows={2} placeholder="Notes for the barista or kitchen (optional)" value={info.notes} onChange={(e) => setInfo({ ...info, notes: e.target.value })} className={`${field('notes')} mt-4`} />
          </section>

          {customer && customer.loyaltyPoints > 0 && (
            <section className="bg-white rounded-2xl shadow-md p-6">
              <h2 className="text-xl font-bold mb-1 flex items-center gap-2"><Star className="w-5 h-5 text-caramel" /> Redeem points</h2>
              <p className="text-sm text-gray-600 mb-3">
                You have {customer.loyaltyPoints} points (1 point = {money(settings.pointValue)}). Use up to {pricing.maxPoints} on this order.
              </p>
              <div className="flex items-center gap-4">
                <input type="range" min={0} max={pricing.maxPoints} value={pricing.points} onChange={(e) => setPointsToRedeem(Number(e.target.value))} className="flex-1 accent-caramel" aria-label="Points to redeem" />
                <span className="w-24 text-right font-semibold">{pricing.points} pts</span>
              </div>
            </section>
          )}

          <section className="bg-white rounded-2xl shadow-md p-6">
            <h2 className="text-xl font-bold mb-4">Payment</h2>
            <div className="mb-4">
              <label className="text-sm font-medium flex items-center gap-2 mb-1"><Gift className="w-4 h-4 text-caramel" /> Gift card (optional)</label>
              <input value={giftCode} onChange={(e) => setGiftCode(e.target.value)} placeholder="GC-XXXX-XXXX" className={`${field('gift')} uppercase`} />
              {card && <p className="text-sm text-green-700 mt-1">Balance {money(card.balance)} · {money(giftAmount)} will be applied</p>}
              <Err msg={errors.gift} />
            </div>
            {due > 0 && (
              <>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {methods.map((m) => (
                    <button key={m} type="button" onClick={() => setPaymentMethod(m)} className={seg(paymentMethod === m)}>
                      {PAYMENT_LABEL[m]}
                    </button>
                  ))}
                </div>
                <p className="text-sm text-gray-500 mt-3">
                  {paymentMethod === 'cash'
                    ? 'Pay at the counter or upon delivery. Your order is marked pending collection.'
                    : 'You’ll complete payment securely right after placing the order.'}
                </p>
              </>
            )}
          </section>
        </div>

        <div className="lg:col-span-1">
          <div className="bg-white rounded-2xl shadow-md p-6 lg:sticky lg:top-24 space-y-4">
            <h2 className="text-xl font-bold">Order summary</h2>
            <div className="space-y-3 max-h-64 overflow-y-auto">
              {cart.map((item) => (
                <div key={item.id} className="flex justify-between gap-3 text-sm">
                  <span>{item.quantity}× {item.product.name}</span>
                  <span className="shrink-0">{money(item.totalPrice)}</span>
                </div>
              ))}
            </div>
            <PromoCodeBox />
            <div className="border-t pt-4">
              <OrderSummaryLines totals={totals} applied={promo.applied} />
              {giftAmount > 0 && (
                <div className="flex justify-between text-sm mt-2">
                  <span>Gift card</span>
                  <span>−{money(giftAmount)}</span>
                </div>
              )}
              {customer && <p className="text-xs text-gray-500 mt-2">You’ll earn about {Math.floor(totals.total / settings.pesosPerPoint)} points.</p>}
            </div>
            <button onClick={handlePlaceOrder} className="w-full bg-caramel hover:brightness-110 text-white py-3 rounded-full font-bold">
              Place order · {money(due)}
            </button>
          </div>
        </div>
      </div>

      {placed && (
        <PaymentModal
          order={placed}
          open
          onClose={() => navigate(`/track/${placed.id}`, { replace: true })}
          onPaid={() => toast.success('Payment verified! Your order is confirmed.')}
        />
      )}
    </div>
  );
}
