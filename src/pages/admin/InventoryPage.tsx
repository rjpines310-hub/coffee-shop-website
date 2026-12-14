import { useState } from 'react';
import { format, differenceInCalendarDays } from 'date-fns';
import { AlertTriangle, Plus, ArrowDownToLine, ArrowUpFromLine, Trash2, SlidersHorizontal, Pencil, ClipboardCheck, CalendarX } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '../../store';
import type { Ingredient, StockMoveType } from '../../types';
import { money } from '../../lib/pricing';
import { Badge, Button, Field, Input, Modal, PageHeader, Select, Stat, Table, Tabs, Textarea } from '../../components/ui';

type Action = 'stock-in' | 'stock-out' | 'waste' | 'adjustment';
const ACTION_LABEL: Record<Action, string> = { 'stock-in': 'Stock in', 'stock-out': 'Stock out', waste: 'Record waste / spoilage', adjustment: 'Adjust stock' };
const MOVE_LABEL: Record<StockMoveType, string> = {
  sale: 'Sale', restore: 'Returned', 'stock-in': 'Stock in', 'stock-out': 'Stock out', adjustment: 'Adjustment', waste: 'Waste', count: 'Count', purchase: 'Purchase',
};

function MoveModal({ ingredient, action, onClose }: { ingredient: Ingredient; action: Action; onClose: () => void }) {
  const adjustStock = useStore((s) => s.adjustStock);
  const [qty, setQty] = useState('');
  const [note, setNote] = useState('');
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(qty);
    if (!n || (action !== 'adjustment' && n < 0)) return toast.error('Enter a quantity');
    const change = action === 'stock-in' ? n : action === 'adjustment' ? n : -n;
    if (change < 0 && -change > ingredient.currentStock) return toast.error('That’s more than is in stock');
    adjustStock(ingredient.id, change, action, note.trim() || undefined);
    toast.success(`${ingredient.name}: ${change > 0 ? '+' : ''}${change} ${ingredient.unit}`);
    onClose();
  };
  return (
    <Modal open onClose={onClose} title={`${ACTION_LABEL[action]} · ${ingredient.name}`}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-gray-600">Current stock: {ingredient.currentStock.toLocaleString()} {ingredient.unit}</p>
        <Field label={`Quantity (${ingredient.unit})`} hint={action === 'adjustment' ? 'Use a negative number to reduce' : undefined}>
          <Input type="number" step="any" value={qty} onChange={(e) => setQty(e.target.value)} autoFocus />
        </Field>
        <Field label={action === 'waste' ? 'Reason (expired, spilled, damaged…)' : 'Note'}>
          <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <Button type="submit" className="w-full">Save</Button>
      </form>
    </Modal>
  );
}

function IngredientEditor({ ingredient, onClose }: { ingredient: Ingredient; onClose: () => void }) {
  const { upsert, suppliers } = useStore();
  const [i, setI] = useState(ingredient);
  const save = () => {
    if (!i.name.trim()) return toast.error('Name is required');
    upsert('ingredients', i);
    toast.success('Ingredient saved');
    onClose();
  };
  return (
    <Modal open onClose={onClose} title={ingredient.name ? `Edit ${ingredient.name}` : 'New ingredient'}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Name" className="col-span-2"><Input value={i.name} onChange={(e) => setI({ ...i, name: e.target.value })} /></Field>
        <Field label="Unit"><Select value={i.unit} onChange={(e) => setI({ ...i, unit: e.target.value })}>{['g', 'kg', 'ml', 'L', 'pcs'].map((u) => <option key={u}>{u}</option>)}</Select></Field>
        <Field label="Cost per unit (₱)"><Input type="number" step="any" min={0} value={i.cost} onChange={(e) => setI({ ...i, cost: Number(e.target.value) })} /></Field>
        {!ingredient.name && <Field label="Opening stock"><Input type="number" min={0} value={i.currentStock} onChange={(e) => setI({ ...i, currentStock: Number(e.target.value) })} /></Field>}
        <Field label="Reorder level"><Input type="number" min={0} value={i.minStock} onChange={(e) => setI({ ...i, minStock: Number(e.target.value) })} /></Field>
        <Field label="Max / par level"><Input type="number" min={0} value={i.maxStock} onChange={(e) => setI({ ...i, maxStock: Number(e.target.value) })} /></Field>
        <Field label="Expiry date"><Input type="date" value={i.expiryDate ?? ''} onChange={(e) => setI({ ...i, expiryDate: e.target.value || undefined })} /></Field>
        <Field label="Supplier" className="col-span-2">
          <Select value={i.supplierId ?? ''} onChange={(e) => setI({ ...i, supplierId: e.target.value || undefined })}>
            <option value="">—</option>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
        </Field>
      </div>
      <Button className="w-full mt-5" onClick={save}>Save</Button>
    </Modal>
  );
}

function CountSheet() {
  const { ingredients, setStockCount, logActivity } = useStore();
  const [counts, setCounts] = useState<Record<string, string>>({});
  const entered = Object.entries(counts).filter(([, v]) => v !== '');
  const apply = () => {
    entered.forEach(([id, v]) => setStockCount(id, Number(v)));
    logActivity(`Physical count: ${entered.length} items`);
    toast.success(`Updated ${entered.length} items from the count`);
    setCounts({});
  };
  return (
    <div>
      <p className="text-gray-600 mb-4">Enter what you physically counted. Differences are logged as count variances.</p>
      <Table head={['Ingredient', 'System', 'Counted', 'Variance']}>
        {ingredients.map((i) => {
          const v = counts[i.id];
          const diff = v !== undefined && v !== '' ? Number(v) - i.currentStock : null;
          return (
            <tr key={i.id}>
              <td className="font-semibold">{i.name}</td>
              <td>{i.currentStock.toLocaleString()} {i.unit}</td>
              <td><input type="number" min={0} step="any" value={v ?? ''} onChange={(e) => setCounts({ ...counts, [i.id]: e.target.value })} className="w-28 px-2 py-1.5 border border-gray-200 rounded-lg" aria-label={`Counted ${i.name}`} /></td>
              <td className={diff == null ? 'text-gray-300' : diff < 0 ? 'text-red-600' : diff > 0 ? 'text-green-700' : ''}>
                {diff == null ? '—' : `${diff > 0 ? '+' : ''}${diff.toLocaleString()} ${i.unit} (${money(diff * i.cost)})`}
              </td>
            </tr>
          );
        })}
      </Table>
      <Button className="mt-4" disabled={!entered.length} onClick={apply}><ClipboardCheck className="w-4 h-4" /> Apply count ({entered.length})</Button>
    </div>
  );
}

function History() {
  const { stockMoves, ingredients, employees } = useStore();
  const [type, setType] = useState<StockMoveType | 'all'>('all');
  const [ing, setIng] = useState('all');
  const list = stockMoves.filter((m) => (type === 'all' || m.type === type) && (ing === 'all' || m.ingredientId === ing)).slice(0, 300);
  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-4">
        <Select value={type} onChange={(e) => setType(e.target.value as StockMoveType | 'all')} className="!w-48">
          <option value="all">All movements</option>
          {Object.entries(MOVE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
        <Select value={ing} onChange={(e) => setIng(e.target.value)} className="!w-56">
          <option value="all">All ingredients</option>
          {ingredients.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
        </Select>
      </div>
      {list.length === 0 ? (
        <p className="text-center text-gray-500 py-12 bg-white rounded-2xl">No stock movements yet. Sales, deliveries and adjustments show up here.</p>
      ) : (
        <Table head={['When', 'Ingredient', 'Type', 'Change', 'Note', 'By']}>
          {list.map((m) => {
            const i = ingredients.find((x) => x.id === m.ingredientId);
            return (
              <tr key={m.id}>
                <td className="whitespace-nowrap">{format(new Date(m.at), 'MMM d, h:mm a')}</td>
                <td>{i?.name ?? m.ingredientId}</td>
                <td><Badge className={m.type === 'waste' ? 'bg-red-100 text-red-700' : m.change > 0 ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-700'}>{MOVE_LABEL[m.type]}</Badge></td>
                <td className={m.change < 0 ? 'text-red-600' : 'text-green-700'}>{m.change > 0 ? '+' : ''}{m.change.toLocaleString()} {i?.unit}</td>
                <td className="text-gray-500">{m.note}</td>
                <td className="text-gray-500">{employees.find((e) => e.id === m.by)?.firstName ?? '—'}</td>
              </tr>
            );
          })}
        </Table>
      )}
    </div>
  );
}

export default function InventoryPage() {
  const { ingredients, stockMoves, suppliers } = useStore();
  const [tab, setTab] = useState<'stock' | 'count' | 'history'>('stock');
  const [move, setMove] = useState<{ ingredient: Ingredient; action: Action } | null>(null);
  const [editing, setEditing] = useState<Ingredient | null>(null);
  const [filter, setFilter] = useState<'all' | 'low' | 'expiring'>('all');
  const today = new Date();
  const daysLeft = (i: Ingredient) => (i.expiryDate ? differenceInCalendarDays(new Date(i.expiryDate), today) : null);
  const low = ingredients.filter((i) => i.currentStock <= i.minStock);
  const expiring = ingredients.filter((i) => (daysLeft(i) ?? 99) <= 3);
  const value = ingredients.reduce((s, i) => s + i.currentStock * i.cost, 0);
  const wasteValue = stockMoves.filter((m) => m.type === 'waste').reduce((s, m) => s + -m.change * (ingredients.find((i) => i.id === m.ingredientId)?.cost ?? 0), 0);
  const list = (filter === 'low' ? low : filter === 'expiring' ? expiring : ingredients)
    .slice()
    .sort((a, b) => a.currentStock / a.maxStock - b.currentStock / b.maxStock);

  return (
    <div className="p-4 md:p-8">
      <PageHeader
        title="Inventory"
        subtitle="Ingredients are deducted automatically from every online and POS order using each product’s recipe."
        actions={<Button onClick={() => setEditing({ id: `i-${Date.now()}`, name: '', unit: 'g', currentStock: 0, minStock: 0, maxStock: 0, cost: 0 })}><Plus className="w-4 h-4" /> New ingredient</Button>}
      />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <Stat label="Inventory value" value={money(value)} sub={`${ingredients.length} ingredients`} />
        <Stat label="Low stock" value={low.length} sub="at or below reorder level" />
        <Stat label="Expiring ≤ 3 days" value={expiring.length} sub="use first or record waste" />
        <Stat label="Waste recorded" value={money(wasteValue)} sub="all time" />
      </div>

      <Tabs tabs={[{ id: 'stock', label: 'Stock levels' }, { id: 'count', label: 'Physical count' }, { id: 'history', label: 'Inventory history' }]} value={tab} onChange={setTab} />

      {tab === 'count' && <CountSheet />}
      {tab === 'history' && <History />}
      {tab === 'stock' && (
        <>
          <div className="flex gap-2 mb-4">
            {(['all', 'low', 'expiring'] as const).map((f) => (
              <button key={f} onClick={() => setFilter(f)} className={`px-4 py-2 rounded-full text-sm font-medium capitalize ${filter === f ? 'bg-espresso text-cream' : 'bg-white'}`}>{f}</button>
            ))}
          </div>
          <Table head={['Ingredient', 'Stock', 'Level', 'Value', 'Expiry', 'Supplier', '']}>
            {list.map((i) => {
              const pct = Math.min(100, (i.currentStock / (i.maxStock || 1)) * 100);
              const isLow = i.currentStock <= i.minStock;
              const d = daysLeft(i);
              return (
                <tr key={i.id}>
                  <td className="font-semibold">
                    {i.name}
                    {isLow && <Badge className="ml-2 bg-amber-100 text-amber-800"><AlertTriangle className="w-3 h-3" /> Low</Badge>}
                  </td>
                  <td className="whitespace-nowrap">{i.currentStock.toLocaleString()} {i.unit}<p className="text-xs text-gray-400">reorder at {i.minStock.toLocaleString()}</p></td>
                  <td className="w-40">
                    <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${isLow ? 'bg-amber-500' : 'bg-caramel'}`} style={{ width: `${pct}%` }} />
                    </div>
                  </td>
                  <td className="whitespace-nowrap">{money(i.currentStock * i.cost)}</td>
                  <td className="whitespace-nowrap">
                    {i.expiryDate ? (
                      <span className={d! < 0 ? 'text-red-600 font-semibold' : d! <= 3 ? 'text-amber-700 font-semibold' : 'text-gray-600'}>
                        {d! < 0 && <CalendarX className="w-3.5 h-3.5 inline mr-1" />}
                        {format(new Date(i.expiryDate), 'MMM d')}{d! < 0 ? ' (expired)' : d! <= 3 ? ` (${d}d)` : ''}
                      </span>
                    ) : '—'}
                  </td>
                  <td className="text-gray-500">{suppliers.find((s) => s.id === i.supplierId)?.name ?? '—'}</td>
                  <td className="whitespace-nowrap text-right">
                    <Button size="sm" variant="ghost" title="Stock in" aria-label={`Stock in ${i.name}`} onClick={() => setMove({ ingredient: i, action: 'stock-in' })}><ArrowDownToLine className="w-4 h-4" /></Button>
                    <Button size="sm" variant="ghost" title="Stock out" aria-label={`Stock out ${i.name}`} onClick={() => setMove({ ingredient: i, action: 'stock-out' })}><ArrowUpFromLine className="w-4 h-4" /></Button>
                    <Button size="sm" variant="ghost" title="Waste" aria-label={`Record waste for ${i.name}`} onClick={() => setMove({ ingredient: i, action: 'waste' })}><Trash2 className="w-4 h-4" /></Button>
                    <Button size="sm" variant="ghost" title="Adjust" aria-label={`Adjust ${i.name}`} onClick={() => setMove({ ingredient: i, action: 'adjustment' })}><SlidersHorizontal className="w-4 h-4" /></Button>
                    <Button size="sm" variant="ghost" title="Edit" aria-label={`Edit ${i.name}`} onClick={() => setEditing(i)}><Pencil className="w-4 h-4" /></Button>
                  </td>
                </tr>
              );
            })}
          </Table>
        </>
      )}
      {move && <MoveModal {...move} onClose={() => setMove(null)} />}
      {editing && <IngredientEditor ingredient={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
