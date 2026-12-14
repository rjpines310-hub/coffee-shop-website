import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { format } from 'date-fns';
import { LogOut, Award, Receipt, RotateCcw, UserRound } from 'lucide-react';
import { toast } from 'sonner';
import { useStore, useCurrentCustomer } from '../../store';
import type { Customer } from '../../types';
import { hashPassword } from '../../lib/auth';
import { money } from '../../lib/pricing';
import { STATUS_BADGE, statusLabel } from '../../lib/orders';
import { Badge, Button, Field, Input, Tabs } from '../../components/ui';
import { MembershipCard } from './RewardsPage';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PH_MOBILE = /^(09|\+639)\d{9}$/;

function AuthForms() {
  const { customers, registerCustomer, setCurrentCustomer, upsert } = useStore();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', phone: '', password: '', birthday: '' });
  const [error, setError] = useState('');
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });
  const done = () => navigate(params.get('next') ?? '/account', { replace: true });

  const login = async (e: React.FormEvent) => {
    e.preventDefault();
    const c = customers.find((x) => x.email.toLowerCase() === form.email.trim().toLowerCase());
    if (!c || !c.passwordHash || c.passwordHash !== (await hashPassword(form.password))) {
      setError(c && !c.passwordHash ? 'This email has an in-store profile. Create an account with it to set a password.' : 'Incorrect email or password.');
      return;
    }
    setCurrentCustomer(c.id);
    toast.success(`Welcome back, ${c.firstName}!`);
    done();
  };

  const register = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = form.email.trim().toLowerCase();
    if (!form.firstName.trim() || !form.lastName.trim()) return setError('Please enter your name.');
    if (!EMAIL.test(email)) return setError('Enter a valid email.');
    if (!PH_MOBILE.test(form.phone.replace(/[\s-]/g, ''))) return setError('Enter a valid mobile number.');
    if (form.password.length < 8) return setError('Password must be at least 8 characters.');
    const existing = customers.find((x) => x.email.toLowerCase() === email);
    if (existing?.passwordHash) return setError('An account with this email already exists. Sign in instead.');
    const passwordHash = await hashPassword(form.password);
    if (existing) {
      // Claim an in-store profile: keep its points and history
      upsert('customers', { ...existing, passwordHash, phone: form.phone.trim(), birthday: form.birthday || existing.birthday });
      setCurrentCustomer(existing.id);
    } else {
      const c: Customer = {
        id: `c-${Date.now()}`,
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email,
        phone: form.phone.trim(),
        birthday: form.birthday || undefined,
        loyaltyPoints: 50,
        totalSpent: 0,
        membershipLevel: 'bronze',
        passwordHash,
        createdAt: new Date().toISOString(),
      };
      registerCustomer(c);
      toast.success('Welcome to brew&bite! You’ve earned 50 bonus points.');
    }
    done();
  };

  return (
    <div className="container mx-auto px-4 py-14 max-w-md">
      <div className="text-center mb-6">
        <UserRound className="w-12 h-12 text-caramel mx-auto mb-2" />
        <h1 className="font-display text-4xl font-black text-espresso">Your account</h1>
        <p className="text-gray-600">Track orders, earn points and unlock member perks.</p>
      </div>
      <div className="bg-white rounded-3xl shadow-md p-6">
        <Tabs tabs={[{ id: 'login', label: 'Sign in' }, { id: 'register', label: 'Create account' }]} value={tab} onChange={(t) => { setTab(t); setError(''); }} />
        <form onSubmit={tab === 'login' ? login : register} className="space-y-3">
          {tab === 'register' && (
            <div className="grid grid-cols-2 gap-3">
              <Field label="First name"><Input autoComplete="given-name" value={form.firstName} onChange={set('firstName')} /></Field>
              <Field label="Last name"><Input autoComplete="family-name" value={form.lastName} onChange={set('lastName')} /></Field>
            </div>
          )}
          <Field label="Email"><Input type="email" autoComplete="email" value={form.email} onChange={set('email')} /></Field>
          {tab === 'register' && (
            <>
              <Field label="Mobile number"><Input type="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} placeholder="0917 123 4567" /></Field>
              <Field label="Birthday (optional)" hint="Get a treat on your birthday month"><Input type="date" value={form.birthday} onChange={set('birthday')} /></Field>
            </>
          )}
          <Field label="Password" hint={tab === 'register' ? 'At least 8 characters' : undefined}>
            <Input type="password" autoComplete={tab === 'login' ? 'current-password' : 'new-password'} value={form.password} onChange={set('password')} />
          </Field>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <Button type="submit" className="w-full">{tab === 'login' ? 'Sign in' : 'Create account'}</Button>
        </form>
      </div>
      <div className="mt-6 rounded-2xl bg-caramel/10 ring-1 ring-caramel/30 p-4 text-center">
        <p className="font-semibold text-espresso mb-1">Demo: one-click sign-in</p>
        <p className="text-sm text-gray-600 mb-3">Try the site as a member of each tier.</p>
        <div className="flex flex-wrap justify-center gap-2">
          {(['bronze', 'silver', 'gold'] as const).map((tier) => {
            const c = customers.find((x) => x.membershipLevel === tier);
            if (!c) return null;
            return (
              <button
                key={tier}
                type="button"
                onClick={() => {
                  setCurrentCustomer(c.id);
                  toast.success(`Signed in as ${c.firstName} (${tier} member)`);
                  done();
                }}
                className="rounded-full bg-caramel px-4 py-2 text-sm font-semibold text-white capitalize hover:brightness-110"
              >
                {tier}
                <span className="opacity-75 font-normal normal-case"> · {c.firstName}</span>
              </button>
            );
          })}
        </div>
      </div>
      <p className="text-center text-sm text-gray-500 mt-4">
        Just want to order? <Link to="/menu" className="text-caramel font-semibold">Continue as guest</Link>
      </p>
    </div>
  );
}

export default function AccountPage() {
  const customer = useCurrentCustomer();
  const { orders, setCurrentCustomer, upsert, addToCart, products } = useStore();
  const navigate = useNavigate();
  const [tab, setTab] = useState<'orders' | 'profile'>('orders');
  const [profile, setProfile] = useState(() => customer ?? null);

  if (!customer) return <AuthForms />;

  const history = orders.filter((o) => o.customerId === customer.id).slice().reverse();
  const p = profile ?? customer;

  const reorder = (orderId: string) => {
    const o = orders.find((x) => x.id === orderId);
    let added = 0;
    o?.items.forEach((i) => {
      const product = products.find((x) => x.id === i.productId);
      if (!product || !product.available || product.soldOut || product.archived) return;
      addToCart({ id: crypto.randomUUID(), product, quantity: i.quantity, customizations: i.customizations, unitPrice: i.price, totalPrice: i.price * i.quantity });
      added++;
    });
    if (added) {
      toast.success('Added to your cart');
      navigate('/cart');
    } else toast.error('Those items aren’t available right now');
  };

  return (
    <div className="container mx-auto px-4 py-10 max-w-4xl">
      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display text-4xl font-black text-espresso">Hi, {customer.firstName}!</h1>
          <p className="text-gray-600">Member since {format(new Date(customer.createdAt), 'MMMM yyyy')}</p>
        </div>
        <Button variant="outline" onClick={() => { setCurrentCustomer(null); toast('Signed out'); }}>
          <LogOut className="w-4 h-4" /> Sign out
        </Button>
      </div>

      <MembershipCard customer={customer} />

      <div className="mt-8">
        <Tabs
          tabs={[
            { id: 'orders', label: <span className="flex items-center gap-2"><Receipt className="w-4 h-4" /> Order history</span> },
            { id: 'profile', label: <span className="flex items-center gap-2"><Award className="w-4 h-4" /> Profile</span> },
          ]}
          value={tab}
          onChange={setTab}
        />
        {tab === 'orders' ? (
          history.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-2xl">
              <p className="text-gray-500 mb-4">No orders yet.</p>
              <Link to="/menu" className="text-caramel font-semibold">Start your first order →</Link>
            </div>
          ) : (
            <div className="space-y-3">
              {history.map((o) => (
                <div key={o.id} className="bg-white rounded-2xl shadow-sm p-4 flex flex-col sm:flex-row sm:items-center gap-3">
                  <Link to={`/track/${o.id}`} className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-bold text-espresso">{o.orderNumber}</span>
                      <Badge className={STATUS_BADGE[o.status]}>{statusLabel(o)}</Badge>
                    </div>
                    <p className="text-sm text-gray-600 truncate">{o.items.map((i) => `${i.quantity}× ${i.productName}`).join(', ')}</p>
                    <p className="text-xs text-gray-400">{format(new Date(o.createdAt), 'MMM d, yyyy · h:mm a')}{o.pointsEarned ? ` · +${o.pointsEarned} pts` : ''}</p>
                  </Link>
                  <div className="flex items-center gap-3 sm:flex-col sm:items-end">
                    <span className="font-bold">{money(o.total)}</span>
                    <div className="flex gap-2">
                      {o.status === 'completed' && !o.reviewed && <Link to={`/track/${o.id}`} className="text-sm text-caramel font-semibold">Rate</Link>}
                      <button onClick={() => reorder(o.id)} className="text-sm font-semibold flex items-center gap-1 hover:text-caramel">
                        <RotateCcw className="w-3.5 h-3.5" /> Reorder
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : (
          <form
            className="bg-white rounded-2xl shadow-sm p-6 grid grid-cols-1 sm:grid-cols-2 gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              upsert('customers', { ...customer, firstName: p.firstName, lastName: p.lastName, phone: p.phone, birthday: p.birthday, address: p.address });
              toast.success('Profile saved');
            }}
          >
            <Field label="First name"><Input value={p.firstName} onChange={(e) => setProfile({ ...p, firstName: e.target.value })} /></Field>
            <Field label="Last name"><Input value={p.lastName} onChange={(e) => setProfile({ ...p, lastName: e.target.value })} /></Field>
            <Field label="Email" hint="Contact us to change your email"><Input value={p.email} disabled /></Field>
            <Field label="Mobile"><Input value={p.phone} onChange={(e) => setProfile({ ...p, phone: e.target.value })} /></Field>
            <Field label="Birthday"><Input type="date" value={p.birthday ?? ''} onChange={(e) => setProfile({ ...p, birthday: e.target.value })} /></Field>
            <Field label="Default delivery address" className="sm:col-span-2"><Input value={p.address ?? ''} onChange={(e) => setProfile({ ...p, address: e.target.value })} /></Field>
            <div className="sm:col-span-2"><Button type="submit">Save changes</Button></div>
          </form>
        )}
      </div>
    </div>
  );
}
