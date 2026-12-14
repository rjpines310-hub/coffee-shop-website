import { BrowserRouter, Routes, Route, Navigate, useLocation, useParams } from 'react-router-dom';
import { Toaster, toast } from 'sonner';
import { useEffect, type ReactNode } from 'react';
import { useStore, useCurrentUser } from './store';
import type { Permission } from './types';
import { can } from './lib/auth';

// Layouts
import CustomerLayout from './layouts/CustomerLayout';
import POSLayout from './layouts/POSLayout';
import KDSLayout from './layouts/KDSLayout';
import AdminLayout, { ADMIN_NAV } from './layouts/AdminLayout';
import { RequireStaff, NoAccess } from './components/StaffGuard';

// Customer Pages
import HomePage from './pages/customer/HomePage';
import MenuPage from './pages/customer/MenuPage';
import ProductDetailPage from './pages/customer/ProductDetailPage';
import CartPage from './pages/customer/CartPage';
import CheckoutPage from './pages/customer/CheckoutPage';
import OrderTrackingPage from './pages/customer/OrderTrackingPage';
import AccountPage from './pages/customer/AccountPage';
import RewardsPage from './pages/customer/RewardsPage';
import PromotionsPage from './pages/customer/PromotionsPage';
import AboutPage from './pages/customer/AboutPage';
import VisitPage from './pages/customer/VisitPage';

// Staff
import StaffLoginPage from './pages/staff/StaffLoginPage';
import POSPage from './pages/pos/POSPage';
import KDSPage from './pages/kds/KDSPage';

// Admin Pages
import AdminDashboard from './pages/admin/Dashboard';
import AdminOrders from './pages/admin/OrdersPage';
import AdminProducts from './pages/admin/ProductsPage';
import AdminCategories from './pages/admin/CategoriesPage';
import AdminVariants from './pages/admin/VariantsPage';
import AdminInventory from './pages/admin/InventoryPage';
import AdminSuppliers from './pages/admin/SuppliersPage';
import AdminPromotions from './pages/admin/PromotionsAdminPage';
import AdminCustomers from './pages/admin/CustomersPage';
import AdminEmployees from './pages/admin/EmployeesPage';
import AdminTables from './pages/admin/TablesPage';
import AdminBranches from './pages/admin/BranchesPage';
import AdminExpenses from './pages/admin/ExpensesPage';
import AdminReports from './pages/admin/ReportsPage';
import AdminSettings from './pages/admin/SettingsPage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

/** Landing for a scanned table QR code: remember the table, then show the menu */
function TableEntry() {
  const { table } = useParams();
  const { tables, setQrTable } = useStore();
  const n = Number(table);
  const valid = tables.some((t) => t.number === n);
  useEffect(() => {
    if (valid) {
      setQrTable(n);
      toast.success(`Welcome! You’re ordering for Table ${n}.`);
    }
  }, [valid, n, setQrTable]);
  return <Navigate to="/menu" replace />;
}

/** /admin goes to the dashboard, or the first page this role may open */
function AdminHome() {
  const user = useCurrentUser();
  const settings = useStore((s) => s.settings);
  if (can(user, 'dashboard', settings)) return <AdminDashboard />;
  const first = ADMIN_NAV.flatMap((g) => g.items).find((i) => can(user, i.perm, settings));
  return first ? <Navigate to={first.path} replace /> : <NoAccess />;
}

const guard = (perm: Permission, el: ReactNode) => <RequireStaff permission={perm}>{el}</RequireStaff>;

function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<CustomerLayout />}>
          <Route index element={<HomePage />} />
          <Route path="menu" element={<MenuPage />} />
          <Route path="product/:id" element={<ProductDetailPage />} />
          <Route path="cart" element={<CartPage />} />
          <Route path="checkout" element={<CheckoutPage />} />
          <Route path="track" element={<OrderTrackingPage />} />
          <Route path="track/:orderId" element={<OrderTrackingPage />} />
          <Route path="account" element={<AccountPage />} />
          <Route path="rewards" element={<RewardsPage />} />
          <Route path="promotions" element={<PromotionsPage />} />
          <Route path="about" element={<AboutPage />} />
          <Route path="visit" element={<VisitPage />} />
        </Route>
        <Route path="/t/:table" element={<TableEntry />} />

        <Route path="/staff" element={<StaffLoginPage />} />

        <Route path="/pos" element={guard('pos', <POSLayout />)}>
          <Route index element={<POSPage />} />
        </Route>

        <Route path="/kds" element={guard('kds', <KDSLayout />)}>
          <Route index element={<KDSPage />} />
        </Route>

        <Route path="/admin" element={<RequireStaffAny><AdminLayout /></RequireStaffAny>}>
          <Route index element={<AdminHome />} />
          <Route path="orders" element={guard('orders', <AdminOrders />)} />
          <Route path="products" element={guard('menu', <AdminProducts />)} />
          <Route path="categories" element={guard('menu', <AdminCategories />)} />
          <Route path="variants" element={guard('menu', <AdminVariants />)} />
          <Route path="inventory" element={guard('inventory', <AdminInventory />)} />
          <Route path="suppliers" element={guard('suppliers', <AdminSuppliers />)} />
          <Route path="promotions" element={guard('promotions', <AdminPromotions />)} />
          <Route path="customers" element={guard('customers', <AdminCustomers />)} />
          <Route path="employees" element={guard('employees', <AdminEmployees />)} />
          <Route path="tables" element={guard('tables', <AdminTables />)} />
          <Route path="branches" element={guard('branches', <AdminBranches />)} />
          <Route path="expenses" element={guard('expenses', <AdminExpenses />)} />
          <Route path="reports" element={guard('reports', <AdminReports />)} />
          <Route path="settings" element={guard('settings', <AdminSettings />)} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toaster position="top-right" richColors />
    </BrowserRouter>
  );
}

/** Admin shell only needs a signed-in staff member; each page checks its own permission */
function RequireStaffAny({ children }: { children: ReactNode }) {
  const user = useCurrentUser();
  const { pathname } = useLocation();
  if (!user) return <Navigate to={`/staff?next=${encodeURIComponent(pathname)}`} replace />;
  return <>{children}</>;
}

export default App;
