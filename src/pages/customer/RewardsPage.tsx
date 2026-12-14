import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Coffee, Gift, Sparkles, Star, Crown, Copy } from 'lucide-react';
import { toast } from 'sonner';
import { useStore, useCurrentCustomer } from '../../store';
import type { Customer, GiftCard, MembershipLevel, PaymentMethod } from '../../types';
import { money } from '../../lib/pricing';
import { PAYMENT_LABEL } from '../../lib/orders';
import { Button, Field, Input, Select, Textarea } from '../../components/ui';
import { Reveal } from '../../components/Reveal';

const TIER_STYLE: Record<MembershipLevel, string> = {
  bronze: 'from-[#8a5a3b] to-[#5b3a26]',
  silver: 'from-[#8e9aa6] to-[#4b5560]',
  gold: 'from-[#d9a441] to-[#8a6420]',
};

export function MembershipCard({ customer }: { customer: Customer }) {
  const settings = useStore((s) => s.settings);
  const { silver, gold } = settings.tierThresholds;
  const next = customer.membershipLevel === 'bronze' ? { name: 'Silver', at: silver } : customer.membershipLevel === 'silver' ? { name: 'Gold', at: gold } : null;
  const from = customer.membershipLevel === 'silver' ? silver : 0;
  const pct = next ? Math.min(100, ((customer.totalSpent - from) / (next.at - from)) * 100) : 100;

  return (
    <div className={`relative overflow-hidden rounded-3xl p-6 text-white bg-gradient-to-br ${TIER_STYLE[customer.membershipLevel]} shadow-xl`}>
      <div className="grain absolute inset-0 opacity-20 mix-blend-overlay" aria-hidden />
      <div className="relative flex items-start justify-between gap-4">
        <div>
          <p className="uppercase tracking-[.3em] text-xs text-white/70">brew&amp;bite member</p>
          <p className="text-2xl font-black capitalize flex items-center gap-2 mt-1">
            <Crown className="w-6 h-6" /> {customer.membershipLevel}
          </p>
          <p className="text-white/80 text-sm">{customer.firstName} {customer.lastName}</p>
        </div>
        <div className="text-right">
          <p className="text-4xl font-black">{customer.loyaltyPoints}</p>
          <p className="text-white/70 text-sm">points · worth {money(customer.loyaltyPoints * settings.pointValue)}</p>
        </div>
      </div>
      <div className="relative mt-6">
        <div className="h-2 bg-white/20 rounded-full overflow-hidden">
          <div className="h-full bg-white rounded-full" style={{ width: `${pct}%` }} />
        </div>
        <p className="text-xs text-white/80 mt-2">
          {next ? `Spend ${money(Math.max(0, next.at - customer.totalSpent))} more to reach ${next.name}` : 'You’re at our top tier — thank you!'}
          {settings.tierDiscounts[customer.membershipLevel] > 0 && ` · ${Math.round(settings.tierDiscounts[customer.membershipLevel] * 100)}% off every order`}
        </p>
      </div>
    </div>
  );
}

function GiftCardShop() {
  const { issueGiftCard, settings } = useStore();
  const customer = useCurrentCustomer();
  const [amount, setAmount] = useState(1000);
  const [form, setForm] = useState({ purchaser: customer ? `${customer.firstName} ${customer.lastName}` : '', recipient: '', message: '', method: 'gcash' as PaymentMethod });
  const [issued, setIssued] = useState<GiftCard | null>(null);
  const methods = (Object.keys(settings.paymentMethods) as Array<keyof typeof settings.paymentMethods>).filter((m) => settings.paymentMethods[m] && m !== 'cash');

  const buy = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.purchaser.trim()) return toast.error('Please enter your name');
    if (amount < 100) return toast.error('Minimum gift card is ₱100');
    const seg = () => Math.random().toString(36).slice(2, 6).toUpperCase();
    const card: GiftCard = {
      id: crypto.randomUUID(),
      code: `GC-${seg()}-${seg()}`,
      initialBalance: amount,
      balance: amount,
      purchaserName: form.purchaser.trim(),
      recipientName: form.recipient.trim() || undefined,
      message: form.message.trim() || undefined,
      createdAt: new Date().toISOString(),
      paymentMethod: form.method,
    };
    issueGiftCard(card);
    setIssued(card);
    toast.success('Gift card purchased!');
  };

  if (issued) {
    return (
      <div className="bg-gradient-to-br from-espresso to-coffee text-cream rounded-3xl p-8 text-center">
        <Gift className="w-10 h-10 mx-auto text-caramel mb-3" />
        <p className="text-sm text-cream/70">{issued.recipientName ? `For ${issued.recipientName}` : 'Your gift card'}</p>
        <p className="text-4xl font-black my-2">{money(issued.balance)}</p>
        <button
          onClick={() => { navigator.clipboard?.writeText(issued.code); toast.success('Code copied'); }}
          className="inline-flex items-center gap-2 font-mono text-xl bg-white/10 rounded-xl px-4 py-2 hover:bg-white/20"
        >
          {issued.code} <Copy className="w-4 h-4" />
        </button>
        {issued.message && <p className="italic text-cream/80 mt-4">“{issued.message}”</p>}
        <p className="text-xs text-cream/60 mt-4">Redeem at checkout or show this code at the counter.</p>
        <Button variant="outline" className="mt-6" onClick={() => setIssued(null)}>Buy another</Button>
      </div>
    );
  }

  return (
    <form onSubmit={buy} className="bg-white rounded-3xl shadow-md p-6 space-y-4">
      <div className="flex flex-wrap gap-2">
        {[500, 1000, 2000, 5000].map((a) => (
          <button key={a} type="button" onClick={() => setAmount(a)} className={`px-4 py-2 rounded-full border font-semibold ${amount === a ? 'bg-espresso text-cream border-espresso' : 'border-gray-200 hover:border-caramel'}`}>
            {money(a)}
          </button>
        ))}
        <Input type="number" min={100} step={50} value={amount} onChange={(e) => setAmount(Number(e.target.value))} className="!w-32" aria-label="Custom amount" />
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="Your name"><Input value={form.purchaser} onChange={(e) => setForm({ ...form, purchaser: e.target.value })} /></Field>
        <Field label="Recipient (optional)"><Input value={form.recipient} onChange={(e) => setForm({ ...form, recipient: e.target.value })} /></Field>
      </div>
      <Field label="Message (optional)"><Textarea rows={2} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} /></Field>
      <Field label="Pay with">
        <Select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value as PaymentMethod })}>
          {methods.map((m) => <option key={m} value={m}>{PAYMENT_LABEL[m]}</option>)}
        </Select>
      </Field>
      <Button type="submit" className="w-full">Buy gift card · {money(amount)}</Button>
    </form>
  );
}

export default function RewardsPage() {
  const customer = useCurrentCustomer();
  const settings = useStore((s) => s.settings);
  const tiers: Array<{ level: MembershipLevel; spend: string; perks: string[] }> = [
    { level: 'bronze', spend: 'Join for free', perks: [`1 point per ${money(settings.pesosPerPoint)}`, '50 welcome points', 'Birthday treat'] },
    { level: 'silver', spend: `Spend ${money(settings.tierThresholds.silver)}`, perks: [`${Math.round(settings.tierDiscounts.silver * 100)}% off every order`, 'Early access to new drinks', 'All Bronze perks'] },
    { level: 'gold', spend: `Spend ${money(settings.tierThresholds.gold)}`, perks: [`${Math.round(settings.tierDiscounts.gold * 100)}% off every order`, 'Free upsize on Fridays', 'All Silver perks'] },
  ];

  return (
    <div>
      <section className="bg-espresso text-cream py-16">
        <div className="container mx-auto px-4 text-center max-w-2xl">
          <Sparkles className="w-10 h-10 text-caramel mx-auto mb-3" />
          <h1 className="font-display text-5xl font-black mb-3">brew&amp;bite Rewards</h1>
          <p className="text-cream/70 text-lg">Earn points on every order — online or in store — and redeem them for free drinks and treats.</p>
          {!customer && (
            <Link to="/account" className="inline-block mt-6 bg-caramel text-white px-8 py-3 rounded-full font-bold hover:brightness-110">
              Join now — it’s free
            </Link>
          )}
        </div>
      </section>

      <div className="container mx-auto px-4 py-14 space-y-16">
        {customer && <MembershipCard customer={customer} />}

        <section>
          <h2 className="font-display text-3xl font-black text-espresso mb-6 text-center">How it works</h2>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              { icon: Coffee, title: 'Order', text: 'Order online or give your number at the counter.' },
              { icon: Star, title: 'Earn', text: `Get 1 point for every ${money(settings.pesosPerPoint)} you spend once your order is completed.` },
              { icon: Gift, title: 'Redeem', text: `Each point is worth ${money(settings.pointValue)} off — use them at checkout.` },
            ].map(({ icon: Icon, title, text }, k) => (
              <Reveal key={title} delay={k * 100}>
                <div className="bg-white rounded-3xl p-6 text-center shadow-sm h-full">
                  <Icon className="w-10 h-10 mx-auto text-caramel mb-3" />
                  <h3 className="font-bold text-xl mb-1">{title}</h3>
                  <p className="text-gray-600">{text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        <section>
          <h2 className="font-display text-3xl font-black text-espresso mb-6 text-center">Membership tiers</h2>
          <div className="grid md:grid-cols-3 gap-6">
            {tiers.map((t) => (
              <div key={t.level} className={`rounded-3xl p-6 text-white bg-gradient-to-br ${TIER_STYLE[t.level]} ${customer?.membershipLevel === t.level ? 'ring-4 ring-caramel' : ''}`}>
                <Award className="w-8 h-8 mb-2" />
                <h3 className="text-2xl font-black capitalize">{t.level}</h3>
                <p className="text-white/70 mb-4">{t.spend}</p>
                <ul className="space-y-1">
                  {t.perks.map((p) => <li key={p}>✓ {p}</li>)}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section id="gift-cards" className="grid lg:grid-cols-2 gap-10 items-center">
          <div>
            <h2 className="font-display text-4xl font-black text-espresso mb-3">Digital gift cards</h2>
            <p className="text-gray-600 text-lg">Send coffee to someone you love. Gift cards never expire and can be used online or in any branch.</p>
          </div>
          <GiftCardShop />
        </section>
      </div>
    </div>
  );
}
