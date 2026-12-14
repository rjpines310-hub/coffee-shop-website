import { useState } from 'react';
import { isSameDay, subDays } from 'date-fns';
import { Plus, Pencil } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '../../store';
import type { Branch } from '../../types';
import { money } from '../../lib/pricing';
import { isSale } from '../../lib/orders';
import { Badge, Button, Field, Input, Modal, PageHeader, Toggle } from '../../components/ui';

export default function BranchesPage() {
  const { branches, orders, employees, expenses, upsert, settings, updateSettings } = useStore();
  const [editing, setEditing] = useState<Branch | null>(null);
  const since = subDays(new Date(), 30);

  return (
    <div className="p-4 md:p-8">
      <PageHeader
        title="Branches"
        subtitle="Each order, expense and employee belongs to a branch. Use the switcher in the sidebar to choose the branch this device sells for."
        actions={<Button onClick={() => setEditing({ id: `b-${Date.now()}`, name: '', address: '', phone: '', active: true })}><Plus className="w-4 h-4" /> New branch</Button>}
      />
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {branches.map((b) => {
          const sales = orders.filter((o) => (o.branchId ?? 'b1') === b.id && isSale(o));
          const today = sales.filter((o) => isSameDay(new Date(o.createdAt), new Date())).reduce((s, o) => s + o.total, 0);
          const month = sales.filter((o) => new Date(o.createdAt) >= since).reduce((s, o) => s + o.total, 0);
          const spend = expenses.filter((e) => (e.branchId ?? 'b1') === b.id && new Date(e.date) >= since).reduce((s, e) => s + e.amount, 0);
          return (
            <div key={b.id} className={`bg-white rounded-2xl shadow-sm p-5 ${settings.currentBranchId === b.id ? 'ring-2 ring-caramel' : ''}`}>
              <div className="flex items-start justify-between gap-2 mb-2">
                <div>
                  <p className="font-bold text-lg text-espresso">{b.name}</p>
                  <p className="text-sm text-gray-600">{b.address}</p>
                  <p className="text-sm text-gray-500">{b.phone}</p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <Badge className={b.active ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-500'}>{b.active ? 'Open' : 'Inactive'}</Badge>
                  {settings.currentBranchId === b.id && <Badge className="bg-caramel/15 text-caramel">This device</Badge>}
                </div>
              </div>
              <dl className="grid grid-cols-3 gap-2 text-sm mt-4">
                <div><dt className="text-gray-500">Today</dt><dd className="font-bold">{money(today)}</dd></div>
                <div><dt className="text-gray-500">30-day sales</dt><dd className="font-bold">{money(month)}</dd></div>
                <div><dt className="text-gray-500">30-day expenses</dt><dd className="font-bold">{money(spend)}</dd></div>
              </dl>
              <p className="text-sm text-gray-500 mt-3">{employees.filter((e) => e.branchId === b.id && e.active).length} staff</p>
              <div className="flex gap-2 mt-4">
                <Button size="sm" variant="outline" onClick={() => setEditing(b)}><Pencil className="w-4 h-4" /> Edit</Button>
                {settings.currentBranchId !== b.id && b.active && <Button size="sm" variant="ghost" onClick={() => updateSettings({ currentBranchId: b.id })}>Use on this device</Button>}
              </div>
            </div>
          );
        })}
      </div>
      {editing && (
        <Modal open onClose={() => setEditing(null)} title={editing.name ? `Edit ${editing.name}` : 'New branch'}>
          <div className="space-y-3">
            <Field label="Name"><Input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></Field>
            <Field label="Address"><Input value={editing.address} onChange={(e) => setEditing({ ...editing, address: e.target.value })} /></Field>
            <Field label="Phone"><Input value={editing.phone} onChange={(e) => setEditing({ ...editing, phone: e.target.value })} /></Field>
            <label className="flex items-center gap-2 text-sm"><Toggle label="Active" on={editing.active} onChange={(v) => setEditing({ ...editing, active: v })} /> Active</label>
          </div>
          <Button className="w-full mt-5" onClick={() => { if (!editing.name.trim()) return toast.error('Name is required'); upsert('branches', editing); toast.success('Branch saved'); setEditing(null); }}>Save</Button>
        </Modal>
      )}
    </div>
  );
}
