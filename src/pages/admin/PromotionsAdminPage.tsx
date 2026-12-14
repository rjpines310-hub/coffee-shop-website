import { useState } from 'react';
import { format } from 'date-fns';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '../../store';
import type { GiftCard, Promotion } from '../../types';
import { money } from '../../lib/pricing';
import { isLive, promoSchedule } from '../../lib/promotions';
import { Badge, Button, Field, Input, Modal, PageHeader, Select, Table, Tabs, Textarea, Toggle } from '../../components/ui';

const KIND_LABEL: Record<Promotion['kind'], string> = { code: 'Discount code', 'happy-hour': 'Happy hour', bundle: 'Bundle', seasonal: 'Seasonal offer' };

function PromoEditor({ promo, onClose }: { promo: Promotion; onClose: () => void }) {
  const { upsert, categories, products } = useStore();
  const [p, setP] = useState(promo);
  const save = () => {
    if (!p.name.trim()) return toast.error('Name is required');
    if (p.kind === 'code' && !p.code?.trim()) return toast.error('Enter a code');
    if (p.kind === 'bundle' && ((p.bundleProductIds?.length ?? 0) < 2 || !p.bundlePrice)) return toast.error('Pick at least two products and a bundle price');
    if (p.kind !== 'bundle' && p.value <= 0) return toast.error('Enter a discount value');
    upsert('promotions', { ...p, code: p.code?.trim().toUpperCase() });
    toast.success('Promotion saved');
    onClose();
  };
  return (
    <Modal open onClose={onClose} title={promo.name ? `Edit ${promo.name}` : 'New promotion'} wide>
      <div className="grid md:grid-cols-2 gap-4">
        <Field label="Type">
          <Select value={p.kind} onChange={(e) => setP({ ...p, kind: e.target.value as Promotion['kind'] })}>
            {Object.entries(KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        </Field>
        <Field label="Name"><Input value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} /></Field>
        <Field label="Description (shown to customers)" className="md:col-span-2"><Textarea rows={2} value={p.description} onChange={(e) => setP({ ...p, description: e.target.value })} /></Field>

        {p.kind === 'code' && <Field label="Code"><Input value={p.code ?? ''} onChange={(e) => setP({ ...p, code: e.target.value })} className="uppercase" /></Field>}
        {p.kind !== 'bundle' && (
          <>
            <Field label="Discount">
              <div className="flex gap-2">
                <Select value={p.discountType} onChange={(e) => setP({ ...p, discountType: e.target.value as Promotion['discountType'] })} className="!w-28">
                  <option value="percent">%</option>
                  <option value="fixed">₱</option>
                </Select>
                <Input type="number" min={0} value={p.value} onChange={(e) => setP({ ...p, value: Number(e.target.value) })} />
              </div>
            </Field>
            <Field label="Minimum spend (optional)"><Input type="number" min={0} value={p.minSpend ?? ''} onChange={(e) => setP({ ...p, minSpend: e.target.value ? Number(e.target.value) : undefined })} /></Field>
          </>
        )}
        {(p.kind === 'happy-hour' || p.kind === 'seasonal') && (
          <Field label="Applies to category">
            <Select value={p.category ?? ''} onChange={(e) => setP({ ...p, category: e.target.value || undefined })}>
              <option value="">Everything</option>
              {categories.map((c) => <option key={c}>{c}</option>)}
            </Select>
          </Field>
        )}
        {p.kind === 'happy-hour' && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="From hour (0–23)"><Input type="number" min={0} max={23} value={p.startHour ?? 14} onChange={(e) => setP({ ...p, startHour: Number(e.target.value) })} /></Field>
            <Field label="Until hour"><Input type="number" min={1} max={24} value={p.endHour ?? 17} onChange={(e) => setP({ ...p, endHour: Number(e.target.value) })} /></Field>
          </div>
        )}
        {p.kind === 'bundle' && (
          <>
            <Field label="Products in bundle" className="md:col-span-2">
              <div className="flex flex-wrap gap-2">
                {products.filter((x) => !x.archived).map((x) => {
                  const on = p.bundleProductIds?.includes(x.id);
                  return (
                    <button key={x.id} type="button" onClick={() => setP({ ...p, bundleProductIds: on ? p.bundleProductIds!.filter((id) => id !== x.id) : [...(p.bundleProductIds ?? []), x.id] })}
                      className={`px-3 py-1.5 rounded-full text-sm border ${on ? 'bg-espresso text-cream border-espresso' : 'border-gray-200'}`}>
                      {x.name}
                    </button>
                  );
                })}
              </div>
            </Field>
            <Field label="Bundle price (₱)"><Input type="number" min={0} value={p.bundlePrice ?? ''} onChange={(e) => setP({ ...p, bundlePrice: Number(e.target.value) })} /></Field>
            <Field label="Image URL (optional)"><Input value={p.image ?? ''} onChange={(e) => setP({ ...p, image: e.target.value || undefined })} /></Field>
          </>
        )}
        <Field label="Starts (optional)"><Input type="date" value={p.startsAt ?? ''} onChange={(e) => setP({ ...p, startsAt: e.target.value || undefined })} /></Field>
        <Field label="Ends (optional)"><Input type="date" value={p.endsAt ?? ''} onChange={(e) => setP({ ...p, endsAt: e.target.value || undefined })} /></Field>
        <label className="flex items-center gap-2 text-sm"><Toggle label="Active" on={p.active} onChange={(v) => setP({ ...p, active: v })} /> Active</label>
      </div>
      <Button className="w-full mt-5" onClick={save}>Save promotion</Button>
    </Modal>
  );
}

function GiftCards() {
  const { giftCards, issueGiftCard, upsert } = useStore();
  const [amount, setAmount] = useState('500');
  const [name, setName] = useState('');
  const issue = () => {
    const n = Number(amount);
    if (n < 100 || !name.trim()) return toast.error('Enter a name and at least ₱100');
    const seg = () => Math.random().toString(36).slice(2, 6).toUpperCase();
    issueGiftCard({ id: crypto.randomUUID(), code: `GC-${seg()}-${seg()}`, initialBalance: n, balance: n, purchaserName: name.trim(), createdAt: new Date().toISOString(), paymentMethod: 'cash' });
    toast.success('Gift card issued');
    setName('');
  };
  const outstanding = giftCards.reduce((s, g) => s + g.balance, 0);
  return (
    <div>
      <div className="bg-white rounded-2xl shadow-sm p-4 mb-4 flex flex-wrap gap-2 items-end">
        <Field label="Buyer name" className="flex-1 min-w-40"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Amount"><Input type="number" min={100} value={amount} onChange={(e) => setAmount(e.target.value)} className="!w-32" /></Field>
        <Button onClick={issue}>Issue (paid in cash)</Button>
      </div>
      <p className="text-sm text-gray-600 mb-3">Outstanding balance (a liability until redeemed): <strong>{money(outstanding)}</strong></p>
      <Table head={['Code', 'Buyer', 'Issued', 'Value', 'Balance', '']}>
        {giftCards.slice().reverse().map((g: GiftCard) => (
          <tr key={g.id}>
            <td className="font-mono font-semibold">{g.code}</td>
            <td>{g.purchaserName}{g.recipientName && <p className="text-gray-500">for {g.recipientName}</p>}</td>
            <td>{format(new Date(g.createdAt), 'MMM d, yyyy')}</td>
            <td>{money(g.initialBalance)}</td>
            <td className="font-semibold">{money(g.balance)}</td>
            <td className="text-right">{g.balance > 0 && <Button size="sm" variant="ghost" onClick={() => { if (window.confirm('Void this gift card balance?')) upsert('giftCards', { ...g, balance: 0 }); }}>Void</Button>}</td>
          </tr>
        ))}
      </Table>
    </div>
  );
}

export default function PromotionsAdminPage() {
  const { promotions, remove, upsert, orders } = useStore();
  const [tab, setTab] = useState<'promos' | 'gift'>('promos');
  const [editing, setEditing] = useState<Promotion | null>(null);
  const uses = (p: Promotion) => orders.filter((o) => o.promoLabel?.includes(p.name) || (p.code && o.promoCode === p.code)).length;

  return (
    <div className="p-4 md:p-8">
      <PageHeader
        title="Promotions"
        subtitle="Discount codes, bundles, happy hours and seasonal offers apply automatically online and at the POS."
        actions={tab === 'promos' && <Button onClick={() => setEditing({ id: crypto.randomUUID(), name: '', description: '', kind: 'code', discountType: 'percent', value: 10, active: true })}><Plus className="w-4 h-4" /> New promotion</Button>}
      />
      <Tabs tabs={[{ id: 'promos', label: 'Promotions' }, { id: 'gift', label: 'Gift cards' }]} value={tab} onChange={setTab} />
      {tab === 'gift' ? <GiftCards /> : (
        <Table head={['Promotion', 'Type', 'Offer', 'When', 'Used', 'Active', '']}>
          {promotions.map((p) => (
            <tr key={p.id}>
              <td><p className="font-semibold">{p.name}</p>{p.code && <p className="font-mono text-gray-500">{p.code}</p>}</td>
              <td>{KIND_LABEL[p.kind]}</td>
              <td className="whitespace-nowrap">
                {p.kind === 'bundle' ? `Bundle ${money(p.bundlePrice ?? 0)}` : p.discountType === 'percent' ? `${p.value}% off` : `${money(p.value)} off`}
                {p.category && <p className="text-gray-500">{p.category}</p>}
                {p.minSpend && <p className="text-gray-500">min {money(p.minSpend)}</p>}
              </td>
              <td className="whitespace-nowrap">{promoSchedule(p)} {isLive(p) && <Badge className="bg-green-100 text-green-800">Live</Badge>}</td>
              <td>{uses(p)}</td>
              <td><Toggle label={`${p.name} active`} on={p.active} onChange={(v) => upsert('promotions', { ...p, active: v })} /></td>
              <td className="text-right whitespace-nowrap">
                <Button size="sm" variant="ghost" onClick={() => setEditing(p)} aria-label={`Edit ${p.name}`}><Pencil className="w-4 h-4" /></Button>
                <Button size="sm" variant="ghost" onClick={() => { if (window.confirm(`Delete ${p.name}?`)) remove('promotions', p.id); }} aria-label={`Delete ${p.name}`}><Trash2 className="w-4 h-4" /></Button>
              </td>
            </tr>
          ))}
        </Table>
      )}
      {editing && <PromoEditor promo={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
