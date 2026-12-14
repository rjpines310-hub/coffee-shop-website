import { useStore, useCurrentCustomer } from '../store';
import { evaluatePromotions } from '../lib/promotions';
import { computeTotals } from '../lib/pricing';

/** Cart totals with automatic promos, member discount, code, points and delivery — shared by cart and checkout. */
export function useCartPricing(opts: { pointsToRedeem?: number; delivery?: boolean } = {}) {
  const { cart, promotions, products, cartPromoCode, settings } = useStore();
  const customer = useCurrentCustomer();
  const subtotal = cart.reduce((s, i) => s + i.totalPrice, 0);
  const promo = evaluatePromotions(
    cart.map((i) => ({ productId: i.product.id, quantity: i.quantity, unitPrice: i.unitPrice })),
    promotions,
    products,
    {
      code: cartPromoCode || undefined,
      tier: customer?.membershipLevel,
      tierRate: customer ? settings.tierDiscounts[customer.membershipLevel] : 0,
    }
  );
  const deliveryFee = opts.delivery && subtotal - promo.total < settings.freeDeliveryMin ? settings.deliveryFee : 0;
  const maxPoints = customer ? Math.min(customer.loyaltyPoints, Math.floor((subtotal - promo.total) / settings.pointValue)) : 0;
  const points = Math.max(0, Math.min(opts.pointsToRedeem ?? 0, maxPoints));
  const totals = computeTotals({
    subtotal,
    promoDiscount: promo.total,
    pointsValue: points * settings.pointValue,
    deliveryFee,
    vatRate: settings.vatRate,
  });
  return { subtotal, promo, totals, points, maxPoints, customer, deliveryFee };
}
