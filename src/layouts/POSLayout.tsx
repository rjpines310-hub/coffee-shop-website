import { Outlet, Link } from 'react-router-dom';
import { Home } from 'lucide-react';
import Logo from '../components/Logo';
import { StaffMenu } from '../components/StaffGuard';

export default function POSLayout() {
  return (
    <div className="h-screen bg-gray-100 flex flex-col overflow-hidden">
      <header className="bg-espresso text-cream px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Logo className="text-xl" />
          <span className="text-cream/60 text-sm font-semibold uppercase tracking-widest hidden sm:inline">POS</span>
        </div>
        <div className="flex items-center gap-5 text-sm font-medium">
          <Link to="/kds" className="hover:text-caramel">Kitchen</Link>
          <Link to="/admin" className="hover:text-caramel">Admin</Link>
          <Link to="/" className="flex items-center gap-2 hover:text-caramel">
            <Home className="w-4 h-4" />
            <span className="hidden sm:inline">Customer site</span>
          </Link>
          <StaffMenu />
        </div>
      </header>
      <main className="flex-1 overflow-hidden">
        <Outlet />
      </main>
    </div>
  );
}
