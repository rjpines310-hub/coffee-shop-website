import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Delete, Home } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '../../store';
import type { Employee } from '../../types';
import { ROLE_LABEL } from '../../data/defaults';
import Logo from '../../components/Logo';

const LANDING: Record<Employee['role'], string> = {
  owner: '/admin',
  admin: '/admin',
  manager: '/admin',
  cashier: '/pos',
  barista: '/kds',
  inventory: '/admin/inventory',
};

export default function StaffLoginPage() {
  const { employees, setCurrentUser, clockIn, attendance } = useStore();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [selected, setSelected] = useState<Employee | null>(null);
  const [pin, setPin] = useState('');
  const [shake, setShake] = useState(false);
  const staff = employees.filter((e) => e.active);

  const signIn = (e: Employee) => {
    setCurrentUser(e.id);
    if (!attendance.some((a) => a.employeeId === e.id && !a.timeOut)) clockIn(e.id);
    toast.success(`Welcome, ${e.firstName}! You’re timed in.`);
    navigate(params.get('next') ?? LANDING[e.role], { replace: true });
  };

  // One staff member per role, for the demo shortcuts
  const demoAccounts = (Object.keys(ROLE_LABEL) as Employee['role'][])
    .map((role) => staff.find((e) => e.role === role))
    .filter((e): e is Employee => !!e);

  const press = (d: string) => {
    if (!selected) return;
    const next = (pin + d).slice(0, 4);
    setPin(next);
    if (next.length < 4) return;
    if (next !== selected.pin) {
      setShake(true);
      setTimeout(() => {
        setShake(false);
        setPin('');
      }, 450);
      return;
    }
    signIn(selected);
  };

  return (
    <div className="min-h-screen bg-espresso text-cream flex flex-col">
      <header className="p-6 flex items-center justify-between">
        <Logo className="text-2xl" />
        <Link to="/" className="flex items-center gap-2 text-cream/70 hover:text-caramel text-sm"><Home className="w-4 h-4" /> Customer site</Link>
      </header>
      <div className="flex-1 flex items-center justify-center p-4">
        {!selected ? (
          <div className="w-full max-w-3xl">
            <section className="mb-10 rounded-2xl bg-caramel/10 ring-1 ring-caramel/30 p-5">
              <h2 className="font-bold text-center mb-1">Demo: one-click sign-in</h2>
              <p className="text-cream/60 text-sm text-center mb-4">Skip the PIN and jump straight in as any role.</p>
              <div className="flex flex-wrap justify-center gap-2">
                {demoAccounts.map((e) => (
                  <button
                    key={e.id}
                    onClick={() => signIn(e)}
                    className="rounded-full bg-caramel px-4 py-2 text-sm font-semibold text-white hover:brightness-110"
                  >
                    {ROLE_LABEL[e.role]}
                    <span className="opacity-75 font-normal"> · {e.firstName}</span>
                  </button>
                ))}
              </div>
            </section>
            <h1 className="text-3xl font-bold text-center mb-2">Staff sign-in</h1>
            <p className="text-cream/60 text-center mb-8">Tap your name, then enter your 4-digit PIN.</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {staff.map((e) => (
                <button key={e.id} onClick={() => setSelected(e)} className="bg-white/5 ring-1 ring-white/10 rounded-2xl p-4 hover:bg-white/10 hover:ring-caramel transition text-center">
                  <span className="w-14 h-14 mx-auto rounded-full bg-caramel text-white grid place-items-center text-xl font-bold mb-2">
                    {e.firstName[0]}{e.lastName[0]}
                  </span>
                  <p className="font-semibold">{e.firstName} {e.lastName}</p>
                  <p className="text-xs text-cream/60">{ROLE_LABEL[e.role]}</p>
                </button>
              ))}
            </div>
            <details className="mt-10 text-center text-sm text-cream/50">
              <summary className="cursor-pointer">Demo PINs</summary>
              <p className="mt-2">{staff.map((e) => `${e.firstName} (${ROLE_LABEL[e.role]}): ${e.pin}`).join(' · ')}</p>
            </details>
          </div>
        ) : (
          <div className="w-full max-w-xs text-center">
            <span className="w-16 h-16 mx-auto rounded-full bg-caramel text-white grid place-items-center text-2xl font-bold mb-3">
              {selected.firstName[0]}{selected.lastName[0]}
            </span>
            <p className="text-xl font-semibold">{selected.firstName} {selected.lastName}</p>
            <p className="text-cream/60 text-sm mb-6">{ROLE_LABEL[selected.role]}</p>
            <div className={`flex justify-center gap-3 mb-8 ${shake ? 'animate-[shake_.4s]' : ''}`} aria-live="polite" aria-label={`${pin.length} digits entered`}>
              {[0, 1, 2, 3].map((k) => (
                <span key={k} className={`w-4 h-4 rounded-full ${k < pin.length ? (shake ? 'bg-red-500' : 'bg-caramel') : 'bg-white/20'}`} />
              ))}
            </div>
            <div className="grid grid-cols-3 gap-3">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                <button key={d} onClick={() => press(d)} className="h-16 rounded-2xl bg-white/10 text-2xl font-semibold hover:bg-white/20 active:bg-caramel">{d}</button>
              ))}
              <button onClick={() => { setSelected(null); setPin(''); }} className="h-16 rounded-2xl text-sm text-cream/70 hover:bg-white/10">Back</button>
              <button onClick={() => press('0')} className="h-16 rounded-2xl bg-white/10 text-2xl font-semibold hover:bg-white/20 active:bg-caramel">0</button>
              <button onClick={() => setPin(pin.slice(0, -1))} aria-label="Delete digit" className="h-16 rounded-2xl grid place-items-center hover:bg-white/10"><Delete className="w-6 h-6" /></button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
