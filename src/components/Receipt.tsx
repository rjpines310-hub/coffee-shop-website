import { format } from 'date-fns';
import { useStore } from '../store';
import type { Order } from '../types';
import { describeCustomizations, money } from '../lib/pricing';
import { PAYMENT_LABEL, orderTypeLabel } from '../lib/orders';

/** Thermal-style receipt. Wrapped in .print-area so window.print() prints only this. */
export default function Receipt({ order, tendered }: { order: Order; tendered?: number }) {
  const { settings, employees, branches } = useStore();
  const cashier = employees.find((e) => e.id === order.cashierId);
  const branch = branches.find((b) => b.id === order.branchId);
  const change = tendered != null ? tendered - (order.payments?.find((p) => p.method === 'cash')?.amount ?? 0) : 0;

  return (
    <div className="print-area font-mono text-xs text-black bg-white mx-auto w-[300px] p-4 border border-dashed border-gray-300">
      <div className="text-center mb-3">
        <p className="text-base font-bold">{settings.storeName}</p>
        <p>{branch?.name ?? settings.address}</p>
        <p>{branch?.address ?? settings.city}</p>
        <p>{settings.phone}</p>
        <p className="mt-1">VAT REG TIN 000-123-456-000</p>
      </div>
      <div className="border-t border-dashed border-gray-400 py-2">
        <p>Order: {order.orderNumber}</p>
        <p>{format(new Date(order.createdAt), 'MMM d, yyyy h:mm a')}</p>
        <p>{orderTypeLabel(order)}{order.customerName ? ` · ${order.customerName}` : ''}</p>
        {cashier && <p>Cashier: {cashier.firstName}</p>}
      </div>
      <div className="border-t border-dashed border-gray-400 py-2 space-y-1">
        {order.items.map((i) => {
          const d = describeCustomizations(i.customizations);
          return (
            <div key={i.id}>
              <div className="flex justify-between gap-2">
                <span>{i.quantity} {i.productName}</span>
                <span>{money(i.price * i.quantity)}</span>
              </div>
              {d && <p className="pl-3 text-[10px]">{d}</p>}
            </div>
          );
        })}
      </div>
      <div className="border-t border-dashed border-gray-400 py-2 space-y-0.5">
        <Row l="Subtotal" r={money(order.subtotal)} />
        {order.discount > 0 && <Row l={`Discount${order.discountType ? ` (${order.discountType.toUpperCase()})` : ''}`} r={`-${money(order.discount)}`} />}
        {!!order.deliveryFee && <Row l="Delivery" r={money(order.deliveryFee)} />}
        <Row l="TOTAL" r={money(order.total)} bold />
        <Row l={order.discountType ? 'VAT-exempt sale' : 'VAT (12%) incl.'} r={money(order.tax)} />
      </div>
      <div className="border-t border-dashed border-gray-400 py-2 space-y-0.5">
        {(order.payments ?? []).map((p, k) => (
          <Row key={k} l={PAYMENT_LABEL[p.method]} r={money(p.amount)} />
        ))}
        {tendered != null && change > 0 && <Row l="Change" r={money(change)} />}
        {!!order.pointsEarned && <Row l="Points earned" r={String(order.pointsEarned)} />}
      </div>
      <p className="text-center mt-3">Thank you! See you again ☕</p>
      <p className="text-center text-[10px]">This serves as your official receipt.</p>
    </div>
  );
}

function Row({ l, r, bold }: { l: string; r: string; bold?: boolean }) {
  return (
    <div className={`flex justify-between ${bold ? 'font-bold text-sm' : ''}`}>
      <span>{l}</span>
      <span>{r}</span>
    </div>
  );
}
