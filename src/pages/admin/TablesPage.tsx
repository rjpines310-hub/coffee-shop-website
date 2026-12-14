import { useState } from 'react';
import { Plus, Printer, Trash2, Users } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '../../store';
import type { Table } from '../../types';
import { Badge, Button, Field, Input, Modal, PageHeader } from '../../components/ui';
import QRCode from '../../components/QRCode';

const STATUS: Record<Table['status'], { label: string; cls: string }> = {
  available: { label: 'Available', cls: 'bg-green-100 text-green-800 ring-green-300' },
  occupied: { label: 'Occupied', cls: 'bg-red-100 text-red-700 ring-red-300' },
  reserved: { label: 'Reserved', cls: 'bg-sky-100 text-sky-800 ring-sky-300' },
  cleaning: { label: 'Needs cleaning', cls: 'bg-amber-100 text-amber-800 ring-amber-300' },
};

export const tableUrl = (n: number) => `${window.location.origin}/t/${n}`;

function TableModal({ table, onClose }: { table: Table; onClose: () => void }) {
  const { upsert, orders, remove } = useStore();
  const [reserve, setReserve] = useState({ name: table.reservedFor ?? '', at: table.reservedAt ?? '' });
  const order = orders.find((o) => o.id === table.currentOrderId);
  const setStatus = (status: Table['status'], extra: Partial<Table> = {}) => {
    upsert('tables', { ...table, status, ...extra });
    onClose();
  };

  return (
    <Modal open onClose={onClose} title={`Table ${table.number}`}>
      <div className="flex gap-5 items-start mb-5">
        <div className="print-area text-center bg-white p-2">
          <QRCode value={tableUrl(table.number)} size={140} />
          <p className="font-bold mt-1 text-black">Table {table.number}</p>
          <p className="text-[10px] text-gray-500">Scan to order</p>
        </div>
        <div className="text-sm space-y-1">
          <p><Badge className={STATUS[table.status].cls}>{STATUS[table.status].label}</Badge></p>
          <p className="flex items-center gap-1"><Users className="w-4 h-4" /> Seats {table.capacity}</p>
          {order && <p>Order {order.orderNumber}</p>}
          {table.reservedFor && <p>Reserved for {table.reservedFor}{table.reservedAt ? ` at ${table.reservedAt}` : ''}</p>}
          <p className="break-all text-gray-400 text-xs">{tableUrl(table.number)}</p>
          <Button size="sm" variant="outline" onClick={() => window.print()}><Printer className="w-4 h-4" /> Print QR</Button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 mb-4">
        <Button variant="outline" onClick={() => setStatus('available', { currentOrderId: undefined, reservedFor: undefined, reservedAt: undefined })}>Mark available</Button>
        <Button variant="outline" onClick={() => setStatus('occupied')}>Mark occupied</Button>
        <Button variant="outline" onClick={() => setStatus('cleaning')}>Needs cleaning</Button>
        <Button variant="danger" onClick={() => { if (window.confirm('Remove this table?')) { remove('tables', table.id); onClose(); } }}><Trash2 className="w-4 h-4" /> Remove</Button>
      </div>
      <div className="border-t pt-4">
        <p className="font-semibold mb-2">Reservation</p>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Name"><Input value={reserve.name} onChange={(e) => setReserve({ ...reserve, name: e.target.value })} /></Field>
          <Field label="Time"><Input type="time" value={reserve.at} onChange={(e) => setReserve({ ...reserve, at: e.target.value })} /></Field>
        </div>
        <Button className="w-full mt-3" onClick={() => { if (!reserve.name.trim()) return toast.error('Enter a name'); setStatus('reserved', { reservedFor: reserve.name.trim(), reservedAt: reserve.at || undefined }); }}>Reserve table</Button>
      </div>
    </Modal>
  );
}

export default function TablesPage() {
  const { tables, upsert } = useStore();
  const [open, setOpen] = useState<Table | null>(null);
  const [printAll, setPrintAll] = useState(false);
  const counts = (s: Table['status']) => tables.filter((t) => t.status === s).length;

  const addTable = () => {
    const n = Math.max(0, ...tables.map((t) => t.number)) + 1;
    upsert('tables', { id: `t-${Date.now()}`, number: n, capacity: 4, status: 'available' });
    toast.success(`Table ${n} added`);
  };

  return (
    <div className="p-4 md:p-8">
      <PageHeader
        title="Tables & QR ordering"
        subtitle="Guests scan a table’s QR code to order from their seat — orders arrive as dine-in for that table."
        actions={<><Button variant="outline" onClick={() => setPrintAll(true)}><Printer className="w-4 h-4" /> All QR codes</Button><Button onClick={addTable}><Plus className="w-4 h-4" /> Add table</Button></>}
      />
      <div className="flex flex-wrap gap-3 mb-6">
        {(Object.keys(STATUS) as Table['status'][]).map((s) => (
          <Badge key={s} className={STATUS[s].cls}>{STATUS[s].label}: {counts(s)}</Badge>
        ))}
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4">
        {tables.slice().sort((a, b) => a.number - b.number).map((t) => (
          <button key={t.id} onClick={() => setOpen(t)} className={`rounded-2xl p-5 text-left ring-2 transition hover:scale-[1.02] ${STATUS[t.status].cls}`}>
            <p className="text-3xl font-black">{t.number}</p>
            <p className="text-sm font-semibold">{STATUS[t.status].label}</p>
            <p className="text-xs opacity-70 flex items-center gap-1"><Users className="w-3 h-3" /> {t.capacity} seats</p>
            {t.reservedFor && <p className="text-xs mt-1 truncate">{t.reservedFor}{t.reservedAt ? ` · ${t.reservedAt}` : ''}</p>}
          </button>
        ))}
      </div>
      {open && <TableModal table={tables.find((t) => t.id === open.id) ?? open} onClose={() => setOpen(null)} />}
      {printAll && (
        <Modal open onClose={() => setPrintAll(false)} title="Table QR codes" wide>
          <div className="print-area grid grid-cols-2 sm:grid-cols-4 gap-4 bg-white">
            {tables.map((t) => (
              <div key={t.id} className="text-center border border-dashed rounded-xl p-3 text-black">
                <QRCode value={tableUrl(t.number)} size={120} className="mx-auto" />
                <p className="font-bold mt-1">Table {t.number}</p>
                <p className="text-[10px]">Scan to order · brew&amp;bite</p>
              </div>
            ))}
          </div>
          <Button className="w-full mt-4" onClick={() => window.print()}><Printer className="w-4 h-4" /> Print</Button>
        </Modal>
      )}
    </div>
  );
}
