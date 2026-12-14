import { useState } from 'react';
import { Save, Database, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '../../store';
import type { Settings } from '../../types';
import { DAY_NAMES } from '../../lib/hours';
import { PAYMENT_LABEL } from '../../lib/orders';
import { generateDemoHistory } from '../../lib/demo';
import { Button, Card, Field, Input, PageHeader, Toggle } from '../../components/ui';

export default function SettingsPage() {
  const { settings, updateSettings, orders, products, optionGroups, ingredients, employees, branches, importDemo } = useStore();
  const [s, setS] = useState<Settings>(settings);
  const dirty = JSON.stringify(s) !== JSON.stringify(settings);
  const num = (k: keyof Settings) => (e: React.ChangeEvent<HTMLInputElement>) => setS({ ...s, [k]: Number(e.target.value) });
  const str = (k: keyof Settings) => (e: React.ChangeEvent<HTMLInputElement>) => setS({ ...s, [k]: e.target.value });
  const hasDemo = orders.some((o) => o.id.startsWith('DEMO-'));

  const save = () => {
    updateSettings(s);
    toast.success('Settings saved');
  };

  return (
    <div className="p-4 md:p-8 max-w-5xl">
      <PageHeader title="Settings" subtitle="Store details, taxes, payments and operating hours." actions={<Button onClick={save} disabled={!dirty}><Save className="w-4 h-4" /> Save changes</Button>} />

      <div className="space-y-6">
        <Card title="Store details">
          <div className="grid md:grid-cols-2 gap-4">
            <Field label="Store name"><Input value={s.storeName} onChange={str('storeName')} /></Field>
            <Field label="Tagline"><Input value={s.tagline} onChange={str('tagline')} /></Field>
            <Field label="Street address"><Input value={s.address} onChange={str('address')} /></Field>
            <Field label="City"><Input value={s.city} onChange={str('city')} /></Field>
            <Field label="Phone"><Input value={s.phone} onChange={str('phone')} /></Field>
            <Field label="Email"><Input type="email" value={s.email} onChange={str('email')} /></Field>
            <Field label="Map search" hint="Used for the map on the Visit page"><Input value={s.mapQuery} onChange={str('mapQuery')} /></Field>
          </div>
        </Card>

        <Card title="Operating hours">
          <div className="space-y-2">
            {s.hours.map((h, d) => (
              <div key={d} className="flex flex-wrap items-center gap-3">
                <span className="w-28 font-medium">{DAY_NAMES[d]}</span>
                <Toggle label={`Open on ${DAY_NAMES[d]}`} on={!h.closed} onChange={(v) => setS({ ...s, hours: s.hours.map((x, i) => (i === d ? { ...x, closed: !v } : x)) })} />
                {h.closed ? <span className="text-gray-400">Closed</span> : (
                  <>
                    <Input type="time" value={h.open} onChange={(e) => setS({ ...s, hours: s.hours.map((x, i) => (i === d ? { ...x, open: e.target.value } : x)) })} className="!w-32" aria-label={`${DAY_NAMES[d]} opens`} />
                    <span>to</span>
                    <Input type="time" value={h.close} onChange={(e) => setS({ ...s, hours: s.hours.map((x, i) => (i === d ? { ...x, close: e.target.value } : x)) })} className="!w-32" aria-label={`${DAY_NAMES[d]} closes`} />
                  </>
                )}
              </div>
            ))}
          </div>
        </Card>

        <div className="grid md:grid-cols-2 gap-6">
          <Card title="Taxes & discounts">
            <div className="space-y-3">
              <Field label="VAT rate (%)" hint="Menu prices include VAT"><Input type="number" min={0} step="0.5" value={Math.round(s.vatRate * 1000) / 10} onChange={(e) => setS({ ...s, vatRate: Number(e.target.value) / 100 })} /></Field>
              <Field label="Senior / PWD discount (%)"><Input type="number" min={0} value={Math.round(s.seniorPwdRate * 100)} onChange={(e) => setS({ ...s, seniorPwdRate: Number(e.target.value) / 100 })} /></Field>
            </div>
          </Card>

          <Card title="Payment methods">
            <div className="space-y-3">
              {(Object.keys(s.paymentMethods) as Array<keyof Settings['paymentMethods']>).map((m) => (
                <label key={m} className="flex items-center justify-between">
                  <span>{PAYMENT_LABEL[m]}</span>
                  <Toggle label={PAYMENT_LABEL[m]} on={s.paymentMethods[m]} onChange={(v) => setS({ ...s, paymentMethods: { ...s.paymentMethods, [m]: v } })} />
                </label>
              ))}
              <p className="text-xs text-gray-500">GCash, Maya and card go through the payment step (PayMongo-ready); cash is collected on pick-up or delivery.</p>
            </div>
          </Card>

          <Card title="Delivery">
            <div className="space-y-3">
              <label className="flex items-center justify-between"><span>Offer delivery</span><Toggle label="Offer delivery" on={s.deliveryEnabled} onChange={(v) => setS({ ...s, deliveryEnabled: v })} /></label>
              <Field label="Delivery fee (₱)"><Input type="number" min={0} value={s.deliveryFee} onChange={num('deliveryFee')} /></Field>
              <Field label="Free delivery from (₱)"><Input type="number" min={0} value={s.freeDeliveryMin} onChange={num('freeDeliveryMin')} /></Field>
            </div>
          </Card>

          <Card title="Loyalty & membership">
            <div className="grid grid-cols-2 gap-3">
              <Field label="₱ spent per point"><Input type="number" min={1} value={s.pesosPerPoint} onChange={num('pesosPerPoint')} /></Field>
              <Field label="Point value (₱)"><Input type="number" min={0} step="0.1" value={s.pointValue} onChange={num('pointValue')} /></Field>
              <Field label="Silver at (₱ lifetime)"><Input type="number" min={0} value={s.tierThresholds.silver} onChange={(e) => setS({ ...s, tierThresholds: { ...s.tierThresholds, silver: Number(e.target.value) } })} /></Field>
              <Field label="Gold at (₱ lifetime)"><Input type="number" min={0} value={s.tierThresholds.gold} onChange={(e) => setS({ ...s, tierThresholds: { ...s.tierThresholds, gold: Number(e.target.value) } })} /></Field>
              <Field label="Silver discount (%)"><Input type="number" min={0} value={Math.round(s.tierDiscounts.silver * 100)} onChange={(e) => setS({ ...s, tierDiscounts: { ...s.tierDiscounts, silver: Number(e.target.value) / 100 } })} /></Field>
              <Field label="Gold discount (%)"><Input type="number" min={0} value={Math.round(s.tierDiscounts.gold * 100)} onChange={(e) => setS({ ...s, tierDiscounts: { ...s.tierDiscounts, gold: Number(e.target.value) / 100 } })} /></Field>
            </div>
          </Card>
        </div>

        <Card title="Inventory deduction">
          <div className="space-y-2">
            {([['placed', 'When the order is placed', 'Reserves ingredients immediately; cancelling before preparation returns them.'], ['completed', 'When the order is completed', 'Deducts only once the order is fulfilled.']] as const).map(([v, label, help]) => (
              <label key={v} className="flex items-start gap-3 p-3 rounded-xl border cursor-pointer has-[:checked]:border-caramel has-[:checked]:bg-caramel/5">
                <input type="radio" name="deduct" checked={s.stockDeduction === v} onChange={() => setS({ ...s, stockDeduction: v })} className="mt-1 accent-caramel" />
                <span><span className="font-semibold block">{label}</span><span className="text-sm text-gray-500">{help}</span></span>
              </label>
            ))}
          </div>
        </Card>

        <Card title="Demo data">
          <p className="text-sm text-gray-600 mb-4">Everything is stored in this browser. Load 30 days of sample sales, expenses and attendance to explore reports, or reset to a fresh install.</p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="dark"
              disabled={hasDemo}
              onClick={() => {
                importDemo(generateDemoHistory(30, products, optionGroups, ingredients, employees, branches.map((b) => b.id)));
                toast.success('Loaded 30 days of sample history');
              }}
            >
              <Database className="w-4 h-4" /> {hasDemo ? 'Sample history loaded' : 'Load sample history'}
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (!window.confirm('Erase ALL data (orders, customers, edits) and start fresh?')) return;
                localStorage.removeItem('coffee-shop-storage');
                window.location.href = '/';
              }}
            >
              <RotateCcw className="w-4 h-4" /> Reset all data
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
