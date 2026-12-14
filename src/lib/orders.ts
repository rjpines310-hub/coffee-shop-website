import type { MembershipLevel, Order, OrderStatus, PaymentMethod, Settings } from '../types';

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: 'Pending Payment',
  confirmed: 'Confirmed',
  preparing: 'Preparing',
  ready: 'Ready for Pickup',
  'out-for-delivery': 'Out for Delivery',
  completed: 'Completed',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
};

export const STATUS_BADGE: Record<OrderStatus, string> = {
  pending: 'bg-yellow-100 text-yellow-800',
  confirmed: 'bg-sky-100 text-sky-800',
  preparing: 'bg-amber-100 text-amber-800',
  ready: 'bg-green-100 text-green-800',
  'out-for-delivery': 'bg-indigo-100 text-indigo-800',
  completed: 'bg-gray-100 text-gray-600',
  cancelled: 'bg-red-100 text-red-700',
  refunded: 'bg-purple-100 text-purple-700',
};

export const PAYMENT_LABEL: Record<PaymentMethod | 'split', string> = {
  cash: 'Cash',
  gcash: 'GCash',
  maya: 'Maya',
  card: 'Card',
  giftcard: 'Gift card',
  split: 'Split',
};

export const ONLINE_METHODS: PaymentMethod[] = ['gcash', 'maya', 'card'];

export const statusLabel = (o: Pick<Order, 'status' | 'type'>) =>
  o.status === 'ready' && o.type === 'dine-in' ? 'Ready to Serve' : o.status === 'ready' && o.type === 'delivery' ? 'Ready for Rider' : STATUS_LABEL[o.status];

export const FINAL_STATUSES: OrderStatus[] = ['completed', 'cancelled', 'refunded'];
export const isOpenOrder = (o: Order) => !FINAL_STATUSES.includes(o.status);
/** Counts towards sales: not cancelled and not refunded */
export const isSale = (o: Order) => o.status !== 'cancelled' && o.status !== 'refunded';
/** Visible to the kitchen: paid or pay-later, and released if scheduled */
export const inKitchen = (o: Order, now = Date.now()) =>
  ['confirmed', 'preparing', 'ready'].includes(o.status) && (!o.scheduledFor || new Date(o.scheduledFor).getTime() - now <= 15 * 60000);

export const orderTypeLabel = (o: Pick<Order, 'type' | 'tableNumber'>) =>
  o.type === 'dine-in' ? (o.tableNumber ? `Table ${o.tableNumber}` : 'Dine-in') : o.type === 'delivery' ? 'Delivery' : 'Pick-up';

export const orderNumber = (prefix: string) => `${prefix}-${Date.now().toString().slice(-6)}`;

export function tierFor(totalSpent: number, settings: Settings): MembershipLevel {
  if (totalSpent >= settings.tierThresholds.gold) return 'gold';
  if (totalSpent >= settings.tierThresholds.silver) return 'silver';
  return 'bronze';
}

export const pointsFor = (total: number, settings: Settings) => Math.floor(total / settings.pesosPerPoint);

/** Cash actually received for an order (excludes gift-card redemptions, which were paid for earlier). */
export const cashCollected = (o: Order) =>
  o.paymentStatus === 'paid' ? (o.payments ?? [{ method: o.paymentMethod as PaymentMethod, amount: o.total }]).filter((p) => p.method !== 'giftcard').reduce((s, p) => s + p.amount, 0) : 0;

export const STATUS_MESSAGE: Partial<Record<OrderStatus, string>> = {
  confirmed: 'We’ve received your order.',
  preparing: 'Your order is being prepared.',
  ready: 'Your order is ready!',
  'out-for-delivery': 'Your order is out for delivery.',
  completed: 'Your order is complete. Enjoy!',
  cancelled: 'Your order was cancelled.',
  refunded: 'Your order was refunded.',
};
