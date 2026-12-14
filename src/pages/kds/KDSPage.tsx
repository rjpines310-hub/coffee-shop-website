import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { Clock, CheckCheck, Star, AlertTriangle, CalendarClock, Globe, Store } from 'lucide-react';
import { useStore } from '../../store';
import type { Order, OrderItem } from '../../types';
import { describeCustomizations } from '../../lib/pricing';
import { inKitchen, orderTypeLabel } from '../../lib/orders';

type Station = 'all' | OrderItem['station'];

const STATUS_STYLE: Record<OrderItem['status'], string> = {
  pending: 'bg-yellow-500 text-yellow-950',
  preparing: 'bg-blue-500 text-white',
  ready: 'bg-green-500 text-green-950',
  completed: 'bg-gray-500 text-white',
};

const DELAY_MIN = 10;
const LATE_MIN = 15;

/** Timer starts at the scheduled time for advance orders */
const startOf = (o: Order) => new Date(o.scheduledFor && o.scheduledFor > o.createdAt ? o.scheduledFor : o.createdAt).getTime();
const clock = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

export default function KDSPage() {
  const { orders, updateOrderItemStatus, updateOrderStatus, togglePriority } = useStore();
  const [station, setStation] = useState<Station>('all');
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const active = orders.filter((o) => inKitchen(o, now));
  const upcoming = orders
    .filter((o) => o.status === 'confirmed' && o.scheduledFor && !inKitchen(o, now))
    .sort((a, b) => a.scheduledFor!.localeCompare(b.scheduledFor!));
  const queue = active
    .filter((o) => station === 'all' || o.items.some((i) => i.station === station))
    .sort((a, b) => Number(!!b.priority) - Number(!!a.priority) || startOf(a) - startOf(b));

  const counts: Record<Station, number> = {
    all: active.length,
    barista: active.filter((o) => o.items.some((i) => i.station === 'barista')).length,
    kitchen: active.filter((o) => o.items.some((i) => i.station === 'kitchen')).length,
  };
  const delayed = active.filter((o) => o.status !== 'ready' && now - startOf(o) >= DELAY_MIN * 60000).length;

  return (
    <div className="h-full flex flex-col">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4">
          <h2 className="text-2xl font-bold">Live orders</h2>
          <span className="text-gray-400 text-sm">{queue.length} in queue</span>
          {delayed > 0 && (
            <span className="flex items-center gap-1 text-sm font-semibold text-red-300 bg-red-900/40 px-3 py-1 rounded-full">
              <AlertTriangle className="w-4 h-4" /> {delayed} delayed
            </span>
          )}
        </div>
        <div className="flex gap-2">
          {(['all', 'barista', 'kitchen'] as Station[]).map((s) => (
            <button
              key={s}
              onClick={() => setStation(s)}
              className={`px-4 py-2 rounded-full text-sm font-semibold capitalize ${station === s ? 'bg-caramel text-white' : 'bg-gray-800 text-gray-300 hover:bg-gray-700'}`}
            >
              {s} <span className="opacity-70">({counts[s]})</span>
            </button>
          ))}
        </div>
      </div>

      {upcoming.length > 0 && (
        <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
          <span className="flex items-center gap-1 text-sm text-gray-400 shrink-0"><CalendarClock className="w-4 h-4" /> Scheduled:</span>
          {upcoming.map((o) => (
            <span key={o.id} className="shrink-0 text-sm bg-gray-800 rounded-full px-3 py-1">
              {o.orderNumber} · {format(new Date(o.scheduledFor!), 'h:mm a')}
            </span>
          ))}
        </div>
      )}

      <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 content-start">
        {queue.length === 0 ? (
          <div className="col-span-full text-center text-gray-500 mt-20">
            <CheckCheck className="w-12 h-12 mx-auto mb-3" />
            <p className="text-xl">All caught up</p>
          </div>
        ) : (
          queue.map((order) => {
            const elapsed = now - startOf(order);
            const mins = elapsed / 60000;
            const ready = order.status === 'ready';
            const urgency = ready ? 'bg-green-800' : mins >= LATE_MIN ? 'bg-red-700' : mins >= DELAY_MIN ? 'bg-amber-700' : 'bg-espresso';
            const items = order.items.filter((i) => station === 'all' || i.station === station);
            return (
              <div key={order.id} className={`bg-gray-800 rounded-xl overflow-hidden flex flex-col ${ready ? 'ring-2 ring-green-500' : order.priority ? 'ring-2 ring-caramel' : ''}`}>
                <div className={`${urgency} p-3 flex items-start justify-between gap-2`}>
                  <div className="min-w-0">
                    <h3 className="font-bold text-lg flex items-center gap-2">
                      {order.orderNumber}
                      {order.source === 'online' ? <Globe className="w-4 h-4 opacity-70" aria-label="Online order" /> : <Store className="w-4 h-4 opacity-70" aria-label="Walk-in order" />}
                    </h3>
                    <p className="text-sm opacity-90 truncate">
                      {orderTypeLabel(order).toUpperCase()}
                      {order.customerName && ` · ${order.customerName}`}
                    </p>
                    {!ready && mins >= DELAY_MIN && <p className="text-xs font-bold uppercase tracking-wider mt-0.5">Delayed</p>}
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className="flex items-center gap-1 font-mono font-semibold tabular-nums">
                      <Clock className="w-4 h-4" /> {clock(elapsed)}
                    </span>
                    <button
                      onClick={() => togglePriority(order.id)}
                      className={`flex items-center gap-1 text-xs rounded-full px-2 py-0.5 ${order.priority ? 'bg-caramel text-white' : 'bg-black/20 hover:bg-black/40'}`}
                      aria-pressed={!!order.priority}
                    >
                      <Star className={`w-3 h-3 ${order.priority ? 'fill-white' : ''}`} /> {order.priority ? 'Priority' : 'Prioritize'}
                    </button>
                  </div>
                </div>

                <div className="p-3 space-y-2 flex-1">
                  {items.map((item) => {
                    const details = describeCustomizations(item.customizations);
                    return (
                      <div key={item.id} className="bg-gray-700 p-2.5 rounded-lg">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-semibold">{item.quantity}× {item.productName}</span>
                          <span className={`text-xs px-2 py-0.5 rounded-full font-semibold capitalize ${STATUS_STYLE[item.status]}`}>{item.status}</span>
                        </div>
                        {details && <p className="text-sm text-amber-200">{details}</p>}
                        {item.status === 'pending' && (
                          <button onClick={() => updateOrderItemStatus(order.id, item.id, 'preparing')} className="mt-2 w-full bg-blue-600 hover:bg-blue-700 py-1.5 rounded-md text-sm font-semibold">
                            Mark as preparing
                          </button>
                        )}
                        {item.status === 'preparing' && (
                          <button onClick={() => updateOrderItemStatus(order.id, item.id, 'ready')} className="mt-2 w-full bg-green-600 hover:bg-green-700 py-1.5 rounded-md text-sm font-semibold">
                            Mark as ready
                          </button>
                        )}
                      </div>
                    );
                  })}
                  {order.notes && <p className="text-sm text-amber-300 bg-amber-900/30 rounded-lg p-2">Note: {order.notes}</p>}
                </div>

                {ready && (
                  <button
                    onClick={() => updateOrderStatus(order.id, order.type === 'delivery' ? 'out-for-delivery' : 'completed')}
                    className="m-3 mt-0 bg-green-600 hover:bg-green-700 py-2 rounded-lg font-bold"
                  >
                    {order.type === 'dine-in' ? 'Served' : order.type === 'delivery' ? 'Handed to rider' : 'Picked up'} ✓
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
