import { useMemo, useState } from 'react';
import { eachDayOfInterval, eachMonthOfInterval, eachWeekOfInterval, endOfDay, format, startOfDay, startOfMonth, startOfWeek, subDays } from 'date-fns';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Download, Info } from 'lucide-react';
import { useStore } from '../../store';
import type { Order, PaymentMethod } from '../../types';
import { money, round2 } from '../../lib/pricing';
import { PAYMENT_LABEL, cashCollected, isSale } from '../../lib/orders';
import { consumption, orderCogs } from '../../lib/menu';
import { Button, Card, Input, PageHeader, Select, Stat, Table, Tabs } from '../../components/ui';
import { EXPENSE_LABEL } from './ExpensesPage';

const BAR = '#C4612A'; // deeper brand orange: passes 3:1 on white
// Fixed categorical order (validated palette); every use is also labelled with its value
const SERIES = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4'];

type Range = 'today' | '7d' | '30d' | '90d' | 'custom';
type Tab = 'sales' | 'products' | 'inventory' | 'financial';

function BarCard({ title, sub, data, valueLabel, format: fmt = money }: { title: string; sub?: string; data: Array<{ label: string; value: number; tip?: string }>; valueLabel: string; format?: (n: number) => string }) {
  return (
    <Card title={title}>
      {sub && <p className="text-sm text-gray-500 -mt-3 mb-3">{sub}</p>}
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={data} margin={{ left: -8, right: 8 }}>
          <CartesianGrid vertical={false} stroke="#eee" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: '#6b7280', fontSize: 11 }} interval="preserveStartEnd" minTickGap={8} />
          <YAxis tickLine={false} axisLine={false} tick={{ fill: '#6b7280', fontSize: 11 }} tickFormatter={(v) => (fmt === money ? `₱${v >= 1000 ? `${Math.round(v / 100) / 10}k` : v}` : String(v))} />
          <Tooltip
            cursor={{ fill: 'rgba(0,0,0,0.04)' }}
            formatter={(v) => [fmt(Number(v)), valueLabel]}
            labelFormatter={(l, p) => p?.[0]?.payload?.tip ?? l}
            contentStyle={{ borderRadius: 12, border: '1px solid #eee' }}
          />
          <Bar dataKey="value" fill={BAR} radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </Card>
  );
}

/** Labelled horizontal bars — values are always shown as text */
function Breakdown({ rows, total, fmt = money }: { rows: Array<{ label: string; value: number }>; total: number; fmt?: (n: number) => string }) {
  return (
    <ul className="space-y-3">
      {rows.map((r, k) => (
        <li key={r.label}>
          <div className="flex justify-between text-sm mb-1">
            <span className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: SERIES[k % SERIES.length] }} />{r.label}</span>
            <span className="font-semibold">{fmt(r.value)} <span className="text-gray-400 font-normal">{total ? `${Math.round((r.value / total) * 100)}%` : ''}</span></span>
          </div>
          <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
            <div className="h-full rounded-full" style={{ width: `${total ? (r.value / total) * 100 : 0}%`, background: SERIES[k % SERIES.length] }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function downloadCsv(orders: Order[]) {
  const head = ['Order', 'Date', 'Source', 'Type', 'Status', 'Payment', 'Subtotal', 'Discount', 'VAT', 'Total', 'COGS'];
  const rows = orders.map((o) => [o.orderNumber, o.createdAt, o.source, o.type, o.status, o.paymentMethod, o.subtotal, o.discount, o.tax, o.total, o.cogs ?? '']);
  const csv = [head, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = `brew-bite-sales-${format(new Date(), 'yyyyMMdd')}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export default function ReportsPage() {
  const { orders, products, optionGroups, ingredients, stockMoves, expenses, branches, giftCards } = useStore();
  const [tab, setTab] = useState<Tab>('sales');
  const [range, setRange] = useState<Range>('30d');
  const [custom, setCustom] = useState({ from: format(subDays(new Date(), 13), 'yyyy-MM-dd'), to: format(new Date(), 'yyyy-MM-dd') });
  const [branch, setBranch] = useState('all');
  const [grain, setGrain] = useState<'day' | 'week' | 'month'>('day');

  const { from, to } = useMemo(() => {
    const now = new Date();
    if (range === 'custom') return { from: startOfDay(new Date(custom.from)), to: endOfDay(new Date(custom.to)) };
    const days = { today: 0, '7d': 6, '30d': 29, '90d': 89 }[range];
    return { from: startOfDay(subDays(now, days)), to: endOfDay(now) };
  }, [range, custom]);

  const inRange = (iso: string) => { const d = new Date(iso); return d >= from && d <= to; };
  const scoped = orders.filter((o) => inRange(o.createdAt) && (branch === 'all' || (o.branchId ?? 'b1') === branch));
  const sales = scoped.filter(isSale);
  const refunded = scoped.filter((o) => o.status === 'refunded');
  const revenue = sales.reduce((s, o) => s + o.total, 0);
  const cogsOf = (o: Order) => orderCogs(o, products, optionGroups, ingredients);

  // ---------- Sales ----------
  const buckets = (() => {
    if (range === 'today') {
      return Array.from({ length: 24 }, (_, h) => ({
        label: `${h % 12 || 12}${h < 12 ? 'a' : 'p'}`,
        tip: `${h % 12 || 12}:00 ${h < 12 ? 'AM' : 'PM'}`,
        value: round2(sales.filter((o) => new Date(o.createdAt).getHours() === h).reduce((s, o) => s + o.total, 0)),
      })).filter((_, h) => h >= 6 && h <= 22);
    }
    const interval = { start: from, end: to };
    const starts = grain === 'day' ? eachDayOfInterval(interval) : grain === 'week' ? eachWeekOfInterval(interval, { weekStartsOn: 1 }) : eachMonthOfInterval(interval);
    const keyOf = (d: Date) => (grain === 'day' ? startOfDay(d) : grain === 'week' ? startOfWeek(d, { weekStartsOn: 1 }) : startOfMonth(d)).getTime();
    const sums = new Map<number, number>();
    sales.forEach((o) => { const k = keyOf(new Date(o.createdAt)); sums.set(k, (sums.get(k) ?? 0) + o.total); });
    return starts.map((d) => ({
      label: format(d, grain === 'month' ? 'MMM' : 'MMM d'),
      tip: grain === 'week' ? `Week of ${format(d, 'MMM d')}` : format(d, grain === 'month' ? 'MMMM yyyy' : 'EEE, MMM d'),
      value: round2(sums.get(d.getTime()) ?? 0),
    }));
  })();
  const peak = Array.from({ length: 17 }, (_, k) => k + 6).map((h) => ({
    label: `${h % 12 || 12}${h < 12 ? 'a' : 'p'}`,
    tip: `${h % 12 || 12}:00–${(h + 1) % 12 || 12}:00`,
    value: sales.filter((o) => new Date(o.createdAt).getHours() === h).length,
  }));
  const channel = [
    { label: 'Online', value: sales.filter((o) => o.source === 'online').reduce((s, o) => s + o.total, 0) },
    { label: 'Walk-in (POS)', value: sales.filter((o) => o.source === 'pos').reduce((s, o) => s + o.total, 0) },
  ];
  const methodTotals = new Map<PaymentMethod, number>();
  sales.forEach((o) => (o.payments ?? [{ method: (o.paymentMethod === 'split' ? 'cash' : o.paymentMethod) as PaymentMethod, amount: o.total }]).forEach((p) => methodTotals.set(p.method, (methodTotals.get(p.method) ?? 0) + p.amount)));
  const methods = [...methodTotals.entries()].sort((a, b) => b[1] - a[1]).map(([m, v]) => ({ label: PAYMENT_LABEL[m], value: v }));
  const orderTypes = (['dine-in', 'takeaway', 'delivery'] as const).map((t) => ({ label: t === 'takeaway' ? 'Pick-up / take-out' : t === 'dine-in' ? 'Dine-in' : 'Delivery', value: sales.filter((o) => o.type === t).length }));

  // ---------- Products ----------
  const productRows = products.map((p) => {
    const lines = sales.flatMap((o) => o.items.filter((i) => i.productId === p.id));
    const units = lines.reduce((s, i) => s + i.quantity, 0);
    const rev = lines.reduce((s, i) => s + i.price * i.quantity, 0);
    const cost = consumption(lines, products, optionGroups, ingredients);
    const cogs = [...cost.entries()].reduce((s, [id, q]) => s + q * (ingredients.find((x) => x.id === id)?.cost ?? 0), 0);
    return { p, units, rev, cogs, profit: rev / 1.12 - cogs };
  });
  const best = productRows.slice().sort((a, b) => b.units - a.units);
  const least = productRows.filter((r) => !r.p.archived && r.p.available).sort((a, b) => a.units - b.units).slice(0, 5);
  const tally = (key: 'size' | 'milk' | 'temperature' | 'sugarLevel') => {
    const m = new Map<string, number>();
    sales.forEach((o) => o.items.forEach((i) => { const v = i.customizations[key]; if (v) m.set(v, (m.get(v) ?? 0) + i.quantity); }));
    return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value }));
  };
  const addOnTally = (() => {
    const m = new Map<string, number>();
    sales.forEach((o) => o.items.forEach((i) => i.customizations.addOns.forEach((a) => m.set(a, (m.get(a) ?? 0) + i.quantity))));
    return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value }));
  })();

  // ---------- Inventory ----------
  const used = consumption(sales.flatMap((o) => o.items), products, optionGroups, ingredients);
  const consumptionRows = ingredients.map((i) => ({ i, qty: used.get(i.id) ?? 0 })).filter((r) => r.qty > 0).sort((a, b) => b.qty * b.i.cost - a.qty * a.i.cost);
  const moves = stockMoves.filter((m) => inRange(m.at));
  const waste = moves.filter((m) => m.type === 'waste');
  const wasteValue = waste.reduce((s, m) => s + -m.change * (ingredients.find((i) => i.id === m.ingredientId)?.cost ?? 0), 0);
  const valuation = ingredients.reduce((s, i) => s + i.currentStock * i.cost, 0);
  const moveSummary = (['purchase', 'stock-in', 'stock-out', 'waste', 'adjustment', 'count', 'sale', 'restore'] as const).map((t) => ({
    label: t, count: moves.filter((m) => m.type === t).length,
  })).filter((r) => r.count);

  // ---------- Financial ----------
  const nonCancelled = scoped.filter((o) => o.status !== 'cancelled');
  const gross = nonCancelled.reduce((s, o) => s + o.subtotal + (o.deliveryFee ?? 0), 0);
  const discounts = nonCancelled.reduce((s, o) => s + o.discount, 0);
  const refunds = refunded.reduce((s, o) => s + o.total, 0);
  const netSales = gross - discounts - refunds;
  const vat = sales.reduce((s, o) => s + o.tax, 0);
  const netOfVat = netSales - vat;
  const cogs = nonCancelled.reduce((s, o) => s + cogsOf(o), 0);
  const grossProfit = netOfVat - cogs;
  const fromDay = format(from, 'yyyy-MM-dd');
  const toDay = format(to, 'yyyy-MM-dd');
  const opex = expenses.filter((e) => e.date >= fromDay && e.date <= toDay && (branch === 'all' || (e.branchId ?? 'b1') === branch));
  const opexTotal = opex.reduce((s, e) => s + e.amount, 0);
  const cash = scoped.reduce((s, o) => s + cashCollected(o), 0) - refunds;
  const giftSales = branch === 'all' ? giftCards.filter((g) => inRange(g.createdAt)).reduce((s, g) => s + g.initialBalance, 0) : 0;
  const unpaid = scoped.filter((o) => o.paymentStatus === 'unpaid' && isSale(o)).reduce((s, o) => s + o.total, 0);

  return (
    <div className="p-4 md:p-8">
      <PageHeader title="Reports & analytics" subtitle={`${format(from, 'MMM d, yyyy')} – ${format(to, 'MMM d, yyyy')}`} actions={<Button variant="outline" onClick={() => downloadCsv(scoped)}><Download className="w-4 h-4" /> Export CSV</Button>} />

      <div className="flex flex-wrap items-center gap-2 mb-6">
        {(['today', '7d', '30d', '90d', 'custom'] as Range[]).map((r) => (
          <button key={r} onClick={() => setRange(r)} className={`px-4 py-2 rounded-full text-sm font-medium ${range === r ? 'bg-espresso text-cream' : 'bg-white hover:bg-caramel/10'}`}>
            {r === 'today' ? 'Today' : r === 'custom' ? 'Custom' : `Last ${r.replace('d', ' days')}`}
          </button>
        ))}
        {range === 'custom' && (
          <>
            <Input type="date" value={custom.from} onChange={(e) => setCustom({ ...custom, from: e.target.value })} className="!w-40" aria-label="From" />
            <Input type="date" value={custom.to} onChange={(e) => setCustom({ ...custom, to: e.target.value })} className="!w-40" aria-label="To" />
          </>
        )}
        <Select value={branch} onChange={(e) => setBranch(e.target.value)} className="!w-48 ml-auto">
          <option value="all">All branches</option>
          {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </Select>
      </div>

      <Tabs<Tab> tabs={[{ id: 'sales', label: 'Sales' }, { id: 'products', label: 'Products' }, { id: 'inventory', label: 'Inventory' }, { id: 'financial', label: 'Financial' }]} value={tab} onChange={setTab} />

      {orders.length === 0 && (
        <p className="mb-6 bg-amber-50 text-amber-900 rounded-xl p-4 text-sm">No orders yet. Load sample history from <strong>Settings → Demo data</strong> to explore the reports.</p>
      )}

      {tab === 'sales' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Stat label="Sales revenue" value={money(revenue)} sub="excl. cancelled & refunded" />
            <Stat label="Transactions" value={sales.length.toLocaleString()} />
            <Stat label="Average order value" value={money(sales.length ? revenue / sales.length : 0)} />
            <Stat label="Items sold" value={sales.reduce((s, o) => s + o.items.reduce((t, i) => t + i.quantity, 0), 0).toLocaleString()} />
          </div>
          <div>
            {range !== 'today' && (
              <div className="flex gap-1 mb-2 justify-end">
                {(['day', 'week', 'month'] as const).map((g) => (
                  <button key={g} onClick={() => setGrain(g)} className={`px-3 py-1 rounded-full text-xs font-semibold capitalize ${grain === g ? 'bg-espresso text-cream' : 'bg-white'}`}>{g === 'day' ? 'Daily' : g === 'week' ? 'Weekly' : 'Monthly'}</button>
                ))}
              </div>
            )}
            <BarCard title={range === 'today' ? 'Revenue by hour' : `${grain === 'day' ? 'Daily' : grain === 'week' ? 'Weekly' : 'Monthly'} revenue`} data={buckets} valueLabel="Revenue" />
          </div>
          <div className="grid lg:grid-cols-3 gap-6">
            <Card title="Online vs walk-in"><Breakdown rows={channel} total={revenue} /></Card>
            <Card title="Payment methods"><Breakdown rows={methods} total={methods.reduce((s, m) => s + m.value, 0)} /></Card>
            <Card title="Order types"><Breakdown rows={orderTypes} total={sales.length} fmt={(n) => `${n} orders`} /></Card>
          </div>
          <BarCard title="Peak sales hours" sub="Number of orders by hour of day" data={peak} valueLabel="Orders" format={(n) => String(n)} />
        </div>
      )}

      {tab === 'products' && (
        <div className="space-y-6">
          <Card title="Product performance">
            <Table head={['#', 'Product', 'Units', 'Revenue', 'Ingredient cost', 'Gross profit', 'Margin']}>
              {best.map((r, k) => (
                <tr key={r.p.id}>
                  <td className="text-gray-400">{k + 1}</td>
                  <td className="font-semibold">{r.p.name}<p className="text-xs text-gray-400 font-normal">{r.p.category}</p></td>
                  <td>{r.units}</td>
                  <td>{money(r.rev)}</td>
                  <td>{money(r.cogs)}</td>
                  <td className="font-semibold">{money(r.profit)}</td>
                  <td>{r.rev ? `${Math.round((r.profit / (r.rev / 1.12)) * 100)}%` : '—'}</td>
                </tr>
              ))}
            </Table>
          </Card>
          <div className="grid lg:grid-cols-2 gap-6">
            <Card title="Least-selling products">
              <Breakdown rows={least.map((r) => ({ label: r.p.name, value: r.units }))} total={Math.max(1, ...best.map((r) => r.units))} fmt={(n) => `${n} sold`} />
            </Card>
            <Card title="Most popular sizes"><Breakdown rows={tally('size')} total={tally('size').reduce((s, r) => s + r.value, 0)} fmt={(n) => `${n} drinks`} /></Card>
            <Card title="Most popular add-ons">
              {addOnTally.length ? <Breakdown rows={addOnTally} total={addOnTally.reduce((s, r) => s + r.value, 0)} fmt={(n) => `${n}×`} /> : <p className="text-gray-500 text-sm">No add-ons sold in this period.</p>}
            </Card>
            <Card title="Milk & temperature">
              <Breakdown rows={[...tally('milk'), ...tally('temperature')]} total={tally('temperature').reduce((s, r) => s + r.value, 0)} fmt={(n) => `${n} drinks`} />
            </Card>
          </div>
        </div>
      )}

      {tab === 'inventory' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Stat label="Inventory valuation" value={money(valuation)} sub="current stock × unit cost" />
            <Stat label="Ingredients consumed" value={money([...used.entries()].reduce((s, [id, q]) => s + q * (ingredients.find((i) => i.id === id)?.cost ?? 0), 0))} sub="by sales in period" />
            <Stat label="Wastage" value={money(wasteValue)} sub={`${waste.length} records`} />
            <Stat label="Low-stock ingredients" value={ingredients.filter((i) => i.currentStock <= i.minStock).length} />
          </div>
          <Card title="Ingredient consumption">
            <Table head={['Ingredient', 'Used', 'Cost', 'In stock', 'Days left at this rate']}>
              {consumptionRows.map(({ i, qty }) => {
                const days = Math.max(1, (to.getTime() - from.getTime()) / 86400000);
                const perDay = qty / days;
                return (
                  <tr key={i.id}>
                    <td className="font-semibold">{i.name}</td>
                    <td>{Math.round(qty).toLocaleString()} {i.unit}</td>
                    <td>{money(qty * i.cost)}</td>
                    <td>{i.currentStock.toLocaleString()} {i.unit}</td>
                    <td className={perDay && i.currentStock / perDay < 7 ? 'text-red-600 font-semibold' : ''}>{perDay ? Math.floor(i.currentStock / perDay) : '—'}</td>
                  </tr>
                );
              })}
            </Table>
          </Card>
          <div className="grid lg:grid-cols-2 gap-6">
            <Card title="Wastage report">
              {waste.length === 0 ? <p className="text-gray-500 text-sm">No waste recorded in this period.</p> : (
                <ul className="divide-y text-sm">
                  {waste.map((m) => {
                    const i = ingredients.find((x) => x.id === m.ingredientId);
                    return <li key={m.id} className="py-2 flex justify-between gap-3"><span>{format(new Date(m.at), 'MMM d')} · {i?.name} · {-m.change} {i?.unit}{m.note ? ` — ${m.note}` : ''}</span><span className="font-semibold">{money(-m.change * (i?.cost ?? 0))}</span></li>;
                  })}
                </ul>
              )}
            </Card>
            <Card title="Stock movement">
              {moveSummary.length === 0 ? <p className="text-gray-500 text-sm">No stock movements in this period.</p> : (
                <Breakdown rows={moveSummary.map((m) => ({ label: m.label, value: m.count }))} total={moveSummary.reduce((s, m) => s + m.count, 0)} fmt={(n) => `${n} entries`} />
              )}
            </Card>
          </div>
        </div>
      )}

      {tab === 'financial' && (
        <div className="space-y-6">
          <div className="bg-sky-50 text-sky-900 rounded-xl p-4 text-sm flex gap-3">
            <Info className="w-5 h-5 shrink-0" />
            <p><strong>Sales revenue</strong> is what customers were charged. <strong>Cash collected</strong> is money actually received (unpaid pay-on-pickup orders and gift-card redemptions are excluded). <strong>Profit</strong> subtracts VAT, ingredient costs and operating expenses.</p>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Stat label="Sales revenue" value={money(netSales)} sub="gross − discounts − refunds" />
            <Stat label="Cash collected" value={money(cash + giftSales)} sub={`incl. ${money(giftSales)} gift card sales · ${money(unpaid)} still unpaid`} />
            <Stat label="Estimated net profit" value={money(grossProfit - opexTotal)} sub="gross profit − operating expenses" />
          </div>
          <Card title="Profit & loss">
            <table className="w-full text-sm max-w-xl">
              <tbody className="[&_td]:py-1.5">
                <tr><td>Gross sales</td><td className="text-right">{money(gross)}</td></tr>
                <tr className="text-gray-600"><td className="pl-4">Less discounts</td><td className="text-right">−{money(discounts)}</td></tr>
                <tr className="text-gray-600"><td className="pl-4">Less refunds</td><td className="text-right">−{money(refunds)}</td></tr>
                <tr className="font-semibold border-t"><td>Net sales</td><td className="text-right">{money(netSales)}</td></tr>
                <tr className="text-gray-600"><td className="pl-4">Less output VAT</td><td className="text-right">−{money(vat)}</td></tr>
                <tr className="font-semibold border-t"><td>Net revenue (ex-VAT)</td><td className="text-right">{money(netOfVat)}</td></tr>
                <tr className="text-gray-600"><td className="pl-4">Less cost of goods sold</td><td className="text-right">−{money(cogs)}</td></tr>
                <tr className="font-semibold border-t"><td>Gross profit <span className="text-gray-400 font-normal">({netOfVat ? Math.round((grossProfit / netOfVat) * 100) : 0}%)</span></td><td className="text-right">{money(grossProfit)}</td></tr>
                {(Object.keys(EXPENSE_LABEL) as Array<keyof typeof EXPENSE_LABEL>).map((c) => {
                  const v = opex.filter((e) => e.category === c).reduce((s, e) => s + e.amount, 0);
                  return v ? <tr key={c} className="text-gray-600"><td className="pl-4">Less {EXPENSE_LABEL[c].toLowerCase()}</td><td className="text-right">−{money(v)}</td></tr> : null;
                })}
                <tr className="font-bold border-t text-base"><td>Estimated net profit</td><td className={`text-right ${grossProfit - opexTotal < 0 ? 'text-red-600' : 'text-green-700'}`}>{money(grossProfit - opexTotal)}</td></tr>
              </tbody>
            </table>
          </Card>
        </div>
      )}
    </div>
  );
}
