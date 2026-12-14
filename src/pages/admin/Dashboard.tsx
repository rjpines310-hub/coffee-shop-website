import { Link } from 'react-router-dom';
import { format, subDays, isSameDay } from 'date-fns';
import { Wallet, ShoppingBag, Clock3, TrendingUp, AlertTriangle } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { useStore } from '../../store';
import { money } from '../../lib/pricing';
import { isOpenOrder, isSale, statusLabel } from '../../lib/orders';

const BAR = '#C4612A'; // deeper brand orange: passes 3:1 on white

export default function AdminDashboard() {
  const { orders, products, ingredients } = useStore();

  const paid = orders.filter(isSale);
  const today = new Date();
  const todays = paid.filter((o) => isSameDay(new Date(o.createdAt), today));
  const revenueToday = todays.reduce((s, o) => s + o.total, 0);
  const totalRevenue = paid.reduce((s, o) => s + o.total, 0);
  const avgOrderValue = paid.length ? totalRevenue / paid.length : 0;
  const openOrders = orders.filter(isOpenOrder).length;
  const awaitingPayment = orders.filter((o) => o.status === 'pending').length;
  const lowStock = ingredients.filter((i) => i.currentStock <= i.minStock);

  const salesData = Array.from({ length: 7 }, (_, k) => {
    const day = subDays(today, 6 - k);
    const sales = paid.filter((o) => isSameDay(new Date(o.createdAt), day)).reduce((s, o) => s + o.total, 0);
    return { name: format(day, 'EEE'), date: format(day, 'MMM d'), sales: Math.round(sales * 100) / 100 };
  });

  const sold = new Map<string, number>();
  paid.forEach((o) => o.items.forEach((i) => sold.set(i.productId, (sold.get(i.productId) ?? 0) + i.quantity)));
  const topProducts = [...sold.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([id, qty]) => ({ product: products.find((p) => p.id === id), qty }))
    .filter((x) => x.product);

  const stats = [
    { name: 'Revenue today', value: money(revenueToday), sub: `${todays.length} orders`, icon: Wallet },
    { name: 'All-time revenue', value: money(totalRevenue), sub: `${paid.length} orders`, icon: TrendingUp },
    { name: 'Avg order value', value: money(avgOrderValue), sub: 'excl. cancelled & refunded', icon: ShoppingBag },
    { name: 'Open orders', value: String(openOrders), sub: 'in progress', icon: Clock3 },
  ];

  return (
    <div className="p-4 md:p-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-espresso">Dashboard</h1>
        <p className="text-gray-600">{format(today, 'EEEE, MMMM d')}</p>
      </div>

      {awaitingPayment > 0 && (
        <Link to="/admin/orders" className="mb-4 flex items-center gap-3 bg-yellow-50 border border-yellow-200 text-yellow-900 rounded-xl p-4 hover:bg-yellow-100">
          <Clock3 className="w-5 h-5 shrink-0" />
          <span><strong>{awaitingPayment} order{awaitingPayment > 1 ? 's' : ''} pending payment</strong> — verify online payments to send them to the kitchen.</span>
        </Link>
      )}

      {lowStock.length > 0 && (
        <Link to="/admin/inventory" className="mb-6 flex items-center gap-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl p-4 hover:bg-amber-100">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <span><strong>{lowStock.length} ingredient{lowStock.length > 1 ? 's' : ''} low on stock:</strong> {lowStock.map((i) => i.name).join(', ')}</span>
        </Link>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.name} className="bg-white rounded-2xl shadow-sm p-5">
              <div className="flex items-center justify-between mb-2">
                <p className="text-gray-600 text-sm">{stat.name}</p>
                <Icon className="w-5 h-5 text-caramel" />
              </div>
              <p className="text-2xl font-bold text-espresso">{stat.value}</p>
              <p className="text-xs text-gray-500 mt-1">{stat.sub}</p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        <div className="bg-white rounded-2xl shadow-sm p-6">
          <h2 className="text-lg font-bold text-espresso mb-1">Sales, last 7 days</h2>
          <p className="text-sm text-gray-500 mb-4">{money(salesData.reduce((s, d) => s + d.sales, 0))} total</p>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={salesData} margin={{ left: -8, right: 8 }}>
              <CartesianGrid vertical={false} stroke="#eee" />
              <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fill: '#6b7280', fontSize: 12 }} />
              <YAxis tickLine={false} axisLine={false} tick={{ fill: '#6b7280', fontSize: 12 }} tickFormatter={(v) => `₱${v >= 1000 ? `${v / 1000}k` : v}`} />
              <Tooltip
                cursor={{ fill: 'rgba(0,0,0,0.04)' }}
                formatter={(v) => [money(Number(v)), 'Sales']}
                labelFormatter={(_, p) => p?.[0]?.payload?.date ?? ''}
                contentStyle={{ borderRadius: 12, border: '1px solid #eee' }}
              />
              <Bar dataKey="sales" fill={BAR} radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white rounded-2xl shadow-sm p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-espresso">Recent orders</h2>
            <Link to="/admin/orders" className="text-sm text-caramel font-semibold hover:underline">View all</Link>
          </div>
          {orders.length === 0 ? (
            <p className="text-gray-500 text-center py-12">No orders yet. Place one from the <Link to="/pos" className="text-caramel underline">POS</Link> or the website.</p>
          ) : (
            <div className="space-y-2">
              {orders.slice(-5).reverse().map((order) => (
                <div key={order.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-xl">
                  <div>
                    <p className="font-semibold">{order.orderNumber}</p>
                    <p className="text-sm text-gray-600 capitalize">
                      {order.type === 'dine-in' && order.tableNumber ? `Table ${order.tableNumber}` : order.type} · {format(new Date(order.createdAt), 'h:mm a')}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-espresso">{money(order.total)}</p>
                    <p className="text-sm text-gray-600">{statusLabel(order)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm p-6">
        <h2 className="text-lg font-bold text-espresso mb-4">Top selling products</h2>
        {topProducts.length === 0 ? (
          <p className="text-gray-500">Sales data will appear here once orders come in.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {topProducts.map(({ product, qty }, rank) => (
              <div key={product!.id} className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
                <span className="w-6 text-center font-bold text-gray-400">{rank + 1}</span>
                <img src={product!.image} alt="" className="w-12 h-12 object-cover rounded-lg" />
                <div className="flex-1 min-w-0">
                  <p className="font-semibold truncate">{product!.name}</p>
                  <p className="text-sm text-gray-600">{qty} sold</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
