import { useState } from 'react';
import { Outlet, Link, NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, ShoppingCart, ChefHat, Package, Boxes, ClipboardList, Home, Menu, X, Tags, SlidersHorizontal, Truck,
  Percent, Users, UserCog, Armchair, Building2, Wallet, BarChart3, Settings as SettingsIcon,
} from 'lucide-react';
import Logo from '../components/Logo';
import { StaffMenu } from '../components/StaffGuard';
import { useStore, useCurrentUser } from '../store';
import type { Permission } from '../types';
import { can } from '../lib/auth';
import { isOpenOrder } from '../lib/orders';

type NavItem = { name: string; path: string; icon: typeof Home; perm: Permission; end?: boolean };

export const ADMIN_NAV: Array<{ group: string; items: NavItem[] }> = [
  {
    group: 'Operations',
    items: [
      { name: 'Dashboard', path: '/admin', icon: LayoutDashboard, perm: 'dashboard', end: true },
      { name: 'Orders', path: '/admin/orders', icon: ClipboardList, perm: 'orders' },
      { name: 'Tables & QR', path: '/admin/tables', icon: Armchair, perm: 'tables' },
      { name: 'POS', path: '/pos', icon: ShoppingCart, perm: 'pos' },
      { name: 'Kitchen Display', path: '/kds', icon: ChefHat, perm: 'kds' },
    ],
  },
  {
    group: 'Menu',
    items: [
      { name: 'Products', path: '/admin/products', icon: Package, perm: 'menu' },
      { name: 'Categories', path: '/admin/categories', icon: Tags, perm: 'menu' },
      { name: 'Variants & Add-ons', path: '/admin/variants', icon: SlidersHorizontal, perm: 'menu' },
    ],
  },
  {
    group: 'Stock',
    items: [
      { name: 'Inventory', path: '/admin/inventory', icon: Boxes, perm: 'inventory' },
      { name: 'Suppliers & POs', path: '/admin/suppliers', icon: Truck, perm: 'suppliers' },
    ],
  },
  {
    group: 'Customers',
    items: [
      { name: 'Promotions', path: '/admin/promotions', icon: Percent, perm: 'promotions' },
      { name: 'Customers', path: '/admin/customers', icon: Users, perm: 'customers' },
    ],
  },
  {
    group: 'Business',
    items: [
      { name: 'Reports', path: '/admin/reports', icon: BarChart3, perm: 'reports' },
      { name: 'Expenses', path: '/admin/expenses', icon: Wallet, perm: 'expenses' },
      { name: 'Employees', path: '/admin/employees', icon: UserCog, perm: 'employees' },
      { name: 'Branches', path: '/admin/branches', icon: Building2, perm: 'branches' },
      { name: 'Settings', path: '/admin/settings', icon: SettingsIcon, perm: 'settings' },
    ],
  },
];

export default function AdminLayout() {
  const { pathname } = useLocation();
  // Open only for the route it was opened on, so navigating closes it
  const [openFor, setOpenFor] = useState<string | null>(null);
  const open = openFor === pathname;
  const setOpen = (next: boolean | ((o: boolean) => boolean)) =>
    setOpenFor((typeof next === 'function' ? next(open) : next) ? pathname : null);
  const { ingredients, orders, settings, branches, updateSettings } = useStore();
  const user = useCurrentUser();
  const lowStock = ingredients.filter((i) => i.currentStock <= i.minStock).length;
  const openOrders = orders.filter(isOpenOrder).length;
  const badges: Record<string, number> = { '/admin/inventory': lowStock, '/admin/orders': openOrders };

  const sidebar = (
    <>
      <div className="p-6 border-b border-white/10">
        <Logo className="text-xl" />
        <p className="text-sm text-cream/50 mt-2">Management</p>
        {branches.length > 1 && (
          <select
            value={settings.currentBranchId}
            onChange={(e) => updateSettings({ currentBranchId: e.target.value })}
            className="mt-3 w-full bg-white/10 rounded-lg px-2 py-1.5 text-sm text-cream [&>option]:text-charcoal"
            aria-label="Current branch"
          >
            {branches.filter((b) => b.active).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        )}
      </div>
      <nav className="flex-1 p-4 overflow-y-auto space-y-5">
        {ADMIN_NAV.map(({ group, items }) => {
          const allowed = items.filter((i) => can(user, i.perm, settings));
          if (!allowed.length) return null;
          return (
            <div key={group}>
              <p className="px-4 mb-1 text-[11px] uppercase tracking-widest text-cream/40 font-semibold">{group}</p>
              <ul className="space-y-0.5">
                {allowed.map((item) => {
                  const Icon = item.icon;
                  const badge = badges[item.path];
                  return (
                    <li key={item.path}>
                      <NavLink
                        to={item.path}
                        end={item.end}
                        className={({ isActive }) =>
                          `flex items-center gap-3 px-4 py-2.5 rounded-xl transition-colors text-sm ${isActive ? 'bg-caramel text-white' : 'text-cream/80 hover:bg-white/10'}`
                        }
                      >
                        <Icon className="w-5 h-5" />
                        <span className="flex-1">{item.name}</span>
                        {badge > 0 && <span className="bg-white/20 text-xs font-bold rounded-full px-2 py-0.5">{badge}</span>}
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>
      <div className="p-4 border-t border-white/10 flex items-center justify-between gap-2">
        <StaffMenu up />
        <Link to="/" className="p-2 rounded-xl text-cream/80 hover:bg-white/10" title="Customer site" aria-label="Customer site">
          <Home className="w-5 h-5" />
        </Link>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-cream md:flex">
      {/* Mobile top bar */}
      <div className="md:hidden sticky top-0 z-40 bg-espresso text-cream h-14 px-4 flex items-center justify-between">
        <Logo className="text-lg" />
        <button onClick={() => setOpen((o) => !o)} aria-label="Toggle navigation">
          {open ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>
      {open && <div className="md:hidden fixed inset-0 z-40 bg-black/50" onClick={() => setOpen(false)} />}

      <aside
        className={`fixed md:sticky top-0 z-50 h-screen w-64 bg-espresso text-cream flex flex-col shrink-0 transition-transform md:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {sidebar}
      </aside>

      <main className="flex-1 min-w-0">
        <Outlet />
      </main>
    </div>
  );
}
