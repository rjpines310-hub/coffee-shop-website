import type { Customizations, Product } from '../types';

export const VAT_RATE = 0.12;
export const DISCOUNT_RATE = 0.2; // Senior citizen / PWD

export const round2 = (n: number) => Math.round(n * 100) / 100;

const peso = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });
export const money = (n: number) => peso.format(n);

/** Effective selling price, honouring active promos. */
export const getPrice = (p: Product) => (p.isPromo && p.promoPrice ? p.promoPrice : p.price);

export const isOrderable = (p: Product) => p.available && !p.soldOut && !p.archived;

export type DiscountType = 'senior' | 'pwd';

export interface TotalsInput {
  subtotal: number;
  /** Promotions, vouchers and member discounts (VAT-inclusive) */
  promoDiscount?: number;
  /** Peso value of loyalty points redeemed */
  pointsValue?: number;
  discountType?: DiscountType;
  deliveryFee?: number;
  vatRate?: number;
  seniorPwdRate?: number;
}

/**
 * Menu prices are VAT-inclusive (standard in PH).
 * Promotions and points come off first; Senior/PWD is then VAT-exempt with 20% off the VAT-exclusive amount.
 */
export function computeTotals({
  subtotal,
  promoDiscount = 0,
  pointsValue = 0,
  discountType,
  deliveryFee = 0,
  vatRate = VAT_RATE,
  seniorPwdRate = DISCOUNT_RATE,
}: TotalsInput) {
  const promo = Math.min(promoDiscount, subtotal);
  const points = Math.min(pointsValue, subtotal - promo);
  const base = subtotal - promo - points;
  let vat: number;
  let scDiscount = 0;
  let goods: number;
  if (discountType) {
    const vatExempt = base / (1 + vatRate);
    scDiscount = vatExempt * seniorPwdRate + (base - vatExempt);
    goods = vatExempt - vatExempt * seniorPwdRate;
    vat = 0;
  } else {
    goods = base;
    vat = base - base / (1 + vatRate);
  }
  return {
    subtotal: round2(subtotal),
    promoDiscount: round2(promo),
    pointsDiscount: round2(points),
    scDiscount: round2(scDiscount),
    discount: round2(promo + points + scDiscount),
    vat: round2(vat + deliveryFee - deliveryFee / (1 + vatRate)),
    deliveryFee: round2(deliveryFee),
    total: round2(goods + deliveryFee),
  };
}

/** Human-readable one-liner for an item's customizations. */
export function describeCustomizations(c: Customizations) {
  return [
    c.size,
    c.temperature,
    c.sugarLevel && `${c.sugarLevel} sugar`,
    c.milk,
    c.extraShots ? `+${c.extraShots} shot${c.extraShots > 1 ? 's' : ''}` : '',
    ...c.addOns,
  ]
    .filter(Boolean)
    .join(' · ');
}
