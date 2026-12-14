import { Outlet, Link } from 'react-router-dom';
import { Home } from 'lucide-react';
import Logo from '../components/Logo';
import { StaffMenu } from '../components/StaffGuard';

export default function KDSLayout() {
  return (
    <div className="h-screen bg-gray-900 text-white flex flex-col overflow-hidden">
      <header className="bg-espresso px-6 py-3 flex items-center justify-between border-b border-white/10">
        <div className="flex items-center gap-3">
          <Logo className="text-xl" />
          <span className="text-cream/60 text-sm font-semibold uppercase tracking-widest hidden sm:inline">Kitchen</span>
        </div>
        <div className="flex items-center gap-5 text-sm font-medium">
          <Link to="/pos" className="hover:text-caramel">POS</Link>
          <Link to="/admin" className="hover:text-caramel">Admin</Link>
          <Link to="/" className="flex items-center gap-2 hover:text-caramel">
            <Home className="w-4 h-4" />
            <span className="hidden sm:inline">Customer site</span>
          </Link>
          <StaffMenu />
        </div>
      </header>
      <main className="flex-1 overflow-hidden p-4">
        <Outlet />
      </main>
    </div>
  );
}
