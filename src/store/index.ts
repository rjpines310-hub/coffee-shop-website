import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  ActivityLog,
  Attendance,
  Branch,
  CartItem,
  Customer,
  CustomerNotification,
  Employee,
  Expense,
  GiftCard,
  HeldOrder,
  Ingredient,
  ItemStatus,
  OptionGroup,
  Order,
  OrderStatus,
  Product,
  Promotion,
  PurchaseOrder,
  Review,
  Settings,
  Shift,
  StockMove,
  StockMoveType,
  Supplier,
  Table,
} from '../types';
import {
  DEFAULT_BRANCHES,
  DEFAULT_CATEGORIES,
  DEFAULT_EMPLOYEES,
  DEFAULT_OPTION_GROUPS,
  DEFAULT_PRODUCTS,
  DEFAULT_SETTINGS,
  DEFAULT_SUPPLIERS,
  DEFAULT_TABLES,
  makeCustomers,
  makeIngredients,
  makePromotions,
} from '../data/defaults';
import { consumption, orderCogs } from '../lib/menu';
import { STATUS_MESSAGE, pointsFor, tierFor } from '../lib/orders';

/** Collections edited through the generic upsert/remove actions */
type ListKey =
  | 'products'
  | 'ingredients'
  | 'suppliers'
  | 'purchaseOrders'
  | 'customers'
  | 'reviews'
  | 'tables'
  | 'employees'
  | 'shifts'
  | 'promotions'
  | 'giftCards'
  | 'branches'
  | 'expenses'
  | 'heldOrders';

interface AppState {
  products: Product[];
  categories: string[];
  optionGroups: OptionGroup[];

  ingredients: Ingredient[];
  stockMoves: StockMove[];
  suppliers: Supplier[];
  purchaseOrders: PurchaseOrder[];

  orders: Order[];
  lastOrderId: string | null;
  /** Orders placed from this browser — drives customer notifications */
  myOrderIds: string[];
  notifications: CustomerNotification[];

  customers: Customer[];
  currentCustomerId: string | null;
  reviews: Review[];

  tables: Table[];
  employees: Employee[];
  currentUserId: string | null;
  attendance: Attendance[];
  shifts: Shift[];
  activity: ActivityLog[];

  promotions: Promotion[];
  giftCards: GiftCard[];
  branches: Branch[];
  expenses: Expense[];
  heldOrders: HeldOrder[];
  settings: Settings;

  cart: CartItem[];
  cartPromoCode: string;
  /** Set by scanning a table QR code */
  qrTable: number | null;

  // Generic CRUD
  upsert: <K extends ListKey>(key: K, item: AppState[K][number]) => void;
  remove: (key: ListKey, id: string) => void;

  // Cart
  addToCart: (item: CartItem) => void;
  removeFromCart: (itemId: string) => void;
  updateCartQuantity: (itemId: string, quantity: number) => void;
  clearCart: () => void;
  setCartPromoCode: (code: string) => void;
  setQrTable: (table: number | null) => void;

  // Orders
  createOrder: (order: Order, opts?: { giftCardCode?: string }) => void;
  updateOrderStatus: (orderId: string, status: OrderStatus, opts?: { reason?: string; authorizedBy?: string }) => void;
  updateOrderItemStatus: (orderId: string, itemId: string, status: ItemStatus) => void;
  verifyPayment: (orderId: string, reference?: string) => void;
  togglePriority: (orderId: string) => void;
  markNotificationsRead: () => void;

  // Menu
  updateProduct: (productId: string, patch: Partial<Product>) => void;
  addCategory: (name: string) => void;
  renameCategory: (from: string, to: string) => void;
  removeCategory: (name: string) => void;
  setOptionGroup: (group: OptionGroup) => void;

  // Inventory
  adjustStock: (ingredientId: string, change: number, type: StockMoveType, note?: string) => void;
  setStockCount: (ingredientId: string, counted: number) => void;
  restockIngredient: (ingredientId: string) => void;
  receivePurchaseOrder: (poId: string) => void;

  // Customers
  registerCustomer: (c: Customer) => void;
  setCurrentCustomer: (id: string | null) => void;
  addReview: (review: Review) => void;

  // Staff
  setCurrentUser: (id: string | null) => void;
  clockIn: (employeeId: string) => void;
  clockOut: (employeeId: string) => void;
  logActivity: (action: string) => void;

  // Misc
  issueGiftCard: (card: GiftCard) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  importDemo: (data: { orders: Order[]; expenses: Expense[]; attendance: Attendance[] }) => void;
}

// Seed images that were dead links or showed the wrong dish
const IMAGE_FIXES: Record<string, string> = {
  'https://images.unsplash.com/photo-1555507036-ab794f4ade0a?w=800': 'https://images.unsplash.com/photo-1623334044303-241021148842?w=800',
  'https://images.unsplash.com/photo-1546554137-f86b9593a222?w=800': 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?w=800',
};

const MAX_LOG = 1000;
const now = () => new Date().toISOString();
const uid = () => crypto.randomUUID();

const sameCustomizations = (a: CartItem['customizations'], b: CartItem['customizations']) =>
  JSON.stringify(a) === JSON.stringify(b);

/** Order status follows its items: any work started → preparing, everything done → ready. */
const deriveOrderStatus = (order: Order): Order['status'] => {
  if (!['confirmed', 'preparing', 'ready'].includes(order.status)) return order.status;
  const done = order.items.every((i) => i.status === 'ready' || i.status === 'completed');
  if (done) return 'ready';
  if (order.items.some((i) => i.status !== 'pending')) return 'preparing';
  return 'confirmed';
};

/** Deduct (sign 1) or return (sign -1) an order's ingredients, logging each movement. */
function moveStock(state: AppState, order: Order, sign: 1 | -1, by?: string) {
  const need = consumption(order.items, state.products, state.optionGroups, state.ingredients);
  const at = now();
  const moves: StockMove[] = [];
  const ingredients = state.ingredients.map((ing) => {
    const qty = need.get(ing.id);
    if (!qty) return ing;
    moves.push({ id: uid(), ingredientId: ing.id, change: -sign * qty, type: sign === 1 ? 'sale' : 'restore', note: order.orderNumber, at, by });
    return { ...ing, currentStock: Math.max(0, Math.round((ing.currentStock - sign * qty) * 100) / 100) };
  });
  return { ingredients, stockMoves: [...moves, ...state.stockMoves].slice(0, MAX_LOG * 5) };
}

function notify(state: AppState, order: Order, status: OrderStatus): CustomerNotification[] {
  const msg = STATUS_MESSAGE[status];
  if (!msg || !state.myOrderIds.includes(order.id)) return state.notifications;
  return [{ id: uid(), orderId: order.id, message: `${order.orderNumber}: ${msg}`, at: now(), read: false }, ...state.notifications].slice(0, 50);
}

const logEntry = (state: AppState, action: string): ActivityLog[] =>
  [{ id: uid(), employeeId: state.currentUserId ?? undefined, action, at: now() }, ...state.activity].slice(0, MAX_LOG);

export const useStore = create<AppState>()(
  persist(
    (set, get) => ({
      products: DEFAULT_PRODUCTS,
      categories: DEFAULT_CATEGORIES,
      optionGroups: DEFAULT_OPTION_GROUPS,
      ingredients: makeIngredients(),
      stockMoves: [],
      suppliers: DEFAULT_SUPPLIERS,
      purchaseOrders: [],
      orders: [],
      lastOrderId: null,
      myOrderIds: [],
      notifications: [],
      customers: makeCustomers(),
      currentCustomerId: null,
      reviews: [],
      tables: DEFAULT_TABLES,
      employees: DEFAULT_EMPLOYEES,
      currentUserId: null,
      attendance: [],
      shifts: [],
      activity: [],
      promotions: makePromotions(),
      giftCards: [],
      branches: DEFAULT_BRANCHES,
      expenses: [],
      heldOrders: [],
      settings: DEFAULT_SETTINGS,
      cart: [],
      cartPromoCode: '',
      qrTable: null,

      upsert: (key, item) =>
        set((state) => {
          const list = state[key] as Array<{ id: string }>;
          const exists = list.some((x) => x.id === (item as { id: string }).id);
          return { [key]: exists ? list.map((x) => (x.id === (item as { id: string }).id ? item : x)) : [...list, item] } as Partial<AppState>;
        }),
      remove: (key, id) => set((state) => ({ [key]: (state[key] as Array<{ id: string }>).filter((x) => x.id !== id) }) as Partial<AppState>),

      // Identical product + customizations stack into one cart line
      addToCart: (item) =>
        set((state) => {
          const existing = state.cart.find(
            (i) => i.product.id === item.product.id && sameCustomizations(i.customizations, item.customizations)
          );
          if (!existing) return { cart: [...state.cart, item] };
          return {
            cart: state.cart.map((i) =>
              i === existing
                ? { ...i, quantity: i.quantity + item.quantity, totalPrice: i.unitPrice * (i.quantity + item.quantity) }
                : i
            ),
          };
        }),
      removeFromCart: (itemId) => set((state) => ({ cart: state.cart.filter((i) => i.id !== itemId) })),
      updateCartQuantity: (itemId, quantity) =>
        set((state) => ({
          cart: state.cart.map((i) =>
            i.id === itemId ? { ...i, quantity: Math.max(1, quantity), totalPrice: i.unitPrice * Math.max(1, quantity) } : i
          ),
        })),
      clearCart: () => set({ cart: [], cartPromoCode: '' }),
      setCartPromoCode: (code) => set({ cartPromoCode: code }),
      setQrTable: (table) => set({ qrTable: table }),

      // Placing an order snapshots its cost, consumes inventory (if configured), redeems points/gift cards and seats dine-in guests
      createOrder: (input, opts = {}) =>
        set((state) => {
          const at = input.createdAt;
          let order: Order = {
            ...input,
            cogs: orderCogs({ ...input, cogs: undefined }, state.products, state.optionGroups, state.ingredients),
            statusHistory: [{ status: input.status, at, by: state.currentUserId ?? undefined }],
            branchId: input.branchId ?? state.settings.currentBranchId,
          };
          let patch: Partial<AppState> = {};
          if (state.settings.stockDeduction === 'placed') {
            patch = moveStock(state, order, 1, state.currentUserId ?? undefined);
            order = { ...order, stockDeducted: true };
          }
          const customers = order.customerId && order.pointsRedeemed
            ? state.customers.map((c) => (c.id === order.customerId ? { ...c, loyaltyPoints: Math.max(0, c.loyaltyPoints - order.pointsRedeemed!) } : c))
            : state.customers;
          const giftAmount = order.payments?.find((p) => p.method === 'giftcard')?.amount ?? 0;
          const giftCards = opts.giftCardCode && giftAmount
            ? state.giftCards.map((g) => (g.code === opts.giftCardCode ? { ...g, balance: Math.max(0, g.balance - giftAmount) } : g))
            : state.giftCards;
          const tables =
            order.type === 'dine-in' && order.tableNumber
              ? state.tables.map((t) =>
                  t.number === order.tableNumber ? { ...t, status: 'occupied' as const, currentOrderId: order.id } : t
                )
              : state.tables;
          const online = order.source === 'online';
          return {
            ...patch,
            orders: [...state.orders, order],
            customers,
            giftCards,
            tables,
            lastOrderId: online ? order.id : state.lastOrderId,
            myOrderIds: online ? [...state.myOrderIds, order.id].slice(-50) : state.myOrderIds,
            activity: logEntry(state, `Created order ${order.orderNumber}`),
          };
        }),

      updateOrderStatus: (orderId, status, opts = {}) =>
        set((state) => {
          const order = state.orders.find((o) => o.id === orderId);
          if (!order || order.status === status) return {};
          const at = now();
          let next: Order = {
            ...order,
            status,
            statusHistory: [...(order.statusHistory ?? []), { status, at, by: state.currentUserId ?? undefined }],
            ...(opts.reason && { refundReason: opts.reason }),
            ...(opts.authorizedBy && { authorizedBy: opts.authorizedBy }),
          };
          let patch: Partial<AppState> = {};
          let customers = state.customers;

          if (status === 'completed') {
            next.items = next.items.map((i) => ({ ...i, status: 'completed' as const }));
            if (!next.stockDeducted) {
              patch = moveStock(state, next, 1, state.currentUserId ?? undefined);
              next.stockDeducted = true;
            }
            // Pay-later orders are settled on completion
            if (next.paymentStatus === 'unpaid') next.paymentStatus = 'paid';
            if (next.customerId && next.pointsEarned == null) {
              const earned = pointsFor(next.total, state.settings);
              next.pointsEarned = earned;
              customers = customers.map((c) => {
                if (c.id !== next.customerId) return c;
                const totalSpent = c.totalSpent + next.total;
                return { ...c, loyaltyPoints: c.loyaltyPoints + earned, totalSpent, membershipLevel: tierFor(totalSpent, state.settings) };
              });
            }
          }

          if (status === 'cancelled' || status === 'refunded') {
            // Ingredients come back only if nothing was made yet
            if (next.stockDeducted && ['pending', 'confirmed'].includes(order.status)) {
              patch = moveStock(state, next, -1, state.currentUserId ?? undefined);
              next.stockDeducted = false;
            }
            if (status === 'refunded') next.paymentStatus = 'refunded';
            customers = customers.map((c) => {
              if (c.id !== next.customerId) return c;
              const totalSpent = next.pointsEarned != null ? Math.max(0, c.totalSpent - next.total) : c.totalSpent;
              return {
                ...c,
                loyaltyPoints: Math.max(0, c.loyaltyPoints + (next.pointsRedeemed ?? 0) - (next.pointsEarned ?? 0)),
                totalSpent,
                membershipLevel: tierFor(totalSpent, state.settings),
              };
            });
            next = { ...next, pointsEarned: 0 };
          }

          const finished = ['completed', 'cancelled', 'refunded'].includes(status);
          return {
            ...patch,
            customers,
            orders: state.orders.map((o) => (o.id === orderId ? next : o)),
            tables: finished
              ? state.tables.map((t) => (t.currentOrderId === orderId ? { ...t, status: 'cleaning' as const, currentOrderId: undefined } : t))
              : state.tables,
            notifications: notify(state, next, status),
            activity: logEntry(state, `${order.orderNumber} → ${status}${opts.reason ? ` (${opts.reason})` : ''}`),
          };
        }),

      updateOrderItemStatus: (orderId, itemId, status) =>
        set((state) => {
          const order = state.orders.find((o) => o.id === orderId);
          if (!order) return {};
          const updated = { ...order, items: order.items.map((item) => (item.id === itemId ? { ...item, status } : item)) };
          const derived = deriveOrderStatus(updated);
          const next =
            derived === order.status
              ? updated
              : { ...updated, status: derived, statusHistory: [...(order.statusHistory ?? []), { status: derived, at: now() }] };
          return {
            orders: state.orders.map((o) => (o.id === orderId ? next : o)),
            notifications: derived !== order.status ? notify(state, next, derived) : state.notifications,
          };
        }),

      verifyPayment: (orderId, reference) =>
        set((state) => {
          const order = state.orders.find((o) => o.id === orderId);
          if (!order) return {};
          const status = order.status === 'pending' ? 'confirmed' : order.status;
          const next: Order = {
            ...order,
            paymentStatus: 'paid',
            status,
            payments: (order.payments ?? []).map((p) => (reference && p.method !== 'giftcard' ? { ...p, reference } : p)),
            statusHistory: status !== order.status ? [...(order.statusHistory ?? []), { status, at: now() }] : order.statusHistory,
          };
          return {
            orders: state.orders.map((o) => (o.id === orderId ? next : o)),
            notifications: status !== order.status ? notify(state, next, status) : state.notifications,
            activity: logEntry(state, `Payment verified for ${order.orderNumber}`),
          };
        }),

      togglePriority: (orderId) =>
        set((state) => ({ orders: state.orders.map((o) => (o.id === orderId ? { ...o, priority: !o.priority } : o)) })),

      markNotificationsRead: () => set((state) => ({ notifications: state.notifications.map((n) => ({ ...n, read: true })) })),

      updateProduct: (productId, patch) =>
        set((state) => ({
          products: state.products.map((p) => (p.id === productId ? { ...p, ...patch } : p)),
          activity: logEntry(state, `Updated product ${state.products.find((p) => p.id === productId)?.name ?? productId}`),
        })),
      addCategory: (name) => set((state) => (state.categories.includes(name) ? {} : { categories: [...state.categories, name] })),
      renameCategory: (from, to) =>
        set((state) => ({
          categories: state.categories.map((c) => (c === from ? to : c)),
          products: state.products.map((p) => (p.category === from ? { ...p, category: to } : p)),
          promotions: state.promotions.map((p) => (p.category === from ? { ...p, category: to } : p)),
        })),
      removeCategory: (name) => set((state) => ({ categories: state.categories.filter((c) => c !== name) })),
      setOptionGroup: (group) =>
        set((state) => ({
          optionGroups: state.optionGroups.map((g) => (g.id === group.id ? group : g)),
          activity: logEntry(state, `Updated ${group.name} options`),
        })),

      adjustStock: (ingredientId, change, type, note) =>
        set((state) => {
          const ing = state.ingredients.find((i) => i.id === ingredientId);
          if (!ing || !change) return {};
          return {
            ingredients: state.ingredients.map((i) =>
              i.id === ingredientId ? { ...i, currentStock: Math.max(0, Math.round((i.currentStock + change) * 100) / 100) } : i
            ),
            stockMoves: [{ id: uid(), ingredientId, change, type, note, at: now(), by: state.currentUserId ?? undefined }, ...state.stockMoves],
            activity: logEntry(state, `${type} ${change > 0 ? '+' : ''}${change} ${ing.unit} ${ing.name}`),
          };
        }),
      setStockCount: (ingredientId, counted) => {
        const ing = get().ingredients.find((i) => i.id === ingredientId);
        if (ing) get().adjustStock(ingredientId, counted - ing.currentStock, 'count', 'Physical count');
      },
      restockIngredient: (ingredientId) => {
        const ing = get().ingredients.find((i) => i.id === ingredientId);
        if (ing) get().adjustStock(ingredientId, ing.maxStock - ing.currentStock, 'stock-in', 'Restock to max');
      },
      receivePurchaseOrder: (poId) =>
        set((state) => {
          const po = state.purchaseOrders.find((p) => p.id === poId);
          if (!po || po.status === 'received') return {};
          const at = now();
          const moves: StockMove[] = po.lines.map((l) => ({
            id: uid(), ingredientId: l.ingredientId, change: l.quantity, type: 'purchase', note: po.number, at, by: state.currentUserId ?? undefined,
          }));
          return {
            purchaseOrders: state.purchaseOrders.map((p) => (p.id === poId ? { ...p, status: 'received', receivedAt: at } : p)),
            ingredients: state.ingredients.map((i) => {
              const line = po.lines.find((l) => l.ingredientId === i.id);
              return line ? { ...i, currentStock: i.currentStock + line.quantity, cost: line.unitCost || i.cost } : i;
            }),
            stockMoves: [...moves, ...state.stockMoves],
            activity: logEntry(state, `Received ${po.number}`),
          };
        }),

      registerCustomer: (c) => set((state) => ({ customers: [...state.customers, c], currentCustomerId: c.id })),
      setCurrentCustomer: (id) => set({ currentCustomerId: id }),
      addReview: (review) =>
        set((state) => ({
          reviews: [review, ...state.reviews],
          orders: state.orders.map((o) => (o.id === review.orderId ? { ...o, reviewed: true } : o)),
        })),

      setCurrentUser: (id) =>
        set((state) => {
          const who = state.employees.find((e) => e.id === (id ?? state.currentUserId));
          const action = id ? `Signed in` : `Signed out`;
          return {
            currentUserId: id,
            activity: [{ id: uid(), employeeId: who?.id, action, at: now() }, ...state.activity].slice(0, MAX_LOG),
          };
        }),
      clockIn: (employeeId) =>
        set((state) =>
          state.attendance.some((a) => a.employeeId === employeeId && !a.timeOut)
            ? {}
            : {
                attendance: [{ id: uid(), employeeId, timeIn: now() }, ...state.attendance],
                activity: [{ id: uid(), employeeId, action: 'Timed in', at: now() }, ...state.activity].slice(0, MAX_LOG),
              }
        ),
      clockOut: (employeeId) =>
        set((state) => ({
          attendance: state.attendance.map((a) => (a.employeeId === employeeId && !a.timeOut ? { ...a, timeOut: now() } : a)),
          activity: [{ id: uid(), employeeId, action: 'Timed out', at: now() }, ...state.activity].slice(0, MAX_LOG),
        })),
      logActivity: (action) => set((state) => ({ activity: logEntry(state, action) })),

      issueGiftCard: (card) => set((state) => ({ giftCards: [...state.giftCards, card] })),
      updateSettings: (patch) =>
        set((state) => ({ settings: { ...state.settings, ...patch }, activity: logEntry(state, 'Updated settings') })),
      importDemo: ({ orders, expenses, attendance }) =>
        set((state) => ({
          orders: [...orders, ...state.orders].sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
          expenses: [...state.expenses, ...expenses],
          attendance: [...attendance, ...state.attendance],
        })),
    }),
    {
      name: 'coffee-shop-storage',
      version: 4,
      migrate: (persisted, version) => {
        const state = persisted as Partial<AppState> & { currentUser?: unknown };
        if (version < 1) {
          state.cart = (state.cart ?? []).map((i) => ({ ...i, unitPrice: i.unitPrice ?? i.totalPrice / i.quantity }));
          state.orders = (state.orders ?? []).map((o) => ({ ...o, source: o.source ?? (o.id.startsWith('POS') ? 'pos' : 'online') }));
        }
        if (version < 3) {
          const fixImage = (p: Product) => (IMAGE_FIXES[p.image] ? { ...p, image: IMAGE_FIXES[p.image] } : p);
          state.products = (state.products ?? []).map(fixImage);
          state.cart = (state.cart ?? []).map((i) => ({ ...i, product: fixImage(i.product) }));
        }
        // v4: full coffee-shop system — bring in new seed records without touching edited ones
        if (version < 4) {
          const products = state.products ?? [];
          state.products = [
            ...products.map((p) => {
              const d = DEFAULT_PRODUCTS.find((x) => x.id === p.id);
              return d ? { ...p, bestseller: p.bestseller ?? d.bestseller, recipeBySize: p.recipeBySize ?? d.recipeBySize } : p;
            }),
            ...DEFAULT_PRODUCTS.filter((d) => !products.some((p) => p.id === d.id)),
          ];
          const ingredients = state.ingredients ?? [];
          state.ingredients = [
            ...ingredients.map((i) => {
              const d = makeIngredients().find((x) => x.id === i.id);
              return d ? { ...i, supplierId: i.supplierId ?? d.supplierId, expiryDate: i.expiryDate ?? d.expiryDate } : i;
            }),
            ...makeIngredients().filter((d) => !ingredients.some((i) => i.id === d.id)),
          ];
          const employees = state.employees ?? [];
          state.employees = [
            ...employees.map((e) => {
              const d = DEFAULT_EMPLOYEES.find((x) => x.id === e.id);
              // v3 had a separate 'kitchen' role; kitchen staff now use the Barista role (KDS access)
              const role = (String(e.role) === 'kitchen' ? 'barista' : e.role) as Employee['role'];
              return { ...e, role, pin: e.pin ?? d?.pin ?? '0000', branchId: e.branchId ?? 'b1' };
            }),
            ...DEFAULT_EMPLOYEES.filter((d) => !employees.some((e) => e.id === d.id)),
          ];
          state.categories = [...new Set([...(state.categories ?? []), ...DEFAULT_CATEGORIES])];
          state.orders = (state.orders ?? []).map((o) => ({
            ...o,
            paymentStatus: o.paymentStatus ?? (o.status === 'cancelled' ? 'unpaid' : 'paid'),
            payments: o.payments ?? [{ method: o.paymentMethod === 'split' ? 'cash' : o.paymentMethod, amount: o.total }],
            stockDeducted: o.stockDeducted ?? true,
            branchId: o.branchId ?? 'b1',
          }));
          state.myOrderIds = (state.orders ?? []).filter((o) => o.source === 'online').map((o) => o.id);
          delete state.currentUser;
        }
        return state as AppState;
      },
    }
  )
);

/** Signed-in staff member, resolved fresh so edits apply immediately */
export const useCurrentUser = () => useStore((s) => s.employees.find((e) => e.id === s.currentUserId) ?? null);
export const useCurrentCustomer = () => useStore((s) => s.customers.find((c) => c.id === s.currentCustomerId) ?? null);

// Keep tabs in sync (e.g. KDS in one tab, order tracking in another)
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === 'coffee-shop-storage') useStore.persist.rehydrate();
  });
}
