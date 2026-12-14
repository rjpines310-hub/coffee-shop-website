import { useState, type ReactNode } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, ShieldOff, Timer, TimerOff, ChevronDown } from 'lucide-react';
import { toast } from 'sonner';
import { useStore, useCurrentUser } from '../store';
import type { Permission } from '../types';
import { can } from '../lib/auth';
import { ROLE_LABEL } from '../data/defaults';

/** Gate a staff area: must be signed in and hold the permission. */
export function RequireStaff({ permission, children }: { permission: Permission; children: ReactNode }) {
  const user = useCurrentUser();
  const settings = useStore((s) => s.settings);
  const { pathname } = useLocation();
  if (!user) return <Navigate to={`/staff?next=${encodeURIComponent(pathname)}`} replace />;
  if (!can(user, permission, settings)) return <NoAccess />;
  return <>{children}</>;
}

export function NoAccess() {
  const user = useCurrentUser();
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center text-center p-8">
      <ShieldOff className="w-12 h-12 text-gray-400 mb-3" />
      <h1 className="text-2xl font-bold text-espresso mb-1">No access</h1>
      <p className="text-gray-600 mb-6">Your role ({user ? ROLE_LABEL[user.role] : 'guest'}) doesn’t have permission for this page.</p>
      <Link to="/staff" className="text-caramel font-semibold">Switch user</Link>
    </div>
  );
}

/** Name, role, time-in/out and sign-out for staff headers */
export function StaffMenu({ dark = true, up = false }: { dark?: boolean; up?: boolean }) {
  const user = useCurrentUser();
  const { attendance, clockIn, clockOut, setCurrentUser } = useStore();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  if (!user) return null;
  const onShift = attendance.some((a) => a.employeeId === user.id && !a.timeOut);

  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} className={`flex items-center gap-2 rounded-full pl-1 pr-3 py-1 text-sm ${dark ? 'bg-white/10 hover:bg-white/20' : 'bg-gray-100 hover:bg-gray-200'}`}>
        <span className="w-7 h-7 rounded-full bg-caramel text-white grid place-items-center font-bold">{user.firstName[0]}</span>
        <span className="hidden sm:block text-left leading-tight">
          <span className="block font-semibold">{user.firstName}</span>
          <span className="block text-[11px] opacity-70">{ROLE_LABEL[user.role]}{onShift ? ' · on shift' : ''}</span>
        </span>
        <ChevronDown className="w-4 h-4 opacity-60" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className={`absolute z-50 w-52 ${up ? 'left-0 bottom-full mb-2' : 'right-0 mt-2'}`}>
          <div className="w-52 bg-white text-charcoal rounded-xl shadow-2xl overflow-hidden text-sm">
            <button
              onClick={() => {
                if (onShift) clockOut(user.id);
                else clockIn(user.id);
                toast.success(onShift ? 'Timed out — see you next shift!' : 'Timed in — have a great shift!');
                setOpen(false);
              }}
              className="w-full flex items-center gap-2 px-4 py-3 hover:bg-cream"
            >
              {onShift ? <TimerOff className="w-4 h-4" /> : <Timer className="w-4 h-4" />} {onShift ? 'Time out' : 'Time in'}
            </button>
            <button
              onClick={() => {
                setCurrentUser(null);
                navigate('/staff');
              }}
              className="w-full flex items-center gap-2 px-4 py-3 hover:bg-cream border-t"
            >
              <LogOut className="w-4 h-4" /> Sign out
            </button>
          </div>
          </div>
        </>
      )}
    </div>
  );
}
