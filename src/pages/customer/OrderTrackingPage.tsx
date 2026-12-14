import { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { Check, ClipboardList, Coffee, BellRing, PartyPopper, XCircle, Search, Bike, CreditCard, CalendarClock, Undo2 } from 'lucide-react';
import { toast } from 'sonner';
import { useStore, useCurrentCustomer } from '../../store';
import type { Order, OrderStatus } from '../../types';
import { describeCustomizations, money } from '../../lib/pricing';
import { PAYMENT_LABEL, STATUS_LABEL, statusLabel } from '../../lib/orders';
import PaymentModal from '../../components/PaymentModal';
import Stars from '../../components/Stars';

const stepsFor = (o: Order): { status: OrderStatus; label: string; icon: typeof Check }[] => [
  { status: 'confirmed', label: 'Order received', icon: ClipboardList },
  { status: 'preparing', label: 'Being prepared', icon: Coffee },
  { status: 'ready', label: o.type === 'delivery' ? 'Ready' : o.type === 'dine-in' ? 'Ready to serve' : 'Ready for pick-up', icon: BellRing },
  ...(o.type === 'delivery' ? [{ status: 'out-for-delivery' as const, label: 'Out for delivery', icon: Bike }] : []),
  { status: 'completed', label: 'Completed', icon: PartyPopper },
];

const READY_COPY: Record<Order['type'], string> = {
  takeaway: 'Your order is ready for pick-up at the counter.',
  'dine-in': 'Your order is on its way to your table.',
  delivery: 'Your order is packed and waiting for the rider.',
};

function TrackLookup() {
  const { orders, lastOrderId } = useStore();
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [notFound, setNotFound] = useState(false);
  const last = orders.find((o) => o.id === lastOrderId);

  const lookup = (e: React.FormEvent) => {
    e.preventDefault();
    const c = code.trim().toUpperCase();
    const match = orders.find((o) => o.orderNumber.toUpperCase() === c || o.id.toUpperCase() === c);
    if (match) navigate(`/track/${match.id}`);
    else setNotFound(true);
  };

  return (
    <div className="container mx-auto px-4 py-16 max-w-xl">
      <h1 className="font-display text-4xl font-black text-espresso mb-2 text-center">Track your order</h1>
      <p className="text-gray-600 text-center mb-8">Enter the order number from your confirmation.</p>
      <form onSubmit={lookup} className="flex gap-2 mb-3">
        <input
          value={code}
          onChange={(e) => { setCode(e.target.value); setNotFound(false); }}
          placeholder="e.g. BB-123456"
          className="flex-1 p-3 border border-gray-200 rounded-full px-5 focus:outline-none focus:ring-2 focus:ring-caramel"
        />
        <button className="bg-espresso text-cream px-6 rounded-full font-semibold flex items-center gap-2 hover:bg-coffee">
          <Search className="w-4 h-4" /> Track
        </button>
      </form>
      {notFound && <p className="text-red-600 text-sm text-center">We couldn’t find that order number.</p>}
      {last && (
        <Link to={`/track/${last.id}`} className="mt-8 block bg-white rounded-2xl shadow-md p-5 hover:shadow-lg transition-shadow">
          <p className="text-xs uppercase tracking-widest text-gray-500 mb-1">Your latest order</p>
          <div className="flex items-center justify-between">
            <span className="font-bold text-espresso">{last.orderNumber}</span>
            <span className="text-caramel font-semibold">{statusLabel(last)}</span>
          </div>
        </Link>
      )}
    </div>
  );
}

function ReviewForm({ order }: { order: Order }) {
  const addReview = useStore((s) => s.addReview);
  const customer = useCurrentCustomer();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    addReview({
      id: crypto.randomUUID(),
      orderId: order.id,
      customerId: customer?.id ?? order.customerId,
      customerName: customer?.firstName ?? order.customerName?.split(' ')[0] ?? 'Guest',
      rating,
      comment: comment.trim(),
      productIds: [...new Set(order.items.map((i) => i.productId))],
      createdAt: new Date().toISOString(),
    });
    toast.success('Thanks for your review!');
  };

  return (
    <form onSubmit={submit} className="bg-white rounded-2xl shadow-md p-6 mb-6">
      <h2 className="text-xl font-bold mb-1">How was everything?</h2>
      <p className="text-sm text-gray-600 mb-3">Rate your order to help us improve.</p>
      <Stars value={rating} onChange={setRating} size="w-8 h-8" />
      <textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        rows={3}
        placeholder="Tell us more (optional)"
        className="w-full mt-3 p-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-caramel"
      />
      <button className="mt-3 bg-espresso text-cream px-6 py-2.5 rounded-full font-semibold hover:bg-coffee">Submit review</button>
    </form>
  );
}

export default function OrderTrackingPage() {
  const { orderId } = useParams();
  const { orders, reviews } = useStore();
  const [paying, setPaying] = useState(false);

  if (!orderId) return <TrackLookup />;

  const order = orders.find((o) => o.id === orderId);
  if (!order) {
    return (
      <div className="container mx-auto px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-espresso mb-4">Order not found</h1>
        <Link to="/track" className="text-caramel font-semibold hover:underline">Look up another order</Link>
      </div>
    );
  }

  const steps = stepsFor(order);
  const ended = order.status === 'cancelled' || order.status === 'refunded';
  const current = steps.findIndex((s) => s.status === order.status);
  const review = reviews.find((r) => r.orderId === order.id);

  return (
    <div className="container mx-auto px-4 py-10 max-w-2xl">
      <div className="text-center mb-8">
        <p className="text-sm uppercase tracking-widest text-gray-500 mb-1">Order</p>
        <h1 className="font-display text-4xl font-black text-espresso mb-1">{order.orderNumber}</h1>
        <p className="text-gray-600">
          {order.customerName && `Thanks, ${order.customerName.split(' ')[0]}! `}
          {order.type === 'dine-in' && order.tableNumber ? `Table ${order.tableNumber}` : order.type === 'delivery' ? 'Delivery' : 'Pick-up'}
        </p>
        {order.scheduledFor && (
          <p className="inline-flex items-center gap-2 mt-2 text-sm bg-caramel/10 rounded-full px-3 py-1">
            <CalendarClock className="w-4 h-4 text-caramel" /> Scheduled for {format(new Date(order.scheduledFor), 'EEE, MMM d · h:mm a')}
          </p>
        )}
      </div>

      {order.status === 'pending' && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-2xl p-5 mb-6 flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex-1">
            <p className="font-bold text-yellow-900">{STATUS_LABEL.pending}</p>
            <p className="text-sm text-yellow-900/80">We’ll start preparing as soon as your payment is verified.</p>
          </div>
          <button onClick={() => setPaying(true)} className="bg-caramel text-white px-5 py-2.5 rounded-full font-bold flex items-center gap-2 justify-center">
            <CreditCard className="w-4 h-4" /> Pay now
          </button>
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-md p-6 mb-6">
        {ended ? (
          <div className="flex items-center gap-3 text-red-600">
            {order.status === 'refunded' ? <Undo2 className="w-8 h-8" /> : <XCircle className="w-8 h-8" />}
            <p className="font-semibold">
              {order.status === 'refunded'
                ? `This order was refunded${order.refundReason ? ` (${order.refundReason})` : ''}.`
                : 'This order was cancelled. Please contact us if this is unexpected.'}
            </p>
          </div>
        ) : (
          <>
            <ol className={`grid gap-2 mb-6 ${steps.length === 5 ? 'grid-cols-5' : 'grid-cols-4'}`}>
              {steps.map((s, i) => {
                const Icon = s.icon;
                const done = i < current;
                const active = i === current;
                return (
                  <li key={s.status} className="flex flex-col items-center text-center relative">
                    {i > 0 && (
                      <span className={`absolute top-6 right-1/2 w-full h-1 -z-0 ${i <= current ? 'bg-caramel' : 'bg-gray-200'}`} />
                    )}
                    <span
                      className={`relative z-10 w-12 h-12 rounded-full flex items-center justify-center mb-2 transition-colors ${
                        done ? 'bg-caramel text-white' : active ? 'bg-espresso text-cream ring-4 ring-caramel/30' : 'bg-gray-100 text-gray-400'
                      }`}
                    >
                      {done ? <Check className="w-5 h-5" /> : <Icon className={`w-5 h-5 ${active ? 'animate-pulse' : ''}`} />}
                    </span>
                    <span className={`text-xs md:text-sm font-medium ${i <= current ? 'text-espresso' : 'text-gray-400'}`}>{s.label}</span>
                  </li>
                );
              })}
            </ol>
            <p className="text-center text-gray-700">
              {order.status === 'pending' && 'Waiting for payment.'}
              {order.status === 'confirmed' && (order.scheduledFor ? 'We’ll start on it shortly before your scheduled time.' : 'We’ve received your order and will start on it shortly.')}
              {order.status === 'preparing' && 'Our baristas and kitchen are working on your order.'}
              {order.status === 'ready' && READY_COPY[order.type]}
              {order.status === 'out-for-delivery' && 'Your rider is on the way!'}
              {order.status === 'completed' && 'Enjoy! Thanks for choosing brew&bite.'}
            </p>
            <p className="text-center text-xs text-gray-400 mt-2">This page updates automatically — we’ll notify you when your order changes.</p>
          </>
        )}
      </div>

      {order.status === 'completed' && !order.reviewed && <ReviewForm order={order} />}
      {review && (
        <div className="bg-white rounded-2xl shadow-md p-6 mb-6">
          <p className="text-sm text-gray-500 mb-1">Your review</p>
          <Stars value={review.rating} />
          {review.comment && <p className="mt-2 text-gray-700">{review.comment}</p>}
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-md p-6 mb-6">
        <h2 className="text-xl font-bold mb-4">Order details</h2>
        <div className="space-y-3 mb-4">
          {order.items.map((item) => {
            const details = describeCustomizations(item.customizations);
            return (
              <div key={item.id} className="flex justify-between gap-3">
                <div>
                  <p>{item.quantity}× {item.productName}</p>
                  {details && <p className="text-xs text-gray-500">{details}</p>}
                </div>
                <span className="shrink-0">{money(item.price * item.quantity)}</span>
              </div>
            );
          })}
        </div>
        <div className="border-t pt-4 space-y-2">
          <div className="flex justify-between text-gray-600"><span>Subtotal</span><span>{money(order.subtotal)}</span></div>
          {order.discount > 0 && (
            <div className="flex justify-between text-gray-600"><span>Discounts{order.promoLabel ? ` (${order.promoLabel})` : ''}</span><span>−{money(order.discount)}</span></div>
          )}
          {!!order.deliveryFee && <div className="flex justify-between text-gray-600"><span>Delivery fee</span><span>{money(order.deliveryFee)}</span></div>}
          <div className="flex justify-between text-gray-500 text-sm"><span>VAT included</span><span>{money(order.tax)}</span></div>
          <div className="flex justify-between font-bold text-lg text-espresso"><span>Total</span><span>{money(order.total)}</span></div>
          <p className="text-sm text-gray-500">
            Payment: {(order.payments ?? []).map((p) => `${PAYMENT_LABEL[p.method]} ${money(p.amount)}`).join(' + ') || PAYMENT_LABEL[order.paymentMethod]}
            {' · '}
            {order.paymentStatus === 'paid' ? 'Paid' : order.paymentStatus === 'refunded' ? 'Refunded' : order.status === 'pending' ? 'Awaiting payment' : 'Pay on pick-up/delivery'}
          </p>
          {!!order.pointsEarned && <p className="text-sm text-green-700">+{order.pointsEarned} loyalty points earned</p>}
        </div>
      </div>

      <div className="text-center">
        <Link to="/menu" className="inline-block bg-espresso text-cream px-8 py-3 rounded-full font-semibold hover:bg-coffee">Order again</Link>
      </div>

      {paying && <PaymentModal order={order} open onClose={() => setPaying(false)} onPaid={() => toast.success('Payment verified!')} />}
    </div>
  );
}
