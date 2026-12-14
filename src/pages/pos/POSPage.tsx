import { useState } from 'react';
import { format, isSameDay } from 'date-fns';
import { Search, Plus, Minus, Trash2, PauseCircle, PlayCircle, Receipt as ReceiptIcon, Printer, UserSearch, X, Ban, Undo2, Tag } from 'lucide-react';
import { toast } from 'sonner';
import { useStore, useCurrentUser } from '../../store';
import type { Customer, Order, Payment, PaymentMethod, PosLine, Product } from '../../types';
import { computeTotals, describeCustomizations, isOrderable, money, round2, type DiscountType } from '../../lib/pricing';
import { defaultCustomizations, groupsFor, unitPriceFor } from '../../lib/menu';
import { evaluatePromotions } from '../../lib/promotions';
import { PAYMENT_LABEL, STATUS_BADGE, orderNumber, statusLabel } from '../../lib/orders';
import ProductCustomizer, { Stepper } from '../../components/ProductCustomizer';
import Receipt from '../../components/Receipt';
import AuthorizeModal from '../../components/AuthorizeModal';
import { Badge, Button, Input, Modal } from '../../components/ui';

const ORDER_TYPES: { value: Order['type']; label: string }[] = [
  { value: 'dine-in', label: 'Dine-in' },
  { value: 'takeaway', label: 'Take-out' },
  { value: 'delivery', label: 'Delivery' },
];
const METHODS: PaymentMethod[] = ['cash', 'gcash', 'maya', 'card', 'giftcard'];

function CustomizeModal({ product, onClose, onAdd }: { product: Product; onClose: () => void; onAdd: (line: PosLine) => void }) {
  const optionGroups = useStore((s) => s.optionGroups);
  const [c, setC] = useState(() => defaultCustomizations(product, optionGroups));
  const [qty, setQty] = useState(1);
  const unit = unitPriceFor(product, c, optionGroups);
  return (
    <Modal open onClose={onClose} title={product.name}>
      <ProductCustomizer product={product} value={c} onChange={setC} />
      <div className="flex items-center justify-between mt-6">
        <Stepper value={qty} onChange={setQty} min={1} label="quantity" />
        <Button onClick={() => onAdd({ id: crypto.randomUUID(), productId: product.id, quantity: qty, customizations: c, unitPrice: unit })}>
          Add · {money(unit * qty)}
        </Button>
      </div>
    </Modal>
  );
}

function PayModal({ total, onClose, onPaid }: { total: number; onClose: () => void; onPaid: (payments: Payment[], tendered?: number, giftCode?: string) => void }) {
  const { settings, giftCards } = useStore();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [amount, setAmount] = useState('');
  const [giftCode, setGiftCode] = useState('');
  const [tendered, setTendered] = useState<number>();
  const paid = round2(payments.reduce((s, p) => s + p.amount, 0));
  const remaining = round2(total - paid);
  const enabled = METHODS.filter((m) => m === 'giftcard' || settings.paymentMethods[m as Exclude<PaymentMethod, 'giftcard'>]);
  const card = giftCards.find((g) => g.code.toUpperCase() === giftCode.trim().toUpperCase());

  const add = () => {
    let value = Number(amount) || remaining;
    if (value <= 0) return;
    if (method === 'giftcard') {
      if (!card) return toast.error('Gift card not found');
      value = Math.min(value, card.balance, remaining);
      if (value <= 0) return toast.error('Gift card has no balance');
    }
    // Cash may exceed what's due — the excess is change
    if (method === 'cash') setTendered((t) => (t ?? 0) + value);
    else if (value > remaining) return toast.error('Non-cash payments can’t exceed the balance');
    setPayments([...payments, { method, amount: round2(Math.min(value, remaining)), reference: method === 'giftcard' ? card!.code : undefined }]);
    setAmount('');
  };

  const change = tendered != null ? round2(tendered - (payments.filter((p) => p.method === 'cash').reduce((s, p) => s + p.amount, 0))) : 0;

  return (
    <Modal open onClose={onClose} title="Take payment">
      <div className="text-center mb-4">
        <p className="text-sm text-gray-500">Total due</p>
        <p className="text-4xl font-black text-espresso">{money(total)}</p>
        {paid > 0 && <p className={`font-semibold ${remaining > 0 ? 'text-amber-700' : 'text-green-700'}`}>{remaining > 0 ? `Remaining ${money(remaining)}` : 'Fully paid'}</p>}
      </div>

      {payments.length > 0 && (
        <ul className="mb-4 space-y-1">
          {payments.map((p, k) => (
            <li key={k} className="flex items-center justify-between bg-gray-50 rounded-lg px-3 py-2 text-sm">
              <span>{PAYMENT_LABEL[p.method]}{p.reference ? ` · ${p.reference}` : ''}</span>
              <span className="flex items-center gap-2 font-semibold">
                {money(p.amount)}
                <button onClick={() => { setPayments(payments.filter((_, i) => i !== k)); if (p.method === 'cash') setTendered(undefined); }} aria-label="Remove payment"><X className="w-4 h-4" /></button>
              </span>
            </li>
          ))}
          {change > 0 && <li className="flex justify-between px-3 text-sm font-bold text-green-700"><span>Change</span><span>{money(change)}</span></li>}
        </ul>
      )}

      {remaining > 0 && (
        <div className="space-y-3">
          <div className="grid grid-cols-5 gap-2">
            {enabled.map((m) => (
              <button key={m} onClick={() => setMethod(m)} className={`py-2 rounded-lg text-sm font-medium ${method === m ? 'bg-espresso text-cream' : 'bg-gray-100 hover:bg-gray-200'}`}>
                {PAYMENT_LABEL[m]}
              </button>
            ))}
          </div>
          {method === 'giftcard' && (
            <div>
              <Input placeholder="Gift card code" value={giftCode} onChange={(e) => setGiftCode(e.target.value)} className="uppercase" />
              {card && <p className="text-xs text-green-700 mt-1">Balance {money(card.balance)}</p>}
            </div>
          )}
          <div className="flex gap-2">
            <Input type="number" inputMode="decimal" min={0} placeholder={`Amount (default ${money(remaining)})`} value={amount} onChange={(e) => setAmount(e.target.value)} />
            <Button variant="dark" onClick={add}>Add</Button>
          </div>
          {method === 'cash' && (
            <div className="flex flex-wrap gap-2">
              {[remaining, 100, 200, 500, 1000].filter((v, i, a) => a.indexOf(v) === i).map((v) => (
                <button key={v} onClick={() => setAmount(String(v))} className="px-3 py-1.5 rounded-lg bg-gray-100 text-sm hover:bg-gray-200">{v === remaining ? 'Exact' : money(v)}</button>
              ))}
            </div>
          )}
          <p className="text-xs text-gray-500">Add more than one payment to split the bill.</p>
        </div>
      )}

      <Button className="w-full mt-5" disabled={remaining > 0} onClick={() => onPaid(payments, tendered, payments.find((p) => p.method === 'giftcard')?.reference)}>
        Complete sale
      </Button>
    </Modal>
  );
}

function TransactionsModal({ onClose, onReprint }: { onClose: () => void; onReprint: (o: Order) => void }) {
  const { orders, updateOrderStatus } = useStore();
  const [q, setQ] = useState('');
  const [action, setAction] = useState<{ order: Order; kind: 'void' | 'refund' } | null>(null);
  const today = orders.filter((o) => isSameDay(new Date(o.createdAt), new Date())).slice().reverse();
  const list = today.filter((o) => !q || o.orderNumber.toLowerCase().includes(q.toLowerCase()) || o.customerName?.toLowerCase().includes(q.toLowerCase()));

  return (
    <Modal open onClose={onClose} title="Today’s transactions" wide>
      <Input placeholder="Search order # or name" value={q} onChange={(e) => setQ(e.target.value)} className="mb-4" />
      {list.length === 0 ? (
        <p className="text-center text-gray-500 py-8">No transactions yet today.</p>
      ) : (
        <ul className="divide-y">
          {list.map((o) => {
            const voidable = ['pending', 'confirmed', 'preparing', 'ready'].includes(o.status);
            const refundable = o.status === 'completed' || (o.status === 'out-for-delivery' && o.paymentStatus === 'paid');
            return (
              <li key={o.id} className="py-3 flex flex-wrap items-center gap-3">
                <div className="flex-1 min-w-40">
                  <p className="font-semibold">{o.orderNumber} <span className="text-gray-400 font-normal text-sm">{format(new Date(o.createdAt), 'h:mm a')}</span></p>
                  <p className="text-sm text-gray-500 truncate">{o.items.map((i) => `${i.quantity}× ${i.productName}`).join(', ')}</p>
                </div>
                <Badge className={STATUS_BADGE[o.status]}>{statusLabel(o)}</Badge>
                <span className="font-semibold w-24 text-right">{money(o.total)}</span>
                <div className="flex gap-1">
                  <Button size="sm" variant="outline" onClick={() => onReprint(o)}><Printer className="w-4 h-4" /></Button>
                  {voidable && <Button size="sm" variant="outline" onClick={() => setAction({ order: o, kind: 'void' })}><Ban className="w-4 h-4" /> Void</Button>}
                  {refundable && <Button size="sm" variant="outline" onClick={() => setAction({ order: o, kind: 'refund' })}><Undo2 className="w-4 h-4" /> Refund</Button>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {action && (
        <AuthorizeModal
          open
          title={`${action.kind === 'void' ? 'Void' : 'Refund'} ${action.order.orderNumber}`}
          onClose={() => setAction(null)}
          onAuthorized={(by, reason) => {
            updateOrderStatus(action.order.id, action.kind === 'void' ? 'cancelled' : 'refunded', { reason, authorizedBy: by.id });
            toast.success(`${action.order.orderNumber} ${action.kind === 'void' ? 'voided' : `refunded ${money(action.order.total)}`} · approved by ${by.firstName}`);
            setAction(null);
          }}
        />
      )}
    </Modal>
  );
}

export default function POSPage() {
  const { products, tables, createOrder, optionGroups, heldOrders, upsert, remove, promotions, customers, settings, logActivity } = useStore();
  const user = useCurrentUser();
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [lines, setLines] = useState<PosLine[]>([]);
  const [orderType, setOrderType] = useState<Order['type']>('dine-in');
  const [selectedTable, setSelectedTable] = useState<number | null>(null);
  const [discountType, setDiscountType] = useState<DiscountType | ''>('');
  const [customerName, setCustomerName] = useState('');
  const [member, setMember] = useState<Customer | null>(null);
  const [memberQuery, setMemberQuery] = useState('');
  const [usePoints, setUsePoints] = useState(false);
  const [promoCode, setPromoCode] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [customizing, setCustomizing] = useState<Product | null>(null);
  const [paying, setPaying] = useState(false);
  const [showHeld, setShowHeld] = useState(false);
  const [showTx, setShowTx] = useState(false);
  const [receipt, setReceipt] = useState<{ order: Order; tendered?: number } | null>(null);

  const menu = products.filter((p) => p.available && !p.archived);
  const categories = ['All', ...Array.from(new Set(menu.map((p) => p.category)))];
  const filteredProducts = menu
    .filter((p) => selectedCategory === 'All' || p.category === selectedCategory)
    .filter((p) => p.name.toLowerCase().includes(searchTerm.trim().toLowerCase()));
  const freeTables = tables.filter((t) => t.status === 'available');
  const productOf = (id: string) => products.find((p) => p.id === id)!;

  const addLine = (line: PosLine) =>
    setLines((prev) => {
      const same = prev.find((l) => l.productId === line.productId && JSON.stringify(l.customizations) === JSON.stringify(line.customizations));
      return same ? prev.map((l) => (l === same ? { ...l, quantity: l.quantity + line.quantity } : l)) : [...prev, line];
    });

  const tapProduct = (product: Product) => {
    if (!isOrderable(product)) return;
    if (groupsFor(product, optionGroups).length) return setCustomizing(product);
    const c = defaultCustomizations(product, optionGroups);
    addLine({ id: crypto.randomUUID(), productId: product.id, quantity: 1, customizations: c, unitPrice: unitPriceFor(product, c, optionGroups) });
  };

  const updateQuantity = (id: string, delta: number) =>
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, quantity: l.quantity + delta } : l)).filter((l) => l.quantity > 0));

  const subtotal = lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);
  const promo = evaluatePromotions(lines, promotions, products, {
    code: promoCode || undefined,
    tier: member?.membershipLevel,
    tierRate: member ? settings.tierDiscounts[member.membershipLevel] : 0,
  });
  const pointsAvailable = member ? Math.min(member.loyaltyPoints, Math.floor((subtotal - promo.total) / settings.pointValue)) : 0;
  const points = usePoints ? pointsAvailable : 0;
  const totals = computeTotals({
    subtotal,
    promoDiscount: promo.total,
    pointsValue: points * settings.pointValue,
    discountType: discountType || undefined,
    vatRate: settings.vatRate,
    seniorPwdRate: settings.seniorPwdRate,
  });

  const reset = () => {
    setLines([]);
    setSelectedTable(null);
    setDiscountType('');
    setCustomerName('');
    setMember(null);
    setUsePoints(false);
    setPromoCode('');
  };

  const findMember = () => {
    const q = memberQuery.trim().toLowerCase().replace(/[\s-]/g, '');
    const c = customers.find((x) => x.phone.replace(/[\s-]/g, '') === q || x.email.toLowerCase() === q);
    if (!c) return toast.error('No member with that phone or email');
    setMember(c);
    setCustomerName(`${c.firstName} ${c.lastName}`);
    setMemberQuery('');
  };

  const hold = () => {
    if (!lines.length) return;
    const label = customerName.trim() || `Hold #${heldOrders.length + 1}`;
    upsert('heldOrders', { id: crypto.randomUUID(), label, lines, createdAt: new Date().toISOString() });
    toast.success(`Held “${label}”`);
    reset();
  };

  const resume = (id: string) => {
    const h = heldOrders.find((x) => x.id === id);
    if (!h) return;
    if (lines.length) hold();
    setLines(h.lines);
    setCustomerName(h.label.startsWith('Hold #') ? '' : h.label);
    remove('heldOrders', id);
    setShowHeld(false);
  };

  const startCheckout = () => {
    if (lines.length === 0) return toast.error('Add at least one item');
    if (orderType === 'dine-in' && !selectedTable) return toast.error('Please select a table');
    if (promoCode && promo.codeError) return toast.error(promo.codeError);
    setPaying(true);
  };

  const completeSale = (payments: Payment[], tendered?: number, giftCode?: string) => {
    const now = Date.now();
    const order: Order = {
      id: `POS-${now}`,
      orderNumber: orderNumber('POS'),
      source: 'pos',
      type: orderType,
      tableNumber: orderType === 'dine-in' ? selectedTable ?? undefined : undefined,
      customerId: member?.id,
      customerName: customerName.trim() || undefined,
      customerPhone: member?.phone,
      items: lines.map((l) => {
        const p = productOf(l.productId);
        return {
          id: crypto.randomUUID(),
          productId: l.productId,
          productName: p.name,
          quantity: l.quantity,
          price: l.unitPrice,
          customizations: l.customizations,
          station: p.station,
          status: 'pending' as const,
        };
      }),
      subtotal: totals.subtotal,
      discount: totals.discount,
      discountType: discountType || (promo.total > 0 ? 'voucher' : undefined),
      promoCode: promo.codeApplied ? promoCode.toUpperCase() : undefined,
      promoLabel: promo.applied.map((a) => a.label).join(', ') || undefined,
      pointsRedeemed: points || undefined,
      tax: totals.vat,
      total: totals.total,
      paymentMethod: payments.length > 1 ? 'split' : payments[0]?.method ?? 'cash',
      payments,
      paymentStatus: 'paid',
      status: 'confirmed',
      createdAt: new Date(now).toISOString(),
      cashierId: user?.id ?? 'pos',
    };
    createOrder(order, { giftCardCode: giftCode });
    logActivity(`POS sale ${order.orderNumber} ${money(order.total)}`);
    setPaying(false);
    setReceipt({ order, tendered });
    reset();
  };

  const seg = (active: boolean) =>
    `py-2 rounded-lg text-sm font-medium transition-colors ${active ? 'bg-espresso text-cream' : 'bg-gray-100 hover:bg-gray-200'}`;

  return (
    <div className="h-full flex flex-col md:flex-row">
      {/* Products */}
      <div className="flex-1 flex flex-col p-4 min-h-0">
        <div className="flex gap-2 mb-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="search"
              placeholder="Search products…"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-caramel"
            />
          </div>
          <Button variant="outline" onClick={() => setShowHeld(true)}>
            <PlayCircle className="w-4 h-4" /> Held{heldOrders.length ? ` (${heldOrders.length})` : ''}
          </Button>
          <Button variant="outline" onClick={() => setShowTx(true)}>
            <ReceiptIcon className="w-4 h-4" /> <span className="hidden lg:inline">Transactions</span>
          </Button>
        </div>

        <div className="flex gap-2 mb-4 overflow-x-auto pb-1">
          {categories.map((category) => (
            <button
              key={category}
              onClick={() => setSelectedCategory(category)}
              className={`px-4 py-2 rounded-full whitespace-nowrap text-sm font-medium ${
                selectedCategory === category ? 'bg-espresso text-cream' : 'bg-white hover:bg-caramel/10'
              }`}
            >
              {category}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 content-start">
          {filteredProducts.map((product) => {
            const orderable = isOrderable(product);
            const qty = lines.filter((l) => l.productId === product.id).reduce((s, l) => s + l.quantity, 0);
            return (
              <button
                key={product.id}
                onClick={() => tapProduct(product)}
                disabled={!orderable}
                className="relative bg-white rounded-xl p-2.5 text-left hover:shadow-lg hover:ring-2 hover:ring-caramel/40 transition disabled:opacity-50 disabled:hover:ring-0"
              >
                {qty > 0 && (
                  <span className="absolute top-2 right-2 z-10 bg-caramel text-white text-xs font-bold rounded-full w-6 h-6 flex items-center justify-center">{qty}</span>
                )}
                <img src={product.image} alt="" loading="lazy" className="w-full h-24 object-cover rounded-lg mb-2" />
                <h3 className="font-semibold text-sm leading-tight">{product.name}</h3>
                <p className="text-espresso font-bold text-sm">{money(unitPriceFor(product, defaultCustomizations(product, optionGroups), optionGroups))}</p>
                {!orderable && <span className="text-xs text-red-600 font-semibold">Sold out</span>}
              </button>
            );
          })}
        </div>
      </div>

      {/* Ticket */}
      <div className="w-full md:w-[400px] bg-white border-t md:border-t-0 md:border-l flex flex-col max-h-[65vh] md:max-h-none">
        <div className="p-4 border-b space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">Current order</h2>
            <div className="flex gap-3">
              {lines.length > 0 && <button onClick={hold} className="text-sm text-gray-600 hover:text-caramel flex items-center gap-1"><PauseCircle className="w-4 h-4" /> Hold</button>}
              {lines.length > 0 && <button onClick={reset} className="text-sm text-gray-500 hover:text-red-600">Clear</button>}
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {ORDER_TYPES.map((t) => (
              <button key={t.value} onClick={() => setOrderType(t.value)} className={seg(orderType === t.value)}>{t.label}</button>
            ))}
          </div>
          {orderType === 'dine-in' && (
            <select
              value={selectedTable ?? ''}
              onChange={(e) => setSelectedTable(e.target.value ? Number(e.target.value) : null)}
              className="w-full p-2 border border-gray-200 rounded-lg"
            >
              <option value="">{freeTables.length ? 'Select table' : 'No tables available'}</option>
              {freeTables.map((t) => (
                <option key={t.id} value={t.number}>Table {t.number} ({t.capacity} seats)</option>
              ))}
            </select>
          )}
          {member ? (
            <div className="flex items-center justify-between bg-caramel/10 rounded-lg px-3 py-2 text-sm">
              <span><strong>{member.firstName} {member.lastName}</strong> · <span className="capitalize">{member.membershipLevel}</span> · {member.loyaltyPoints} pts</span>
              <button onClick={() => { setMember(null); setUsePoints(false); }} aria-label="Remove member"><X className="w-4 h-4" /></button>
            </div>
          ) : (
            <div className="flex gap-2">
              <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Customer name" className="flex-1 min-w-0 p-2 border border-gray-200 rounded-lg" />
              <input value={memberQuery} onChange={(e) => setMemberQuery(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && findMember()} placeholder="Member phone" className="w-32 p-2 border border-gray-200 rounded-lg" />
              <button onClick={findMember} className="px-2 rounded-lg bg-gray-100 hover:bg-gray-200" aria-label="Find member"><UserSearch className="w-4 h-4" /></button>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {lines.length === 0 ? (
            <p className="text-center text-gray-400 mt-8">Tap a product to add it</p>
          ) : (
            lines.map((l) => {
              const d = describeCustomizations(l.customizations);
              return (
                <div key={l.id} className="flex items-center gap-2 p-2 bg-gray-50 rounded-lg">
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm truncate">{productOf(l.productId)?.name}</p>
                    {d && <p className="text-xs text-gray-500 truncate">{d}</p>}
                    <p className="text-xs text-gray-500">{money(l.unitPrice)} × {l.quantity} = <span className="text-espresso font-bold">{money(l.unitPrice * l.quantity)}</span></p>
                  </div>
                  <button onClick={() => updateQuantity(l.id, -1)} className="p-1.5 bg-white border rounded-md" aria-label="Decrease">
                    {l.quantity === 1 ? <Trash2 className="w-4 h-4 text-red-500" /> : <Minus className="w-4 h-4" />}
                  </button>
                  <span className="w-6 text-center font-semibold">{l.quantity}</span>
                  <button onClick={() => updateQuantity(l.id, 1)} className="p-1.5 bg-white border rounded-md" aria-label="Increase">
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="p-4 border-t space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <select value={discountType} onChange={(e) => setDiscountType(e.target.value as DiscountType | '')} className="w-full p-2 border border-gray-200 rounded-lg text-sm">
              <option value="">No SC/PWD</option>
              <option value="senior">Senior Citizen</option>
              <option value="pwd">PWD</option>
            </select>
            <div className="relative">
              <Tag className="absolute left-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input value={promoCode} onChange={(e) => setPromoCode(e.target.value)} placeholder="Promo code" className={`w-full pl-7 p-2 border rounded-lg text-sm uppercase ${promoCode && promo.codeError ? 'border-red-400' : 'border-gray-200'}`} />
            </div>
          </div>
          {member && pointsAvailable > 0 && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={usePoints} onChange={(e) => setUsePoints(e.target.checked)} className="accent-caramel" />
              Redeem {pointsAvailable} points ({money(pointsAvailable * settings.pointValue)})
            </label>
          )}
          <div className="flex justify-between text-sm"><span>Subtotal</span><span>{money(totals.subtotal)}</span></div>
          {promo.applied.map((a) => (
            <div key={a.id} className="flex justify-between text-sm text-green-700"><span>{a.label}</span><span>−{money(a.amount)}</span></div>
          ))}
          {totals.pointsDiscount > 0 && <div className="flex justify-between text-sm text-green-700"><span>Points</span><span>−{money(totals.pointsDiscount)}</span></div>}
          {totals.scDiscount > 0 && <div className="flex justify-between text-sm text-green-700"><span>{discountType.toUpperCase()} discount</span><span>−{money(totals.scDiscount)}</span></div>}
          <div className="flex justify-between text-xs text-gray-500"><span>{discountType ? 'VAT exempt' : 'VAT (12%, included)'}</span><span>{money(totals.vat)}</span></div>
          <div className="flex justify-between font-bold text-lg border-t pt-2"><span>Total</span><span>{money(totals.total)}</span></div>
          <button onClick={startCheckout} disabled={lines.length === 0} className="w-full bg-caramel hover:brightness-110 text-white py-3 rounded-xl font-bold disabled:bg-gray-300">
            Charge {money(totals.total)}
          </button>
        </div>
      </div>

      {customizing && (
        <CustomizeModal
          product={customizing}
          onClose={() => setCustomizing(null)}
          onAdd={(line) => {
            addLine(line);
            setCustomizing(null);
          }}
        />
      )}
      {paying && <PayModal total={totals.total} onClose={() => setPaying(false)} onPaid={completeSale} />}
      {showHeld && (
        <Modal open onClose={() => setShowHeld(false)} title="Held orders">
          {heldOrders.length === 0 ? (
            <p className="text-center text-gray-500 py-6">No held orders.</p>
          ) : (
            <ul className="divide-y">
              {heldOrders.map((h) => (
                <li key={h.id} className="py-3 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold">{h.label}</p>
                    <p className="text-sm text-gray-500 truncate">{h.lines.map((l) => `${l.quantity}× ${productOf(l.productId)?.name}`).join(', ')} · {format(new Date(h.createdAt), 'h:mm a')}</p>
                  </div>
                  <Button size="sm" onClick={() => resume(h.id)}>Resume</Button>
                  <Button size="sm" variant="ghost" onClick={() => remove('heldOrders', h.id)} aria-label="Discard"><Trash2 className="w-4 h-4" /></Button>
                </li>
              ))}
            </ul>
          )}
        </Modal>
      )}
      {showTx && <TransactionsModal onClose={() => setShowTx(false)} onReprint={(o) => { setShowTx(false); setReceipt({ order: o }); }} />}
      {receipt && (
        <Modal open onClose={() => setReceipt(null)} title={`Sale complete · ${receipt.order.orderNumber}`}>
          <Receipt order={receipt.order} tendered={receipt.tendered} />
          <div className="grid grid-cols-2 gap-2 mt-4">
            <Button variant="outline" onClick={() => window.print()}><Printer className="w-4 h-4" /> Print receipt</Button>
            <Button onClick={() => setReceipt(null)}>New order</Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
