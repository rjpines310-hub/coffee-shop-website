import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Trash2, Plus, Minus, ShoppingBag, Tag, X } from 'lucide-react';
import { useStore } from '../../store';
import { describeCustomizations, money } from '../../lib/pricing';
import { useCartPricing } from '../../hooks/useCartPricing';
import type { computeTotals } from '../../lib/pricing';
import type { AppliedPromo } from '../../lib/promotions';

export function OrderSummaryLines({ totals, applied }: { totals: ReturnType<typeof computeTotals>; applied: AppliedPromo[] }) {
  return (
    <div className="space-y-2">
      <div className="flex justify-between text-gray-600">
        <span>Subtotal</span>
        <span>{money(totals.subtotal)}</span>
      </div>
      {applied.map((a) => (
        <div key={a.id} className="flex justify-between text-green-700 text-sm">
          <span className="flex items-center gap-1"><Tag className="w-3.5 h-3.5" /> {a.label}</span>
          <span>−{money(a.amount)}</span>
        </div>
      ))}
      {totals.pointsDiscount > 0 && (
        <div className="flex justify-between text-green-700 text-sm">
          <span>Points redeemed</span>
          <span>−{money(totals.pointsDiscount)}</span>
        </div>
      )}
      {totals.deliveryFee > 0 && (
        <div className="flex justify-between text-gray-600">
          <span>Delivery fee</span>
          <span>{money(totals.deliveryFee)}</span>
        </div>
      )}
      <div className="flex justify-between text-gray-500 text-sm">
        <span>VAT (12%, included)</span>
        <span>{money(totals.vat)}</span>
      </div>
      <div className="border-t pt-3 flex justify-between font-bold text-lg text-espresso">
        <span>Total</span>
        <span>{money(totals.total)}</span>
      </div>
    </div>
  );
}

export function PromoCodeBox() {
  const { cartPromoCode, setCartPromoCode } = useStore();
  const { promo } = useCartPricing();
  const [code, setCode] = useState('');

  if (cartPromoCode && !promo.codeError) {
    return (
      <div className="flex items-center justify-between bg-green-50 text-green-800 rounded-xl px-3 py-2 text-sm">
        <span className="font-semibold flex items-center gap-2"><Tag className="w-4 h-4" /> {cartPromoCode.toUpperCase()} applied</span>
        <button onClick={() => setCartPromoCode('')} aria-label="Remove code"><X className="w-4 h-4" /></button>
      </div>
    );
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (code.trim()) setCartPromoCode(code.trim());
      }}
    >
      <div className="flex gap-2">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Promo code"
          className="flex-1 min-w-0 px-3 py-2 border border-gray-200 rounded-xl uppercase focus:outline-none focus:ring-2 focus:ring-caramel"
        />
        <button className="px-4 rounded-xl bg-espresso text-cream font-semibold">Apply</button>
      </div>
      {cartPromoCode && promo.codeError && <p className="text-red-600 text-sm mt-1">{promo.codeError}</p>}
    </form>
  );
}

export default function CartPage() {
  const { cart, removeFromCart, updateCartQuantity, clearCart } = useStore();
  const { totals, promo, customer } = useCartPricing();
  const count = cart.reduce((sum, item) => sum + item.quantity, 0);

  if (cart.length === 0) {
    return (
      <div className="container mx-auto px-4 py-24 text-center">
        <ShoppingBag className="w-14 h-14 text-caramel mx-auto mb-4" />
        <h1 className="text-2xl font-bold text-espresso mb-2">Your cart is empty</h1>
        <p className="text-gray-600 mb-8">Add something delicious to get started.</p>
        <Link to="/menu" className="inline-block bg-espresso text-cream px-8 py-3 rounded-full font-semibold hover:bg-coffee">
          Browse menu
        </Link>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-10">
      <div className="flex items-end justify-between mb-8">
        <h1 className="font-display text-4xl font-black text-espresso">Your cart <span className="text-gray-400 text-2xl font-sans font-medium">({count})</span></h1>
        <button onClick={clearCart} className="text-sm text-gray-500 hover:text-red-600">Clear cart</button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-4">
          {cart.map((item) => {
            const details = describeCustomizations(item.customizations);
            return (
              <div key={item.id} className="bg-white rounded-2xl shadow-md p-4 flex gap-4">
                <Link to={`/product/${item.product.id}`} className="shrink-0">
                  <img src={item.product.image} alt={item.product.name} className="w-24 h-24 object-cover rounded-xl" />
                </Link>
                <div className="flex-1 min-w-0 flex flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-semibold text-lg text-espresso">{item.product.name}</h3>
                      {details && <p className="text-sm text-gray-600">{details}</p>}
                      <p className="text-sm text-gray-400">{money(item.unitPrice)} each</p>
                    </div>
                    <button onClick={() => removeFromCart(item.id)} className="text-gray-400 hover:text-red-600 p-1" aria-label={`Remove ${item.product.name}`}>
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between mt-auto pt-2">
                    <div className="inline-flex items-center gap-2 border border-gray-200 rounded-full p-1">
                      <button
                        onClick={() => updateCartQuantity(item.id, item.quantity - 1)}
                        disabled={item.quantity <= 1}
                        className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-cream disabled:opacity-40"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="w-6 text-center font-semibold">{item.quantity}</span>
                      <button
                        onClick={() => updateCartQuantity(item.id, item.quantity + 1)}
                        className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-cream"
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                    <span className="font-bold text-espresso">{money(item.totalPrice)}</span>
                  </div>
                </div>
              </div>
            );
          })}
          <Link to="/menu" className="inline-block text-caramel font-semibold hover:underline">+ Add more items</Link>
        </div>

        <div className="lg:col-span-1">
          <div className="bg-white rounded-2xl shadow-md p-6 lg:sticky lg:top-24 space-y-4">
            <h2 className="text-xl font-bold">Order summary</h2>
            <PromoCodeBox />
            <OrderSummaryLines totals={totals} applied={promo.applied} />
            {!customer && (
              <p className="text-xs text-gray-500">
                <Link to="/account" className="text-caramel font-semibold">Sign in</Link> to earn points and unlock member discounts.
              </p>
            )}
            <Link to="/checkout" className="w-full bg-caramel hover:brightness-110 text-white py-3 rounded-full font-bold block text-center">
              Proceed to checkout
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
