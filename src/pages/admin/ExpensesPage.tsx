import { useState } from 'react';
import { format, startOfMonth, endOfMonth, subMonths, addMonths } from 'date-fns';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '../../store';
import type { Expense } from '../../types';
import { money } from '../../lib/pricing';
import { Button, Field, Input, PageHeader, Select, Table } from '../../components/ui';

export const EXPENSE_LABEL: Record<Expense['category'], string> = {
  rent: 'Rent', utilities: 'Utilities', supplies: 'Supplies', salaries: 'Salaries', marketing: 'Marketing', maintenance: 'Maintenance', other: 'Other',
};

export default function ExpensesPage() {
  const { expenses, upsert, remove, branches, settings, logActivity } = useStore();
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [form, setForm] = useState({ category: 'supplies' as Expense['category'], amount: '', date: format(new Date(), 'yyyy-MM-dd'), note: '', branchId: settings.currentBranchId });
  const from = format(month, 'yyyy-MM-dd');
  const to = format(endOfMonth(month), 'yyyy-MM-dd');
  const list = expenses.filter((e) => e.date >= from && e.date <= to).sort((a, b) => b.date.localeCompare(a.date));
  const total = list.reduce((s, e) => s + e.amount, 0);
  const byCat = (Object.keys(EXPENSE_LABEL) as Expense['category'][]).map((c) => ({ c, v: list.filter((e) => e.category === c).reduce((s, e) => s + e.amount, 0) })).filter((x) => x.v > 0);

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(form.amount);
    if (!amount || amount <= 0) return toast.error('Enter an amount');
    upsert('expenses', { id: crypto.randomUUID(), category: form.category, amount, date: form.date, note: form.note.trim() || undefined, branchId: form.branchId });
    logActivity(`Recorded ${EXPENSE_LABEL[form.category]} expense ${money(amount)}`);
    toast.success('Expense recorded');
    setForm({ ...form, amount: '', note: '' });
  };

  return (
    <div className="p-4 md:p-8">
      <PageHeader title="Expenses" subtitle="Rent, utilities, supplies and other operating costs feed the profit report." />
      <form onSubmit={add} className="bg-white rounded-2xl shadow-sm p-4 mb-6 grid grid-cols-2 md:grid-cols-6 gap-3 items-end">
        <Field label="Category">
          <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as Expense['category'] })}>
            {Object.entries(EXPENSE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        </Field>
        <Field label="Amount (₱)"><Input type="number" min={0} step="any" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></Field>
        <Field label="Date"><Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
        <Field label="Branch">
          <Select value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })}>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </Select>
        </Field>
        <Field label="Note"><Input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></Field>
        <Button type="submit"><Plus className="w-4 h-4" /> Add</Button>
      </form>

      <div className="flex items-center gap-2 mb-4">
        <Button size="sm" variant="outline" onClick={() => setMonth(subMonths(month, 1))}>←</Button>
        <p className="font-semibold w-36 text-center">{format(month, 'MMMM yyyy')}</p>
        <Button size="sm" variant="outline" onClick={() => setMonth(addMonths(month, 1))}>→</Button>
        <p className="ml-auto text-lg">Total <strong>{money(total)}</strong></p>
      </div>
      {byCat.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-4">
          {byCat.map(({ c, v }) => <span key={c} className="bg-white rounded-full px-3 py-1 text-sm shadow-sm">{EXPENSE_LABEL[c]}: <strong>{money(v)}</strong></span>)}
        </div>
      )}
      {list.length === 0 ? (
        <p className="text-center text-gray-500 py-12 bg-white rounded-2xl">No expenses this month.</p>
      ) : (
        <Table head={['Date', 'Category', 'Note', 'Branch', 'Amount', '']}>
          {list.map((e) => (
            <tr key={e.id}>
              <td>{format(new Date(e.date), 'MMM d')}</td>
              <td>{EXPENSE_LABEL[e.category]}</td>
              <td className="text-gray-600">{e.note ?? '—'}</td>
              <td className="text-gray-500">{branches.find((b) => b.id === e.branchId)?.name ?? '—'}</td>
              <td className="font-semibold">{money(e.amount)}</td>
              <td className="text-right"><Button size="sm" variant="ghost" onClick={() => remove('expenses', e.id)} aria-label="Delete expense"><Trash2 className="w-4 h-4" /></Button></td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}
