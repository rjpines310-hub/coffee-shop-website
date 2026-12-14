import { useState } from 'react';
import { format } from 'date-fns';
import { Search, Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '../../store';
import type { Customer } from '../../types';
import { money } from '../../lib/pricing';
import { STATUS_BADGE, statusLabel, tierFor } from '../../lib/orders';
import { Badge, Button, Input, Modal, PageHeader, Stat, Table, Tabs } from '../../components/ui';
import Stars from '../../components/Stars';

const TIER_BADGE = { bronze: 'bg-orange-100 text-orange-800', silver: 'bg-slate-200 text-slate-700', gold: 'bg-yellow-100 text-yellow-800' };

function CustomerDetail({ customer, onClose }: { customer: Customer; onClose: () => void }) {
  const { orders, upsert, settings, logActivity } = useStore();
  const [points, setPoints] = useState('');
  const history = orders.filter((o) => o.customerId === customer.id).slice().reverse();
  const favourite = (() => {
    const m = new Map<string, number>();
    history.forEach((o) => o.items.forEach((i) => m.set(i.productName, (m.get(i.productName) ?? 0) + i.quantity)));
    return [...m.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  })();

  const adjust = () => {
    const n = Math.round(Number(points));
    if (!n) return;
    upsert('customers', { ...customer, loyaltyPoints: Math.max(0, customer.loyaltyPoints + n), membershipLevel: tierFor(customer.totalSpent, settings) });
    logActivity(`Adjusted ${customer.firstName}'s points by ${n}`);
    toast.success('Points updated');
    setPoints('');
  };

  return (
    <Modal open onClose={onClose} title={`${customer.firstName} ${customer.lastName}`} wide>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
        <Stat label="Tier" value={<span className="capitalize">{customer.membershipLevel}</span>} />
        <Stat label="Points" value={customer.loyaltyPoints} />
        <Stat label="Lifetime spend" value={money(customer.totalSpent)} />
        <Stat label="Orders" value={history.length} sub={favourite ? `Favourite: ${favourite}` : undefined} />
      </div>
      <p className="text-sm text-gray-600 mb-4">{customer.email} · {customer.phone}{customer.birthday ? ` · Birthday ${format(new Date(customer.birthday), 'MMM d')}` : ''} · {customer.passwordHash ? 'Online account' : 'In-store profile'}</p>
      <div className="flex gap-2 mb-6">
        <Input type="number" placeholder="Add or remove points (e.g. 50 or -20)" value={points} onChange={(e) => setPoints(e.target.value)} />
        <Button variant="dark" onClick={adjust}>Adjust</Button>
      </div>
      <h3 className="font-semibold mb-2">Purchase history</h3>
      {history.length === 0 ? <p className="text-gray-500">No orders yet.</p> : (
        <ul className="divide-y text-sm">
          {history.map((o) => (
            <li key={o.id} className="py-2 flex items-center gap-3">
              <span className="font-semibold w-28">{o.orderNumber}</span>
              <span className="text-gray-500 w-32">{format(new Date(o.createdAt), 'MMM d, yyyy')}</span>
              <span className="flex-1 truncate">{o.items.map((i) => `${i.quantity}× ${i.productName}`).join(', ')}</span>
              <Badge className={STATUS_BADGE[o.status]}>{statusLabel(o)}</Badge>
              <span className="w-24 text-right">{money(o.total)}</span>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

export default function CustomersPage() {
  const { customers, orders, reviews, upsert } = useStore();
  const [tab, setTab] = useState<'customers' | 'reviews'>('customers');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<Customer | null>(null);
  const query = q.trim().toLowerCase();
  const list = customers
    .filter((c) => !query || `${c.firstName} ${c.lastName} ${c.email} ${c.phone}`.toLowerCase().includes(query))
    .sort((a, b) => b.totalSpent - a.totalSpent);
  const avg = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;

  return (
    <div className="p-4 md:p-8">
      <PageHeader title="Customers" subtitle="Profiles, loyalty points, purchase history and feedback." />
      <Tabs tabs={[{ id: 'customers', label: `Customers (${customers.length})` }, { id: 'reviews', label: `Reviews (${reviews.length})` }]} value={tab} onChange={setTab} />

      {tab === 'customers' ? (
        <>
          <div className="relative mb-4 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input placeholder="Search name, email or phone" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
          </div>
          <Table head={['Customer', 'Contact', 'Tier', 'Points', 'Orders', 'Lifetime spend']}>
            {list.map((c) => (
              <tr key={c.id} onClick={() => setOpen(c)} className="cursor-pointer hover:bg-cream/50">
                <td className="font-semibold">{c.firstName} {c.lastName}<p className="text-xs text-gray-400 font-normal">since {format(new Date(c.createdAt), 'MMM yyyy')}</p></td>
                <td>{c.email}<p className="text-gray-500">{c.phone}</p></td>
                <td><Badge className={TIER_BADGE[c.membershipLevel]}><span className="capitalize">{c.membershipLevel}</span></Badge></td>
                <td>{c.loyaltyPoints}</td>
                <td>{orders.filter((o) => o.customerId === c.id).length}</td>
                <td className="font-semibold">{money(c.totalSpent)}</td>
              </tr>
            ))}
          </Table>
        </>
      ) : reviews.length === 0 ? (
        <p className="text-center text-gray-500 py-12 bg-white rounded-2xl">No reviews yet. Customers can rate completed orders from their tracking page.</p>
      ) : (
        <>
          <p className="mb-4 flex items-center gap-2"><Stars value={avg} /> <strong>{avg.toFixed(1)}</strong> average from {reviews.length} reviews</p>
          <div className="space-y-3">
            {reviews.map((r) => {
              const o = orders.find((x) => x.id === r.orderId);
              return (
                <div key={r.id} className={`bg-white rounded-2xl p-4 shadow-sm flex gap-4 ${r.hidden ? 'opacity-50' : ''}`}>
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-1">
                      <Stars value={r.rating} />
                      <span className="font-semibold">{r.customerName}</span>
                      <span className="text-sm text-gray-400">{format(new Date(r.createdAt), 'MMM d, yyyy')} · {o?.orderNumber}</span>
                    </div>
                    {r.comment && <p className="text-gray-700">{r.comment}</p>}
                    <p className="text-xs text-gray-500 mt-1">{o?.items.map((i) => i.productName).join(', ')}</p>
                  </div>
                  <Button size="sm" variant="ghost" onClick={() => upsert('reviews', { ...r, hidden: !r.hidden })}>
                    {r.hidden ? <><Eye className="w-4 h-4" /> Show</> : <><EyeOff className="w-4 h-4" /> Hide</>}
                  </Button>
                </div>
              );
            })}
          </div>
        </>
      )}
      {open && <CustomerDetail customer={customers.find((c) => c.id === open.id) ?? open} onClose={() => setOpen(null)} />}
    </div>
  );
}
