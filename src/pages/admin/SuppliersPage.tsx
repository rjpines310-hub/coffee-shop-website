import { useState } from 'react';
import { format } from 'date-fns';
import { Plus, Pencil, Trash2, PackageCheck, Send, X, Wand2 } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '../../store';
import type { PurchaseOrder, Supplier } from '../../types';
import { money, round2 } from '../../lib/pricing';
import { Badge, Button, Field, Input, Modal, PageHeader, Select, Table, Tabs, Textarea } from '../../components/ui';

const PO_BADGE: Record<PurchaseOrder['status'], string> = {
  draft: 'bg-gray-100 text-gray-700',
  ordered: 'bg-sky-100 text-sky-800',
  received: 'bg-green-100 text-green-800',
  cancelled: 'bg-red-100 text-red-700',
};
const poTotal = (po: PurchaseOrder) => round2(po.lines.reduce((s, l) => s + l.quantity * l.unitCost, 0));

function SupplierEditor({ supplier, onClose }: { supplier: Supplier; onClose: () => void }) {
  const upsert = useStore((s) => s.upsert);
  const [s, setS] = useState(supplier);
  const set = (k: keyof Supplier) => (e: React.ChangeEvent<HTMLInputElement>) => setS({ ...s, [k]: e.target.value });
  return (
    <Modal open onClose={onClose} title={supplier.name ? `Edit ${supplier.name}` : 'New supplier'}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Company" className="col-span-2"><Input value={s.name} onChange={set('name')} /></Field>
        <Field label="Contact person"><Input value={s.contact} onChange={set('contact')} /></Field>
        <Field label="Phone"><Input value={s.phone} onChange={set('phone')} /></Field>
        <Field label="Email" className="col-span-2"><Input type="email" value={s.email} onChange={set('email')} /></Field>
        <Field label="Address" className="col-span-2"><Input value={s.address ?? ''} onChange={set('address')} /></Field>
      </div>
      <Button className="w-full mt-5" onClick={() => { if (!s.name.trim()) return toast.error('Name is required'); upsert('suppliers', s); toast.success('Supplier saved'); onClose(); }}>Save</Button>
    </Modal>
  );
}

function POEditor({ po, onClose }: { po: PurchaseOrder; onClose: () => void }) {
  const { suppliers, ingredients, upsert, logActivity } = useStore();
  const [p, setP] = useState(po);
  const setLine = (k: number, patch: Partial<PurchaseOrder['lines'][number]>) => setP({ ...p, lines: p.lines.map((l, i) => (i === k ? { ...l, ...patch } : l)) });
  const suggest = () => {
    const low = ingredients.filter((i) => i.supplierId === p.supplierId && i.currentStock <= i.minStock * 1.5);
    if (!low.length) return toast('Nothing from this supplier needs reordering');
    setP({ ...p, lines: low.map((i) => ({ ingredientId: i.id, quantity: Math.round(i.maxStock - i.currentStock), unitCost: i.cost })) });
  };
  const save = (status: PurchaseOrder['status']) => {
    if (!p.lines.length || p.lines.some((l) => l.quantity <= 0)) return toast.error('Add at least one line with a quantity');
    upsert('purchaseOrders', { ...p, status });
    logActivity(`${status === 'ordered' ? 'Sent' : 'Saved'} ${p.number}`);
    toast.success(status === 'ordered' ? `${p.number} sent to supplier` : 'Draft saved');
    onClose();
  };
  return (
    <Modal open onClose={onClose} title={p.number} wide>
      <div className="flex flex-wrap gap-3 items-end mb-4">
        <Field label="Supplier" className="flex-1 min-w-48">
          <Select value={p.supplierId} onChange={(e) => setP({ ...p, supplierId: e.target.value })}>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
        </Field>
        <Button variant="outline" onClick={suggest}><Wand2 className="w-4 h-4" /> Suggest from low stock</Button>
      </div>
      <div className="space-y-2">
        {p.lines.map((l, k) => {
          const ing = ingredients.find((i) => i.id === l.ingredientId);
          return (
            <div key={k} className="flex flex-wrap items-center gap-2">
              <select value={l.ingredientId} onChange={(e) => setLine(k, { ingredientId: e.target.value, unitCost: ingredients.find((i) => i.id === e.target.value)?.cost ?? 0 })} className="flex-1 min-w-40 px-2 py-2 border border-gray-200 rounded-lg text-sm">
                {ingredients.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
              </select>
              <input type="number" min={0} value={l.quantity} onChange={(e) => setLine(k, { quantity: Number(e.target.value) })} className="w-24 px-2 py-2 border border-gray-200 rounded-lg text-sm" aria-label="Quantity" />
              <span className="text-xs text-gray-500 w-6">{ing?.unit}</span>
              <span className="text-xs text-gray-500">@ ₱</span>
              <input type="number" min={0} step="any" value={l.unitCost} onChange={(e) => setLine(k, { unitCost: Number(e.target.value) })} className="w-24 px-2 py-2 border border-gray-200 rounded-lg text-sm" aria-label="Unit cost" />
              <span className="w-24 text-right text-sm font-semibold">{money(l.quantity * l.unitCost)}</span>
              <button onClick={() => setP({ ...p, lines: p.lines.filter((_, i) => i !== k) })} aria-label="Remove line" className="p-1 text-gray-400 hover:text-red-600"><X className="w-4 h-4" /></button>
            </div>
          );
        })}
        <button onClick={() => setP({ ...p, lines: [...p.lines, { ingredientId: ingredients[0].id, quantity: 1, unitCost: ingredients[0].cost }] })} className="text-sm text-caramel font-semibold flex items-center gap-1">
          <Plus className="w-4 h-4" /> Add line
        </button>
      </div>
      <Field label="Notes" className="mt-4"><Textarea rows={2} value={p.notes ?? ''} onChange={(e) => setP({ ...p, notes: e.target.value })} /></Field>
      <div className="flex items-center justify-between mt-5">
        <p className="text-lg font-bold">Total {money(poTotal(p))}</p>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => save('draft')}>Save draft</Button>
          <Button onClick={() => save('ordered')}><Send className="w-4 h-4" /> Mark as ordered</Button>
        </div>
      </div>
    </Modal>
  );
}

export default function SuppliersPage() {
  const { suppliers, purchaseOrders, ingredients, remove, upsert, receivePurchaseOrder } = useStore();
  const [tab, setTab] = useState<'pos' | 'suppliers'>('pos');
  const [editSupplier, setEditSupplier] = useState<Supplier | null>(null);
  const [editPO, setEditPO] = useState<PurchaseOrder | null>(null);
  const supplierName = (id: string) => suppliers.find((s) => s.id === id)?.name ?? '—';

  const newPO = () =>
    setEditPO({
      id: crypto.randomUUID(),
      number: `PO-${String(purchaseOrders.length + 1).padStart(4, '0')}`,
      supplierId: suppliers[0]?.id ?? '',
      lines: [],
      status: 'draft',
      createdAt: new Date().toISOString(),
    });

  return (
    <div className="p-4 md:p-8">
      <PageHeader
        title="Suppliers & purchasing"
        subtitle="Raise purchase orders and receive deliveries straight into inventory."
        actions={
          tab === 'pos'
            ? <Button onClick={newPO} disabled={!suppliers.length}><Plus className="w-4 h-4" /> New purchase order</Button>
            : <Button onClick={() => setEditSupplier({ id: `s-${Date.now()}`, name: '', contact: '', phone: '', email: '' })}><Plus className="w-4 h-4" /> New supplier</Button>
        }
      />
      <Tabs tabs={[{ id: 'pos', label: 'Purchase orders' }, { id: 'suppliers', label: 'Suppliers' }]} value={tab} onChange={setTab} />

      {tab === 'suppliers' ? (
        <Table head={['Supplier', 'Contact', 'Supplies', '']}>
          {suppliers.map((s) => (
            <tr key={s.id}>
              <td><p className="font-semibold">{s.name}</p><p className="text-gray-500">{s.address}</p></td>
              <td>{s.contact}<p className="text-gray-500">{s.phone} · {s.email}</p></td>
              <td className="text-gray-600 max-w-72">{ingredients.filter((i) => i.supplierId === s.id).map((i) => i.name).join(', ') || '—'}</td>
              <td className="text-right whitespace-nowrap">
                <Button size="sm" variant="ghost" onClick={() => setEditSupplier(s)} aria-label={`Edit ${s.name}`}><Pencil className="w-4 h-4" /></Button>
                <Button size="sm" variant="ghost" onClick={() => { if (window.confirm(`Delete ${s.name}?`)) remove('suppliers', s.id); }} aria-label={`Delete ${s.name}`}><Trash2 className="w-4 h-4" /></Button>
              </td>
            </tr>
          ))}
        </Table>
      ) : purchaseOrders.length === 0 ? (
        <p className="text-center text-gray-500 py-12 bg-white rounded-2xl">No purchase orders yet.</p>
      ) : (
        <Table head={['PO', 'Supplier', 'Created', 'Items', 'Total', 'Status', '']}>
          {purchaseOrders.slice().reverse().map((po) => (
            <tr key={po.id}>
              <td className="font-semibold">{po.number}</td>
              <td>{supplierName(po.supplierId)}</td>
              <td className="whitespace-nowrap">{format(new Date(po.createdAt), 'MMM d, yyyy')}{po.receivedAt && <p className="text-xs text-green-700">received {format(new Date(po.receivedAt), 'MMM d')}</p>}</td>
              <td className="text-gray-600 max-w-64">{po.lines.map((l) => ingredients.find((i) => i.id === l.ingredientId)?.name).join(', ')}</td>
              <td className="whitespace-nowrap font-semibold">{money(poTotal(po))}</td>
              <td><Badge className={PO_BADGE[po.status]}>{po.status}</Badge></td>
              <td className="text-right whitespace-nowrap">
                {po.status === 'draft' && <Button size="sm" variant="ghost" onClick={() => setEditPO(po)}><Pencil className="w-4 h-4" /></Button>}
                {po.status === 'ordered' && (
                  <Button size="sm" onClick={() => { receivePurchaseOrder(po.id); toast.success(`${po.number} received — stock updated`); }}>
                    <PackageCheck className="w-4 h-4" /> Receive
                  </Button>
                )}
                {(po.status === 'draft' || po.status === 'ordered') && (
                  <Button size="sm" variant="ghost" onClick={() => upsert('purchaseOrders', { ...po, status: 'cancelled' })} aria-label="Cancel PO"><X className="w-4 h-4" /></Button>
                )}
              </td>
            </tr>
          ))}
        </Table>
      )}
      {editSupplier && <SupplierEditor supplier={editSupplier} onClose={() => setEditSupplier(null)} />}
      {editPO && <POEditor po={editPO} onClose={() => setEditPO(null)} />}
    </div>
  );
}
