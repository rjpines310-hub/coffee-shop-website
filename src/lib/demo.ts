import { addMinutes, format, setHours, startOfDay, subDays } from 'date-fns';
import type { Attendance, Employee, Expense, Ingredient, OptionGroup, Order, PaymentMethod, Product } from '../types';
import { computeTotals, round2 } from './pricing';
import { groupsFor, orderCogs, unitPriceFor, defaultCustomizations, setChoice } from './menu';

/** Small deterministic PRNG so demo history is stable between clicks */
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

const HOUR_WEIGHTS = [0, 0, 0, 0, 0, 0, 0, 4, 9, 10, 6, 5, 8, 9, 6, 7, 8, 6, 5, 5, 4, 3, 0, 0];

export function generateDemoHistory(
  days: number,
  products: Product[],
  groups: OptionGroup[],
  ingredients: Ingredient[],
  employees: Employee[],
  branchIds: string[]
) {
  const rand = rng(42);
  const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)];
  const weightedHour = () => {
    const total = HOUR_WEIGHTS.reduce((s, w) => s + w, 0);
    let x = rand() * total;
    for (let h = 0; h < 24; h++) if ((x -= HOUR_WEIGHTS[h]) < 0) return h;
    return 12;
  };
  const menu = products.filter((p) => !p.archived);
  const popular = menu.filter((p) => p.bestseller);
  const cashiers = employees.filter((e) => e.role === 'cashier' || e.role === 'manager');
  const orders: Order[] = [];
  const expenses: Expense[] = [];
  const attendance: Attendance[] = [];
  const today = startOfDay(new Date());

  for (let d = days; d >= 1; d--) {
    const day = subDays(today, d);
    const weekend = [0, 6].includes(day.getDay());
    const count = Math.round((weekend ? 45 : 32) + rand() * 18);
    for (let k = 0; k < count; k++) {
      const at = addMinutes(setHours(day, weightedHour()), Math.floor(rand() * 60));
      const lines = Array.from({ length: 1 + Math.floor(rand() * 3) }, () => {
        const product = rand() < 0.35 && popular.length ? pick(popular) : pick(menu);
        let c = defaultCustomizations(product, groups);
        for (const g of groupsFor(product, groups)) {
          if (g.multi) {
            if (rand() < 0.25) c = setChoice(c, g, pick(g.choices).name);
          } else if (rand() < 0.4) c = setChoice(c, g, pick(g.choices).name);
        }
        return { product, quantity: rand() < 0.8 ? 1 : 2, customizations: c, price: unitPriceFor(product, c, groups) };
      });
      const online = rand() < 0.4;
      const subtotal = lines.reduce((s, l) => s + l.price * l.quantity, 0);
      const senior = !online && rand() < 0.06 ? ('senior' as const) : undefined;
      const promo = rand() < 0.12 ? round2(subtotal * 0.1) : 0;
      const type = online ? pick(['takeaway', 'takeaway', 'delivery', 'dine-in'] as const) : pick(['dine-in', 'dine-in', 'takeaway'] as const);
      const totals = computeTotals({ subtotal, promoDiscount: promo, discountType: senior, deliveryFee: type === 'delivery' ? 49 : 0 });
      const method: PaymentMethod = online ? pick(['gcash', 'gcash', 'maya', 'card', 'cash']) : pick(['cash', 'cash', 'cash', 'gcash', 'card', 'maya']);
      const roll = rand();
      const status = roll < 0.03 ? 'cancelled' : roll < 0.04 ? 'refunded' : 'completed';
      const id = `DEMO-${format(at, 'yyMMddHHmm')}-${k}`;
      const order: Order = {
        id,
        orderNumber: `${online ? 'BB' : 'POS'}-${format(at, 'ddHHmm')}${k}`,
        source: online ? 'online' : 'pos',
        branchId: rand() < 0.7 ? branchIds[0] : branchIds[1] ?? branchIds[0],
        type,
        customerId: rand() < 0.15 ? pick(['c1', 'c2', 'c3']) : undefined,
        customerName: online ? pick(['Bea', 'Paolo', 'Kim', 'Rafa', 'Joy', 'Nico', 'Ella', 'Marco']) : undefined,
        items: lines.map((l, n) => ({
          id: `${k}-${n}`,
          productId: l.product.id,
          productName: l.product.name,
          quantity: l.quantity,
          price: l.price,
          customizations: l.customizations,
          station: l.product.station,
          status: 'completed',
        })),
        subtotal: totals.subtotal,
        discount: totals.discount,
        discountType: senior,
        promoLabel: promo ? 'Promo' : undefined,
        deliveryFee: totals.deliveryFee || undefined,
        tax: totals.vat,
        total: totals.total,
        paymentMethod: method,
        payments: [{ method, amount: totals.total }],
        paymentStatus: status === 'cancelled' ? 'unpaid' : status === 'refunded' ? 'refunded' : 'paid',
        status,
        createdAt: at.toISOString(),
        cashierId: online ? 'online' : pick(cashiers)?.id ?? 'e3',
        stockDeducted: status !== 'cancelled',
        pointsEarned: 0,
      };
      order.cogs = round2(orderCogs(order, products, groups, ingredients));
      orders.push(order);
    }

    // Operating expenses
    if (day.getDate() === 1) {
      expenses.push({ id: crypto.randomUUID(), category: 'rent', amount: 85000, date: format(day, 'yyyy-MM-dd'), note: 'Monthly rent', branchId: branchIds[0] });
      expenses.push({ id: crypto.randomUUID(), category: 'utilities', amount: Math.round(14000 + rand() * 4000), date: format(day, 'yyyy-MM-dd'), note: 'Electricity & water', branchId: branchIds[0] });
    }
    if (day.getDay() === 5) {
      expenses.push({ id: crypto.randomUUID(), category: 'salaries', amount: 42000, date: format(day, 'yyyy-MM-dd'), note: 'Weekly payroll', branchId: branchIds[0] });
    }
    if (rand() < 0.25) {
      expenses.push({ id: crypto.randomUUID(), category: pick(['supplies', 'maintenance', 'marketing'] as const), amount: Math.round(800 + rand() * 4000), date: format(day, 'yyyy-MM-dd'), branchId: branchIds[0] });
    }

    // Attendance for the last two weeks
    if (d <= 14) {
      for (const e of employees.filter((x) => x.role !== 'owner')) {
        if (rand() < 0.2) continue;
        const start = addMinutes(setHours(day, 6 + Math.floor(rand() * 4)), Math.floor(rand() * 20));
        attendance.push({ id: crypto.randomUUID(), employeeId: e.id, timeIn: start.toISOString(), timeOut: addMinutes(start, 480 + Math.floor(rand() * 60)).toISOString() });
      }
    }
  }
  return { orders, expenses, attendance };
}
