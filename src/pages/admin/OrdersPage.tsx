import { useState } from 'react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { Search, Star, Printer } from 'lucide-react';
import { useStore } from '../../store';
import type { Order, OrderStatus } from '../../types';
import { describeCustomizations, money } from '../../lib/pricing';
import { PAYMENT_LABEL, STATUS_BADGE, STATUS_LABEL, isOpenOrder, orderTypeLabel, statusLabel } from '../../lib/orders';
import { Badge, Button, Input, Modal, PageHeader, Select, Table } from '../../components/ui';
import AuthorizeModal from '../../components/AuthorizeModal';
import Receipt from '../../components/Receipt';

const FILTERS: Array<OrderStatus | 'all' | 'open'> = ['open', 'all', 'pending', 'confirmed', 'preparing', 'ready', 'out-for-delivery', 'completed', 'cancelled', 'refunded'];

/** Statuses staff may move an order to from its current one */
const NEXT: Partial<Record<OrderStatus, OrderStatus[]>> = {
  confirmed: ['preparing'],
  preparing: ['ready'],
  ready: ['out-for-delivery', 'completed'],
  'out-for-delivery': ['completed'],
};

function OrderDetail({ order, onClose }: { order: Order; onClose: () => void }) {
  const { updateOrderStatus, verifyPayment, employees, logActivity } = useStore();
  const [auth, setAuth] = useState<'cancelled' | 'refunded' | null>(null);
  const [print, setPrint] = useState(false);
  const name = (id?: string) => employees.find((e) => e.id === id)?.firstName ?? (id === 'online' ? 'Online' : id ?? '—');
  const next = (NEXT[order.status] ?? []).filter((s) => s !== 'out-for-delivery' || order.type === 'delivery');

  return (
    <Modal open onClose={onClose} title={`${order.orderNumber} · ${statusLabel(order)}`} wide>
      <div className="grid md:grid-cols-2 gap-6">
        <div>
          <h3 className="font-semibold mb-2">Items</h3>
          <ul className="space-y-2 mb-4">
            {order.items.map((i) => (
              <li key={i.id} className="flex justify-between gap-3 text-sm">
                <div>
                  <p>{i.quantity}× {i.productName} <span className="text-xs text-gray-400 capitalize">({i.status})</span></p>
                  {describeCustomizations(i.customizations) && <p className="text-xs text-gray-500">{describeCustomizations(i.customizations)}</p>}
                </div>
                <span>{money(i.price * i.quantity)}</span>
              </li>
            ))}
          </ul>
          <div className="border-t pt-3 text-sm space-y-1">
            <div className="flex justify-between"><span>Subtotal</span><span>{money(order.subtotal)}</span></div>
            {order.discount > 0 && <div className="flex justify-between text-green-700"><span>Discount {order.promoLabel ? `(${order.promoLabel})` : order.discountType ? `(${order.discountType})` : ''}</span><span>−{money(order.discount)}</span></div>}
            {!!order.pointsRedeemed && <div className="flex justify-between text-gray-500"><span>Points redeemed</span><span>{order.pointsRedeemed}</span></div>}
            {!!order.deliveryFee && <div className="flex justify-between"><span>Delivery fee</span><span>{money(order.deliveryFee)}</span></div>}
            <div className="flex justify-between font-bold text-base"><span>Total</span><span>{money(order.total)}</span></div>
            <div className="flex justify-between text-gray-500"><span>Ingredient cost (COGS)</span><span>{money(order.cogs ?? 0)}</span></div>
          </div>
        </div>
        <div className="space-y-4 text-sm">
          <div>
            <h3 className="font-semibold mb-1">Customer</h3>
            <p>{order.customerName ?? 'Walk-in'}{order.customerPhone ? ` · ${order.customerPhone}` : ''}</p>
            <p className="text-gray-500">{orderTypeLabel(order)} · {order.source === 'online' ? 'Online' : 'POS'}{order.deliveryAddress ? ` · ${order.deliveryAddress}` : ''}</p>
            {order.scheduledFor && <p className="text-gray-500">Scheduled for {format(new Date(order.scheduledFor), 'MMM d, h:mm a')}</p>}
            {order.notes && <p className="mt-1 bg-amber-50 rounded p-2">Note: {order.notes}</p>}
          </div>
          <div>
            <h3 className="font-semibold mb-1">Payment · <span className={order.paymentStatus === 'paid' ? 'text-green-700' : 'text-amber-700'}>{order.paymentStatus === 'paid' ? 'Paid' : order.paymentStatus === 'refunded' ? 'Refunded' : 'Unpaid'}</span></h3>
            {(order.payments ?? []).map((p, k) => (
              <p key={k}>{PAYMENT_LABEL[p.method]} {money(p.amount)}{p.reference ? <span className="text-gray-400"> · {p.reference}</span> : null}</p>
            ))}
          </div>
          <div>
            <h3 className="font-semibold mb-1">History</h3>
            <ol className="space-y-0.5 text-gray-600">
              {(order.statusHistory ?? [{ status: order.status, at: order.createdAt }]).map((h, k) => (
                <li key={k}>{format(new Date(h.at), 'MMM d, h:mm a')} — {STATUS_LABEL[h.status]}{h.by ? ` by ${name(h.by)}` : ''}</li>
              ))}
            </ol>
            {order.refundReason && <p className="mt-1 text-red-700">Reason: {order.refundReason}{order.authorizedBy ? ` (approved by ${name(order.authorizedBy)})` : ''}</p>}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 mt-6 pt-4 border-t">
        {order.status === 'pending' && (
          <Button onClick={() => { verifyPayment(order.id); toast.success('Payment verified — sent to kitchen'); }}>Verify payment</Button>
        )}
        {order.paymentStatus === 'unpaid' && order.status !== 'pending' && isOpenOrder(order) && (
          <Button variant="outline" onClick={() => { verifyPayment(order.id); logActivity(`Collected cash for ${order.orderNumber}`); toast.success('Marked as collected'); }}>Mark cash collected</Button>
        )}
        {next.map((s) => (
          <Button key={s} variant="dark" onClick={() => updateOrderStatus(order.id, s)}>Mark {STATUS_LABEL[s]}</Button>
        ))}
        {isOpenOrder(order) && <Button variant="outline" onClick={() => setAuth('cancelled')} className="!text-red-600">Cancel order</Button>}
        {order.status === 'completed' && order.paymentStatus === 'paid' && <Button variant="outline" onClick={() => setAuth('refunded')} className="!text-red-600">Refund</Button>}
        <Button variant="ghost" onClick={() => setPrint(true)}><Printer className="w-4 h-4" /> Receipt</Button>
      </div>

      {auth && (
        <AuthorizeModal
          open
          title={auth === 'cancelled' ? `Cancel ${order.orderNumber}` : `Refund ${order.orderNumber}`}
          onClose={() => setAuth(null)}
          onAuthorized={(by, reason) => {
            updateOrderStatus(order.id, auth, { reason, authorizedBy: by.id });
            toast.success(`${order.orderNumber} ${auth}`);
            setAuth(null);
          }}
        />
      )}
      {print && (
        <Modal open onClose={() => setPrint(false)} title="Receipt">
          <Receipt order={order} />
          <Button className="w-full mt-4" onClick={() => window.print()}><Printer className="w-4 h-4" /> Print</Button>
        </Modal>
      )}
    </Modal>
  );
}

export default function OrdersPage() {
  const { orders, togglePriority } = useStore();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('open');
  const [source, setSource] = useState<'all' | 'online' | 'pos'>('all');
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const opened = orders.find((o) => o.id === openId);

  const query = q.trim().toLowerCase();
  const list = orders
    .filter((o) => (filter === 'all' ? true : filter === 'open' ? isOpenOrder(o) : o.status === filter))
    .filter((o) => source === 'all' || o.source === source)
    .filter((o) => !query || o.orderNumber.toLowerCase().includes(query) || o.customerName?.toLowerCase().includes(query) || o.customerPhone?.includes(query))
    .slice()
    .reverse()
    .slice(0, 300);

  return (
    <div className="p-4 md:p-8">
      <PageHeader title="Orders" subtitle="Online and walk-in orders share one queue, catalog and inventory." />

      <div className="flex flex-wrap gap-2 mb-4">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input placeholder="Search order #, name or phone" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
        </div>
        <Select value={source} onChange={(e) => setSource(e.target.value as typeof source)} className="!w-40">
          <option value="all">All sources</option>
          <option value="online">Online</option>
          <option value="pos">Walk-in (POS)</option>
        </Select>
      </div>
      <div className="flex gap-2 mb-6 overflow-x-auto pb-1">
        {FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap ${filter === f ? 'bg-espresso text-cream' : 'bg-white hover:bg-caramel/10'}`}
          >
            {f === 'all' ? 'All' : f === 'open' ? 'Open' : STATUS_LABEL[f]}
            {f === 'pending' && orders.some((o) => o.status === 'pending') && <span className="ml-1 text-caramel">●</span>}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <p className="text-gray-500 text-center py-16 bg-white rounded-2xl">No orders here.</p>
      ) : (
        <Table head={['', 'Order', 'Placed', 'Type', 'Items', 'Total', 'Status']}>
          {list.map((o) => (
            <tr key={o.id} onClick={() => setOpenId(o.id)} className="cursor-pointer hover:bg-cream/50">
              <td>
                <button
                  onClick={(e) => { e.stopPropagation(); togglePriority(o.id); }}
                  aria-label={o.priority ? 'Remove priority' : 'Mark priority'}
                  className={o.priority ? 'text-caramel' : 'text-gray-300 hover:text-caramel'}
                >
                  <Star className={`w-4 h-4 ${o.priority ? 'fill-caramel' : ''}`} />
                </button>
              </td>
              <td>
                <p className="font-semibold">{o.orderNumber}</p>
                <p className="text-gray-500">{o.customerName ?? '—'} · {o.source === 'online' ? 'online' : 'POS'}</p>
              </td>
              <td className="whitespace-nowrap">
                {format(new Date(o.createdAt), 'MMM d, h:mm a')}
                {o.scheduledFor && <p className="text-xs text-caramel">for {format(new Date(o.scheduledFor), 'MMM d, h:mm a')}</p>}
              </td>
              <td className="whitespace-nowrap">{orderTypeLabel(o)}</td>
              <td className="text-gray-700 max-w-72">{o.items.map((i) => `${i.quantity}× ${i.productName}`).join(', ')}</td>
              <td className="text-right font-semibold whitespace-nowrap">
                {money(o.total)}
                <p className={`font-normal text-xs ${o.paymentStatus === 'paid' ? 'text-gray-500' : 'text-amber-700'}`}>
                  {PAYMENT_LABEL[o.paymentMethod]} · {o.paymentStatus === 'paid' ? 'paid' : o.paymentStatus === 'refunded' ? 'refunded' : 'unpaid'}
                </p>
              </td>
              <td><Badge className={STATUS_BADGE[o.status]}>{statusLabel(o)}</Badge></td>
            </tr>
          ))}
        </Table>
      )}
      {opened && <OrderDetail order={opened} onClose={() => setOpenId(null)} />}
    </div>
  );
}
