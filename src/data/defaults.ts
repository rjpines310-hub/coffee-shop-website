import { addDays, format } from 'date-fns';
import type {
  Branch,
  Customer,
  Employee,
  Ingredient,
  OptionGroup,
  Permission,
  Product,
  Promotion,
  Role,
  Settings,
  Supplier,
  Table,
} from '../types';

export const ALL_PERMISSIONS: Permission[] = [
  'dashboard', 'orders', 'menu', 'inventory', 'suppliers', 'promotions', 'customers', 'employees',
  'branches', 'reports', 'expenses', 'tables', 'settings', 'pos', 'kds', 'refunds',
];

export const ROLE_LABEL: Record<Role, string> = {
  owner: 'Owner',
  admin: 'Admin',
  manager: 'Manager',
  cashier: 'Cashier',
  barista: 'Barista',
  inventory: 'Inventory Staff',
};

export const DEFAULT_ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  owner: ALL_PERMISSIONS,
  admin: ALL_PERMISSIONS.filter((p) => p !== 'branches'),
  manager: ['dashboard', 'orders', 'inventory', 'suppliers', 'customers', 'employees', 'reports', 'expenses', 'tables', 'pos', 'kds', 'refunds'],
  cashier: ['orders', 'pos', 'tables', 'customers'],
  barista: ['orders', 'kds'],
  inventory: ['inventory', 'suppliers'],
};

export const DEFAULT_CATEGORIES = ['Hot Coffee', 'Iced Coffee', 'Non-Coffee Drinks', 'Tea', 'Breakfast', 'Main Meals', 'Sandwiches', 'Pastries', 'Desserts'];

// Ingredient ids referenced by option logic
export const ING = {
  beans: 'i1',
  milk: 'i2',
  cup12: 'i8',
  cup16: 'i9',
  oatMilk: 'i23',
  ice: 'i24',
  sugarSyrup: 'i25',
  whippedCream: 'i26',
  almondMilk: 'i27',
  tea: 'i28',
  caramel: 'i5',
};

export const DEFAULT_OPTION_GROUPS: OptionGroup[] = [
  {
    id: 'size',
    name: 'Size',
    multi: false,
    choices: [
      { id: 'regular', name: 'Regular', price: 0, deltas: [] },
      { id: 'large', name: 'Large', price: 30, deltas: [], scale: 1.5, swap: { from: ING.cup12, to: ING.cup16 } },
    ],
  },
  {
    id: 'temperature',
    name: 'Temperature',
    multi: false,
    choices: [
      { id: 'hot', name: 'Hot', price: 0, deltas: [] },
      { id: 'iced', name: 'Iced', price: 0, deltas: [{ ingredientId: ING.ice, quantity: 150 }] },
    ],
  },
  {
    id: 'milk',
    name: 'Milk',
    multi: false,
    choices: [
      { id: 'full-cream', name: 'Full Cream', price: 0, deltas: [] },
      { id: 'oat', name: 'Oat Milk', price: 30, deltas: [], swap: { from: ING.milk, to: ING.oatMilk } },
      { id: 'almond', name: 'Almond Milk', price: 30, deltas: [], swap: { from: ING.milk, to: ING.almondMilk } },
    ],
  },
  {
    id: 'sugar',
    name: 'Sugar level',
    multi: false,
    choices: [
      { id: 's0', name: '0%', price: 0, deltas: [] },
      { id: 's25', name: '25%', price: 0, deltas: [{ ingredientId: ING.sugarSyrup, quantity: 5 }] },
      { id: 's50', name: '50%', price: 0, deltas: [{ ingredientId: ING.sugarSyrup, quantity: 10 }] },
      { id: 's100', name: '100%', price: 0, deltas: [{ ingredientId: ING.sugarSyrup, quantity: 20 }] },
    ],
  },
  {
    id: 'addons',
    name: 'Add-ons',
    multi: true,
    choices: [
      { id: 'extra-espresso', name: 'Extra Espresso', price: 40, deltas: [{ ingredientId: ING.beans, quantity: 18 }], coffeeOnly: true },
      { id: 'whipped-cream', name: 'Whipped Cream', price: 25, deltas: [{ ingredientId: ING.whippedCream, quantity: 30 }] },
      { id: 'caramel-drizzle', name: 'Caramel Drizzle', price: 20, deltas: [{ ingredientId: ING.caramel, quantity: 10 }] },
    ],
  },
];

const week = (open: string, close: string) => Array.from({ length: 7 }, () => ({ open, close, closed: false }));

export const DEFAULT_SETTINGS: Settings = {
  storeName: 'brew&bite',
  tagline: 'Specialty coffee, all-day meals and fresh pastries.',
  address: '123 Coffee Street, Poblacion',
  city: 'Makati City, Metro Manila',
  phone: '0917 555 2739',
  email: 'hello@brewandbite.ph',
  mapQuery: 'Poblacion, Makati City',
  hours: week('07:00', '22:00'),
  vatRate: 0.12,
  seniorPwdRate: 0.2,
  deliveryEnabled: true,
  deliveryFee: 49,
  freeDeliveryMin: 800,
  paymentMethods: { cash: true, gcash: true, maya: true, card: true },
  stockDeduction: 'placed',
  pesosPerPoint: 50,
  pointValue: 1,
  tierThresholds: { silver: 2500, gold: 6000 },
  tierDiscounts: { bronze: 0, silver: 0.05, gold: 0.1 },
  rolePermissions: DEFAULT_ROLE_PERMISSIONS,
  currentBranchId: 'b1',
};

export const DEFAULT_BRANCHES: Branch[] = [
  { id: 'b1', name: 'Poblacion (Main)', address: '123 Coffee Street, Poblacion, Makati City', phone: '0917 555 2739', active: true },
  { id: 'b2', name: 'BGC High Street', address: '5th Ave cor. 28th St, Bonifacio Global City, Taguig', phone: '0917 555 8810', active: true },
];

export const DEFAULT_SUPPLIERS: Supplier[] = [
  { id: 's1', name: 'Bean Brothers Roastery', contact: 'Paolo Cruz', phone: '0918 222 1100', email: 'orders@beanbrothers.ph', address: 'Amadeo, Cavite' },
  { id: 's2', name: 'Dairy Fresh PH', contact: 'Liza Ramos', phone: '0917 333 4455', email: 'sales@dairyfresh.ph', address: 'Laguna' },
  { id: 's3', name: 'Metro Bakehouse', contact: 'June Tan', phone: '0919 444 7788', email: 'hello@metrobakehouse.ph', address: 'Pasig City' },
  { id: 's4', name: 'PackRight Supplies', contact: 'Ben Uy', phone: '0920 555 6677', email: 'ben@packright.ph', address: 'Valenzuela City' },
  { id: 's5', name: 'Fresh Harvest Produce', contact: 'Mila Santos', phone: '0921 666 1234', email: 'mila@freshharvest.ph', address: 'Benguet' },
];

export function makeIngredients(today = new Date()): Ingredient[] {
  const exp = (days: number) => format(addDays(today, days), 'yyyy-MM-dd');
  return [
    { id: 'i1', name: 'Coffee Beans', unit: 'g', currentStock: 10000, minStock: 2000, maxStock: 15000, cost: 1.2, supplierId: 's1', expiryDate: exp(90) },
    { id: 'i2', name: 'Fresh Milk', unit: 'ml', currentStock: 30000, minStock: 6000, maxStock: 40000, cost: 0.09, supplierId: 's2', expiryDate: exp(6) },
    { id: 'i3', name: 'Condensed Milk', unit: 'ml', currentStock: 5000, minStock: 1000, maxStock: 8000, cost: 0.12, supplierId: 's2', expiryDate: exp(120) },
    { id: 'i4', name: 'Vanilla Syrup', unit: 'ml', currentStock: 1500, minStock: 300, maxStock: 3000, cost: 0.15, supplierId: 's1' },
    { id: 'i5', name: 'Caramel Syrup', unit: 'ml', currentStock: 1200, minStock: 250, maxStock: 2500, cost: 0.15, supplierId: 's1' },
    { id: 'i6', name: 'Matcha Powder', unit: 'g', currentStock: 500, minStock: 100, maxStock: 1000, cost: 2.5, supplierId: 's1' },
    { id: 'i7', name: 'Chocolate Sauce', unit: 'ml', currentStock: 5000, minStock: 1000, maxStock: 8000, cost: 0.12, supplierId: 's1' },
    { id: 'i8', name: 'Regular Cup (12oz)', unit: 'pcs', currentStock: 500, minStock: 100, maxStock: 1000, cost: 4, supplierId: 's4' },
    { id: 'i9', name: 'Large Cup (16oz)', unit: 'pcs', currentStock: 500, minStock: 100, maxStock: 1000, cost: 5, supplierId: 's4' },
    { id: 'i10', name: 'Croissant', unit: 'pcs', currentStock: 50, minStock: 10, maxStock: 100, cost: 38, supplierId: 's3', expiryDate: exp(2) },
    { id: 'i11', name: 'Bread Slices', unit: 'pcs', currentStock: 200, minStock: 40, maxStock: 400, cost: 5, supplierId: 's3', expiryDate: exp(4) },
    { id: 'i12', name: 'Chicken Breast', unit: 'g', currentStock: 4000, minStock: 800, maxStock: 6000, cost: 0.25, supplierId: 's5', expiryDate: exp(3) },
    { id: 'i13', name: 'Bacon', unit: 'g', currentStock: 2000, minStock: 400, maxStock: 3000, cost: 0.4, supplierId: 's5', expiryDate: exp(10) },
    { id: 'i14', name: 'Lettuce', unit: 'g', currentStock: 800, minStock: 150, maxStock: 1500, cost: 0.08, supplierId: 's5', expiryDate: exp(4) },
    { id: 'i15', name: 'Tomato', unit: 'g', currentStock: 800, minStock: 150, maxStock: 1500, cost: 0.06, supplierId: 's5', expiryDate: exp(5) },
    { id: 'i16', name: 'Pasta', unit: 'g', currentStock: 5000, minStock: 1000, maxStock: 8000, cost: 0.02, supplierId: 's5' },
    { id: 'i17', name: 'Alfredo Sauce', unit: 'ml', currentStock: 3000, minStock: 600, maxStock: 5000, cost: 0.08, supplierId: 's2', expiryDate: exp(14) },
    { id: 'i18', name: 'Parmesan Cheese', unit: 'g', currentStock: 800, minStock: 150, maxStock: 1500, cost: 0.3, supplierId: 's2', expiryDate: exp(45) },
    { id: 'i19', name: 'Beef Patty', unit: 'g', currentStock: 3000, minStock: 600, maxStock: 5000, cost: 0.4, supplierId: 's5', expiryDate: exp(7) },
    { id: 'i20', name: 'Burger Bun', unit: 'pcs', currentStock: 80, minStock: 20, maxStock: 160, cost: 15, supplierId: 's3', expiryDate: exp(3) },
    { id: 'i21', name: 'French Fries', unit: 'g', currentStock: 4000, minStock: 800, maxStock: 6000, cost: 0.05, supplierId: 's5' },
    { id: 'i22', name: 'Cheesecake Slice', unit: 'pcs', currentStock: 40, minStock: 10, maxStock: 80, cost: 70, supplierId: 's3', expiryDate: exp(5) },
    { id: 'i23', name: 'Oat Milk', unit: 'ml', currentStock: 12000, minStock: 2500, maxStock: 20000, cost: 0.2, supplierId: 's2', expiryDate: exp(30) },
    { id: 'i24', name: 'Ice', unit: 'g', currentStock: 30000, minStock: 5000, maxStock: 50000, cost: 0.005 },
    { id: 'i25', name: 'Sugar Syrup', unit: 'ml', currentStock: 8000, minStock: 1500, maxStock: 10000, cost: 0.05, supplierId: 's1' },
    { id: 'i26', name: 'Whipped Cream', unit: 'ml', currentStock: 3000, minStock: 600, maxStock: 5000, cost: 0.25, supplierId: 's2', expiryDate: exp(12) },
    { id: 'i27', name: 'Almond Milk', unit: 'ml', currentStock: 8000, minStock: 1500, maxStock: 12000, cost: 0.22, supplierId: 's2', expiryDate: exp(30) },
    { id: 'i28', name: 'Earl Grey Tea Leaves', unit: 'g', currentStock: 1000, minStock: 200, maxStock: 2000, cost: 1.5, supplierId: 's1' },
  ];
}

const U = (id: string) => `https://images.unsplash.com/${id}?w=800`;
const r = (ingredientId: string, quantity: number) => ({ ingredientId, quantity });

export const DEFAULT_PRODUCTS: Product[] = [
  { id: 'p1', name: 'Espresso', description: 'Rich and bold double shot pulled from our house blend.', price: 95, category: 'Hot Coffee', image: U('photo-1510591509098-f4fdc6d0ff04'), station: 'barista', available: true, soldOut: false, isPromo: false, ingredients: [r('i1', 18), r('i8', 1)] },
  { id: 'p2', name: 'Americano', description: 'Espresso lengthened with hot water — clean and smooth.', price: 120, category: 'Hot Coffee', image: U('photo-1509042239860-f550ce710b93'), station: 'barista', available: true, soldOut: false, isPromo: false, ingredients: [r('i1', 18), r('i8', 1)] },
  {
    id: 'p3', name: 'Spanish Latte', description: 'Espresso with sweetened condensed milk and silky milk. Our signature.', price: 165, category: 'Hot Coffee', image: U('photo-1561882468-9110e03e0f78'), station: 'barista', available: true, soldOut: false, isPromo: true, promoPrice: 149, bestseller: true,
    ingredients: [r('i1', 18), r('i2', 150), r('i3', 20), r('i8', 1)],
    recipeBySize: { large: [r('i1', 18), r('i2', 200), r('i3', 30), r('i9', 1)] },
  },
  { id: 'p4', name: 'Caramel Macchiato', description: 'Vanilla, milk, espresso and a caramel drizzle on top.', price: 185, category: 'Hot Coffee', image: U('photo-1485808191679-5f86510681a2'), station: 'barista', available: true, soldOut: false, isPromo: false, bestseller: true, ingredients: [r('i1', 18), r('i2', 150), r('i4', 15), r('i5', 10), r('i8', 1)] },
  { id: 'p13', name: 'Iced Mocha', description: 'Espresso, chocolate sauce and cold milk over ice.', price: 175, category: 'Iced Coffee', image: U('photo-1517701604599-bb29b565090c'), station: 'barista', available: true, soldOut: false, isPromo: false, ingredients: [r('i1', 18), r('i2', 150), r('i7', 30), r('i8', 1)] },
  { id: 'p5', name: 'Matcha Latte', description: 'Ceremonial-grade matcha whisked into steamed milk.', price: 175, category: 'Non-Coffee Drinks', image: U('photo-1515823064-d6e0c04616a7'), station: 'barista', available: true, soldOut: false, isPromo: false, ingredients: [r('i6', 10), r('i2', 200), r('i8', 1)] },
  { id: 'p6', name: 'Iced Chocolate', description: 'Rich chocolate with cold milk over ice.', price: 145, category: 'Non-Coffee Drinks', image: U('photo-1461023058943-07fcbe16d735'), station: 'barista', available: true, soldOut: false, isPromo: false, ingredients: [r('i7', 40), r('i2', 150), r('i8', 1)] },
  { id: 'p14', name: 'Earl Grey Milk Tea', description: 'Bergamot-scented black tea with fresh milk.', price: 140, category: 'Tea', image: U('photo-1556679343-c7306c1976bc'), station: 'barista', available: true, soldOut: false, isPromo: false, ingredients: [r('i28', 5), r('i2', 120), r('i8', 1)] },
  { id: 'p7', name: 'Croissant', description: 'Buttery, flaky French pastry baked every morning.', price: 85, category: 'Pastries', image: U('photo-1623334044303-241021148842'), station: 'kitchen', available: true, soldOut: false, isPromo: false, ingredients: [r('i10', 1)] },
  { id: 'p8', name: 'Clubhouse Sandwich', description: 'Triple-decker with chicken, bacon, lettuce and tomato.', price: 245, category: 'Sandwiches', image: U('photo-1567234669003-dce7a7a88821'), station: 'kitchen', available: true, soldOut: false, isPromo: false, bestseller: true, ingredients: [r('i11', 3), r('i12', 80), r('i13', 40), r('i14', 50), r('i15', 30)] },
  { id: 'p9', name: 'Chicken Alfredo', description: 'Creamy pasta with grilled chicken and parmesan.', price: 325, category: 'Main Meals', image: U('photo-1645112411341-6c4fd023714a'), station: 'kitchen', available: true, soldOut: false, isPromo: false, ingredients: [r('i16', 150), r('i12', 100), r('i17', 80), r('i18', 30)] },
  { id: 'p10', name: 'Beef Burger', description: 'Angus beef patty with cheese, lettuce and fries.', price: 295, category: 'Main Meals', image: U('photo-1568901346375-23c9450c58cd'), station: 'kitchen', available: true, soldOut: false, isPromo: false, ingredients: [r('i19', 150), r('i20', 1), r('i14', 30), r('i21', 100)] },
  { id: 'p11', name: 'Carbonara', description: 'Classic pasta with bacon and a silky cream sauce.', price: 285, category: 'Main Meals', image: U('photo-1612874742237-6526221588e3'), station: 'kitchen', available: true, soldOut: false, isPromo: false, ingredients: [r('i16', 150), r('i13', 60), r('i17', 70)] },
  { id: 'p15', name: 'Bacon & Egg Toast', description: 'Thick toast, crispy bacon and a soft fried egg.', price: 195, category: 'Breakfast', image: U('photo-1525351484163-7529414344d8'), station: 'kitchen', available: true, soldOut: false, isPromo: false, ingredients: [r('i11', 2), r('i13', 50)] },
  { id: 'p12', name: 'Blueberry Cheesecake', description: 'Creamy cheesecake with a fresh blueberry topping.', price: 165, category: 'Desserts', image: U('photo-1563805042-7684c019e1cb'), station: 'kitchen', available: true, soldOut: false, isPromo: false, ingredients: [r('i22', 1)] },
];

export function makePromotions(today = new Date()): Promotion[] {
  const y = today.getFullYear();
  return [
    { id: 'pr1', name: 'Welcome 10% off', description: '10% off your order of ₱300 or more. Use code WELCOME10.', kind: 'code', code: 'WELCOME10', discountType: 'percent', value: 10, minSpend: 300, active: true },
    { id: 'pr2', name: 'Happy Hour', description: '15% off all hot coffee every day from 2PM to 5PM — applied automatically.', kind: 'happy-hour', discountType: 'percent', value: 15, category: 'Hot Coffee', startHour: 14, endHour: 17, active: true },
    { id: 'pr3', name: 'Latte + Croissant', description: 'A Spanish Latte and a buttery croissant for ₱199.', kind: 'bundle', discountType: 'fixed', value: 0, bundleProductIds: ['p3', 'p7'], bundlePrice: 199, active: true, image: U('photo-1495474472287-4d71bcdd2085') },
    { id: 'pr4', name: 'Holiday Sweets', description: '20% off all desserts this holiday season.', kind: 'seasonal', discountType: 'percent', value: 20, category: 'Desserts', startsAt: `${y}-11-01`, endsAt: `${y}-12-31`, active: true },
    { id: 'pr5', name: '₱50 off big orders', description: '₱50 off orders of ₱1,000 or more. Use code BIG50.', kind: 'code', code: 'BIG50', discountType: 'fixed', value: 50, minSpend: 1000, active: true },
  ];
}

export function makeCustomers(): Customer[] {
  const now = new Date().toISOString();
  return [
    { id: 'c1', firstName: 'John', lastName: 'Doe', email: 'john@example.com', phone: '09171234567', loyaltyPoints: 450, totalSpent: 6500, membershipLevel: 'gold', createdAt: now },
    { id: 'c2', firstName: 'Jane', lastName: 'Smith', email: 'jane@example.com', phone: '09181234567', loyaltyPoints: 280, totalSpent: 2800, membershipLevel: 'silver', createdAt: now },
    { id: 'c3', firstName: 'Mike', lastName: 'Johnson', email: 'mike@example.com', phone: '09191234567', loyaltyPoints: 150, totalSpent: 1500, membershipLevel: 'bronze', createdAt: now },
  ];
}

export const DEFAULT_TABLES: Table[] = [2, 2, 4, 4, 4, 6, 6, 8].map((capacity, k) => ({
  id: `t${k + 1}`,
  number: k + 1,
  capacity,
  status: 'available' as const,
}));

export const DEFAULT_EMPLOYEES: Employee[] = [
  { id: 'e0', firstName: 'Rosa', lastName: 'Dizon', email: 'rosa@brewandbite.ph', role: 'owner', phone: '09100000000', active: true, pin: '1111', branchId: 'b1', hourlyRate: 0 },
  { id: 'e1', firstName: 'Admin', lastName: 'User', email: 'admin@brewandbite.ph', role: 'admin', phone: '09101111111', active: true, pin: '1234', branchId: 'b1', hourlyRate: 150 },
  { id: 'e2', firstName: 'Maria', lastName: 'Santos', email: 'maria@brewandbite.ph', role: 'manager', phone: '09102222222', active: true, pin: '2222', branchId: 'b1', hourlyRate: 120 },
  { id: 'e3', firstName: 'Carlos', lastName: 'Reyes', email: 'carlos@brewandbite.ph', role: 'cashier', phone: '09103333333', active: true, pin: '3333', branchId: 'b1', hourlyRate: 80 },
  { id: 'e4', firstName: 'Ana', lastName: 'Lopez', email: 'ana@brewandbite.ph', role: 'barista', phone: '09104444444', active: true, pin: '4444', branchId: 'b1', hourlyRate: 85 },
  { id: 'e5', firstName: 'Miguel', lastName: 'Garcia', email: 'miguel@brewandbite.ph', role: 'barista', phone: '09105555555', active: true, pin: '5555', branchId: 'b1', hourlyRate: 85 },
  { id: 'e6', firstName: 'Lea', lastName: 'Villanueva', email: 'lea@brewandbite.ph', role: 'inventory', phone: '09106666666', active: true, pin: '6666', branchId: 'b1', hourlyRate: 80 },
];
