export interface RecipeLine {
  ingredientId: string;
  quantity: number;
}

export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  category: string;
  image: string;
  station: 'barista' | 'kitchen';
  available: boolean;
  soldOut: boolean;
  /** Archived products are hidden everywhere but kept for order history */
  archived?: boolean;
  isPromo: boolean;
  promoPrice?: number;
  bestseller?: boolean;
  /** Base (Regular) recipe */
  ingredients: RecipeLine[];
  /** Per-size recipe overrides, keyed by size choice id */
  recipeBySize?: Record<string, RecipeLine[]>;
  variants?: Array<{ id: string; name: string; price: number }>;
  addOns?: Array<{ id: string; name: string; price: number }>;
}

export type OptionGroupId = 'size' | 'temperature' | 'milk' | 'sugar' | 'addons';

export interface OptionChoice {
  id: string;
  name: string;
  price: number;
  /** Extra ingredients consumed per unit when chosen */
  deltas: RecipeLine[];
  /** Replace one recipe ingredient with another (e.g. fresh milk → oat milk) */
  swap?: { from: string; to: string };
  /** Size only: multiplier applied to the base recipe when no per-size recipe is set */
  scale?: number;
  /** Only offered on coffee drinks (e.g. extra espresso) */
  coffeeOnly?: boolean;
  archived?: boolean;
}

export interface OptionGroup {
  id: OptionGroupId;
  name: string;
  multi: boolean;
  choices: OptionChoice[];
}

export interface Ingredient {
  id: string;
  name: string;
  unit: string;
  currentStock: number;
  minStock: number;
  maxStock: number;
  /** Cost per unit */
  cost: number;
  supplierId?: string;
  expiryDate?: string;
}

export type StockMoveType = 'sale' | 'restore' | 'stock-in' | 'stock-out' | 'adjustment' | 'waste' | 'count' | 'purchase';

export interface StockMove {
  id: string;
  ingredientId: string;
  change: number;
  type: StockMoveType;
  note?: string;
  at: string;
  by?: string;
}

export interface Supplier {
  id: string;
  name: string;
  contact: string;
  phone: string;
  email: string;
  address?: string;
}

export interface PurchaseOrder {
  id: string;
  number: string;
  supplierId: string;
  lines: Array<{ ingredientId: string; quantity: number; unitCost: number }>;
  status: 'draft' | 'ordered' | 'received' | 'cancelled';
  createdAt: string;
  receivedAt?: string;
  notes?: string;
}

export type ItemStatus = 'pending' | 'preparing' | 'ready' | 'completed';

export interface Customizations {
  size?: string;
  temperature?: string;
  sugarLevel?: string;
  milk?: string;
  addOns: string[];
  /** Legacy: older orders stored extra shots as a count */
  extraShots?: number;
  toppings?: string[];
}

export interface OrderItem {
  id: string;
  productId: string;
  productName: string;
  quantity: number;
  price: number;
  customizations: Customizations;
  station: 'barista' | 'kitchen';
  status: ItemStatus;
}

export type OrderStatus =
  | 'pending' // Pending Payment
  | 'confirmed'
  | 'preparing'
  | 'ready'
  | 'out-for-delivery'
  | 'completed'
  | 'cancelled'
  | 'refunded';

export type PaymentMethod = 'cash' | 'gcash' | 'maya' | 'card' | 'giftcard';

export interface Payment {
  method: PaymentMethod;
  amount: number;
  reference?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  type: 'dine-in' | 'takeaway' | 'delivery';
  tableNumber?: number;
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  deliveryAddress?: string;
  source: 'online' | 'pos';
  branchId?: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  discountType?: 'senior' | 'pwd' | 'voucher';
  promoCode?: string;
  promoLabel?: string;
  pointsRedeemed?: number;
  pointsEarned?: number;
  deliveryFee?: number;
  tax: number;
  total: number;
  /** Primary method; 'split' when several payments were taken */
  paymentMethod: PaymentMethod | 'split';
  payments?: Payment[];
  paymentStatus?: 'unpaid' | 'paid' | 'refunded';
  status: OrderStatus;
  statusHistory?: Array<{ status: OrderStatus; at: string; by?: string }>;
  createdAt: string;
  scheduledFor?: string;
  priority?: boolean;
  cashierId: string;
  notes?: string;
  /** Ingredient cost snapshot at the time of sale */
  cogs?: number;
  stockDeducted?: boolean;
  refundReason?: string;
  authorizedBy?: string;
  reviewed?: boolean;
}

export type MembershipLevel = 'bronze' | 'silver' | 'gold';

export interface Customer {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  loyaltyPoints: number;
  totalSpent: number;
  membershipLevel: MembershipLevel;
  birthday?: string;
  address?: string;
  passwordHash?: string;
  createdAt: string;
}

export interface Review {
  id: string;
  orderId: string;
  customerId?: string;
  customerName: string;
  rating: number;
  comment: string;
  productIds: string[];
  createdAt: string;
  hidden?: boolean;
}

export interface Table {
  id: string;
  number: number;
  capacity: number;
  status: 'available' | 'occupied' | 'reserved' | 'cleaning';
  currentOrderId?: string;
  reservationId?: string;
  reservedFor?: string;
  reservedAt?: string;
}

export type Role = 'owner' | 'admin' | 'manager' | 'cashier' | 'barista' | 'inventory';

export type Permission =
  | 'dashboard'
  | 'orders'
  | 'menu'
  | 'inventory'
  | 'suppliers'
  | 'promotions'
  | 'customers'
  | 'employees'
  | 'branches'
  | 'reports'
  | 'expenses'
  | 'tables'
  | 'settings'
  | 'pos'
  | 'kds'
  | 'refunds';

export interface Employee {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: Role;
  phone: string;
  active: boolean;
  pin: string;
  branchId?: string;
  hourlyRate?: number;
}

export interface Attendance {
  id: string;
  employeeId: string;
  timeIn: string;
  timeOut?: string;
}

export interface Shift {
  id: string;
  employeeId: string;
  date: string; // yyyy-MM-dd
  start: string; // HH:mm
  end: string;
}

export interface ActivityLog {
  id: string;
  employeeId?: string;
  action: string;
  at: string;
}

export interface Promotion {
  id: string;
  name: string;
  description: string;
  kind: 'code' | 'happy-hour' | 'bundle' | 'seasonal';
  /** Customer-entered code (kind 'code') */
  code?: string;
  discountType: 'percent' | 'fixed';
  value: number;
  minSpend?: number;
  /** Limit to a category (happy hour / seasonal) */
  category?: string;
  /** Bundle: products that make up the bundle, and its price */
  bundleProductIds?: string[];
  bundlePrice?: number;
  /** Happy hour window, 24h */
  startHour?: number;
  endHour?: number;
  startsAt?: string;
  endsAt?: string;
  active: boolean;
  image?: string;
}

export interface GiftCard {
  id: string;
  code: string;
  initialBalance: number;
  balance: number;
  purchaserName: string;
  recipientName?: string;
  message?: string;
  createdAt: string;
  paymentMethod: PaymentMethod;
}

export interface Branch {
  id: string;
  name: string;
  address: string;
  phone: string;
  active: boolean;
}

export interface Expense {
  id: string;
  category: 'rent' | 'utilities' | 'supplies' | 'salaries' | 'marketing' | 'maintenance' | 'other';
  amount: number;
  date: string; // yyyy-MM-dd
  note?: string;
  branchId?: string;
}

export interface HeldOrder {
  id: string;
  label: string;
  lines: PosLine[];
  createdAt: string;
}

export interface PosLine {
  id: string;
  productId: string;
  quantity: number;
  customizations: Customizations;
  unitPrice: number;
}

export interface CustomerNotification {
  id: string;
  orderId: string;
  message: string;
  at: string;
  read: boolean;
}

export interface DayHours {
  open: string; // HH:mm
  close: string;
  closed: boolean;
}

export interface Settings {
  storeName: string;
  tagline: string;
  address: string;
  city: string;
  phone: string;
  email: string;
  mapQuery: string;
  /** 0 = Sunday */
  hours: DayHours[];
  vatRate: number;
  seniorPwdRate: number;
  deliveryEnabled: boolean;
  deliveryFee: number;
  freeDeliveryMin: number;
  paymentMethods: Record<Exclude<PaymentMethod, 'giftcard'>, boolean>;
  stockDeduction: 'placed' | 'completed';
  /** Pesos spent per loyalty point earned */
  pesosPerPoint: number;
  /** Peso value of one point when redeeming */
  pointValue: number;
  tierThresholds: { silver: number; gold: number };
  tierDiscounts: { bronze: number; silver: number; gold: number };
  rolePermissions: Record<Role, Permission[]>;
  currentBranchId: string;
}

export interface CartItem {
  id: string;
  product: Product;
  quantity: number;
  customizations: Customizations;
  unitPrice: number;
  totalPrice: number;
}
