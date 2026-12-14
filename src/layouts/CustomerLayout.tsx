import { useEffect, useRef, useState } from 'react';
import { Outlet, Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ShoppingCart, User, Menu, X, Coffee, Bell, QrCode } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { toast } from 'sonner';
import { useStore, useCurrentCustomer } from '../store';
import { openStatus } from '../lib/hours';
import Logo from '../components/Logo';

const NAV = [
  { to: '/', label: 'Home', end: true },
  { to: '/menu', label: 'Menu', end: false },
  { to: '/promotions', label: 'Promos', end: false },
  { to: '/rewards', label: 'Rewards', end: false },
  { to: '/about', label: 'About', end: false },
  { to: '/visit', label: 'Visit', end: false },
  { to: '/track', label: 'Track Order', end: false },
];

/** Toasts (and OS notifications, if allowed) when one of this browser's orders changes status */
function useOrderNotifications() {
  const notifications = useStore((s) => s.notifications);
  const navigate = useNavigate();
  const seen = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (!seen.current) {
      seen.current = new Set(notifications.map((n) => n.id));
      return;
    }
    for (const n of notifications) {
      if (seen.current.has(n.id)) continue;
      seen.current.add(n.id);
      toast(n.message, { action: { label: 'View', onClick: () => navigate(`/track/${n.orderId}`) } });
      if ('Notification' in window && Notification.permission === 'granted' && document.hidden) {
        new Notification('brew&bite', { body: n.message, icon: '/favicon.svg' });
      }
    }
  }, [notifications, navigate]);
}

function NotificationBell({ className }: { className: string }) {
  const { notifications, markNotificationsRead } = useStore();
  const [open, setOpen] = useState(false);
  const unread = notifications.filter((n) => !n.read).length;
  if (notifications.length === 0) return null;

  return (
    <div className="relative">
      <button
        className={className}
        aria-label={`Notifications, ${unread} unread`}
        onClick={() => {
          setOpen((o) => !o);
          if (!open) markNotificationsRead();
        }}
      >
        <Bell className="w-5 h-5" />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 bg-caramel text-white text-[11px] font-bold rounded-full min-w-5 h-5 px-1 flex items-center justify-center ring-2 ring-espresso">
            {unread}
          </span>
        )}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-12 z-50 w-80 max-w-[calc(100vw-2rem)] bg-white text-charcoal rounded-2xl shadow-2xl overflow-hidden">
            <p className="px-4 py-3 font-bold border-b">Order updates</p>
            <ul className="max-h-80 overflow-y-auto">
              {notifications.slice(0, 15).map((n) => (
                <li key={n.id}>
                  <Link to={`/track/${n.orderId}`} onClick={() => setOpen(false)} className="block px-4 py-3 hover:bg-cream border-b last:border-0">
                    <p className="text-sm">{n.message}</p>
                    <p className="text-xs text-gray-400">{formatDistanceToNow(new Date(n.at), { addSuffix: true })}</p>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}

export default function CustomerLayout() {
  const { cart, settings, qrTable, setQrTable } = useStore();
  const customer = useCurrentCustomer();
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const { pathname } = useLocation();
  // Open only for the route it was opened on, so navigating closes it
  const [openFor, setOpenFor] = useState<string | null>(null);
  const menuOpen = openFor === pathname;
  const setMenuOpen = (next: boolean | ((o: boolean) => boolean)) =>
    setOpenFor((typeof next === 'function' ? next(menuOpen) : next) ? pathname : null);
  useOrderNotifications();

  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const status = openStatus(settings);

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `relative px-3.5 py-1.5 rounded-full text-sm font-semibold tracking-wide whitespace-nowrap transition-all duration-200 ${
      isActive
        ? 'bg-caramel text-white shadow-[0_4px_14px_-2px_rgba(224,122,63,0.6)]'
        : 'text-cream/70 hover:text-cream hover:bg-white/10'
    }`;

  const iconBtn =
    'relative grid place-items-center w-10 h-10 rounded-full bg-white/5 ring-1 ring-white/10 hover:bg-caramel hover:ring-caramel hover:text-white transition-all duration-200';

  return (
    <div className="min-h-screen bg-cream flex flex-col">
      <header
        className={`text-cream sticky top-0 z-50 flex items-center transition-all duration-300 ${
          scrolled ? 'h-16 bg-espresso/85 backdrop-blur-xl shadow-2xl shadow-black/30' : 'h-20 bg-espresso'
        }`}
      >
        <div className="grain absolute inset-0 opacity-[0.06] mix-blend-overlay pointer-events-none" aria-hidden />
        <div className="absolute bottom-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-caramel/70 to-transparent" aria-hidden />

        <nav className="relative container mx-auto px-4 w-full">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-5">
              <Link to="/" aria-label="brew&bite home" className="transition-transform hover:scale-105">
                <Logo className="text-2xl" />
              </Link>
              <span
                className={`hidden 2xl:inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium ring-1 ${
                  status.open ? 'bg-success/10 text-green-300 ring-success/30' : 'bg-white/5 text-cream/60 ring-white/10'
                }`}
              >
                <span className="relative flex w-2 h-2">
                  {status.open && <span className="absolute inset-0 rounded-full bg-success animate-ping opacity-75" />}
                  <span className={`relative w-2 h-2 rounded-full ${status.open ? 'bg-success' : 'bg-cream/40'}`} />
                </span>
                {status.label}
              </span>
            </div>

            <div className="hidden lg:flex items-center gap-0.5 rounded-full bg-white/5 ring-1 ring-white/10 p-1">
              {NAV.map((n) => (
                <NavLink key={n.to} to={n.to} end={n.end} className={linkClass}>
                  {n.label}
                </NavLink>
              ))}
            </div>

            <div className="flex items-center gap-2.5">
              <Link
                to="/menu"
                className="hidden xl:inline-flex items-center gap-2 rounded-full bg-cream text-espresso px-4 py-2 text-sm font-bold hover:bg-caramel hover:text-white transition-colors"
              >
                <Coffee className="w-4 h-4" />
                Order now
              </Link>
              <NotificationBell className={iconBtn} />
              <Link to="/cart" className={iconBtn} aria-label={`Cart, ${cartCount} items`}>
                <ShoppingCart className="w-5 h-5" />
                {cartCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-caramel text-white text-[11px] font-bold rounded-full min-w-5 h-5 px-1 flex items-center justify-center ring-2 ring-espresso">
                    {cartCount}
                  </span>
                )}
              </Link>
              <Link to="/account" className={`${iconBtn} ${customer ? '!bg-caramel/20 !ring-caramel/50' : ''}`} aria-label={customer ? `Account, ${customer.firstName}` : 'Sign in'} title={customer ? `${customer.firstName} · ${customer.loyaltyPoints} pts` : 'Sign in'}>
                {customer ? <span className="font-bold text-sm">{customer.firstName[0]}</span> : <User className="w-5 h-5" />}
              </Link>
              <button className={`${iconBtn} lg:hidden`} onClick={() => setMenuOpen((o) => !o)} aria-label="Toggle menu" aria-expanded={menuOpen}>
                {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </nav>

        {/* Mobile menu */}
        {menuOpen && (
          <div className="lg:hidden absolute top-full inset-x-0 bg-espresso border-t border-white/10 shadow-xl">
            <div className="container mx-auto px-4 py-3 flex flex-col">
              {NAV.map((n) => (
                <NavLink
                  key={n.to}
                  to={n.to}
                  end={n.end}
                  className={({ isActive }) => `py-3 border-b border-white/5 last:border-0 font-medium ${isActive ? 'text-caramel' : 'text-cream'}`}
                >
                  {n.label}
                </NavLink>
              ))}
              <p className={`py-3 text-sm ${status.open ? 'text-green-300' : 'text-cream/60'}`}>{status.label}</p>
            </div>
          </div>
        )}
      </header>

      {qrTable && (
        <div className="bg-caramel text-white text-sm">
          <div className="container mx-auto px-4 py-2 flex items-center justify-between gap-3">
            <span className="flex items-center gap-2"><QrCode className="w-4 h-4" /> Ordering for <strong>Table {qrTable}</strong> — your order comes straight to your table.</span>
            <button onClick={() => setQrTable(null)} className="underline shrink-0">Not at a table?</button>
          </div>
        </div>
      )}

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="bg-espresso text-cream mt-20">
        <div className="container mx-auto px-4 py-12">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-8">
            <div className="col-span-2">
              <Logo className="text-2xl mb-4" />
              <p className="text-cream/60 max-w-xs">{settings.tagline}</p>
            </div>
            <div>
              <h4 className="font-semibold mb-4">Order</h4>
              <ul className="space-y-2 text-cream/60">
                <li><Link to="/menu" className="hover:text-caramel">Menu</Link></li>
                <li><Link to="/promotions" className="hover:text-caramel">Promotions</Link></li>
                <li><Link to="/rewards" className="hover:text-caramel">Rewards</Link></li>
                <li><Link to="/rewards#gift-cards" className="hover:text-caramel">Gift cards</Link></li>
                <li><Link to="/track" className="hover:text-caramel">Track Order</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-4">Company</h4>
              <ul className="space-y-2 text-cream/60">
                <li><Link to="/about" className="hover:text-caramel">About us</Link></li>
                <li><Link to="/visit" className="hover:text-caramel">Locations & hours</Link></li>
                <li><Link to="/account" className="hover:text-caramel">My account</Link></li>
                <li><Link to="/staff" className="hover:text-caramel">Staff portal</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-4">Visit us</h4>
              <p className="text-cream/60">{settings.address}<br />{settings.city}<br />{settings.phone}</p>
            </div>
          </div>
          <div className="border-t border-white/10 mt-8 pt-8 text-center text-cream/50 text-sm">
            <p>&copy; {new Date().getFullYear()} brew&amp;bite. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
