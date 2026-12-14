import { format } from 'date-fns';
import type { MembershipLevel, Product, Promotion } from '../types';
import { getPrice, round2 } from './pricing';

export interface PromoLine {
  productId: string;
  quantity: number;
  unitPrice: number;
}

export interface AppliedPromo {
  id: string;
  label: string;
  amount: number;
}

/** Whether a promotion is running right now (dates and happy-hour window). */
export function isLive(p: Promotion, now = new Date()) {
  if (!p.active) return false;
  const day = format(now, 'yyyy-MM-dd');
  if (p.startsAt && day < p.startsAt) return false;
  if (p.endsAt && day > p.endsAt) return false;
  if (p.kind === 'happy-hour' && p.startHour != null && p.endHour != null) {
    const h = now.getHours();
    if (h < p.startHour || h >= p.endHour) return false;
  }
  return true;
}

export function promoSchedule(p: Promotion) {
  const fmtHour = (h: number) => `${h % 12 || 12}${h < 12 ? 'AM' : 'PM'}`;
  if (p.kind === 'happy-hour' && p.startHour != null && p.endHour != null) return `Daily ${fmtHour(p.startHour)}–${fmtHour(p.endHour)}`;
  if (p.startsAt || p.endsAt) return `${p.startsAt ?? '…'} to ${p.endsAt ?? '…'}`;
  return 'Ongoing';
}

/**
 * Applies automatic promotions (bundles, happy hour, seasonal, member tier) and an optional code.
 * Bundles claim units first so the same item is never discounted twice.
 */
export function evaluatePromotions(
  lines: PromoLine[],
  promotions: Promotion[],
  products: Product[],
  opts: { code?: string; tier?: MembershipLevel; tierRate?: number; now?: Date } = {}
) {
  const now = opts.now ?? new Date();
  const subtotal = lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
  const applied: AppliedPromo[] = [];
  const remaining = new Map<string, number>();
  lines.forEach((l) => remaining.set(l.productId, (remaining.get(l.productId) ?? 0) + l.quantity));
  const product = (id: string) => products.find((p) => p.id === id);

  for (const p of promotions.filter((x) => x.kind === 'bundle' && isLive(x, now))) {
    const ids = p.bundleProductIds ?? [];
    if (!ids.length || p.bundlePrice == null) continue;
    const count = Math.min(...ids.map((id) => remaining.get(id) ?? 0));
    if (count <= 0) continue;
    const regular = ids.reduce((s, id) => s + (product(id) ? getPrice(product(id)!) : 0), 0);
    const saving = (regular - p.bundlePrice) * count;
    if (saving <= 0) continue;
    ids.forEach((id) => remaining.set(id, (remaining.get(id) ?? 0) - count));
    applied.push({ id: p.id, label: count > 1 ? `${p.name} ×${count}` : p.name, amount: round2(saving) });
  }

  for (const p of promotions.filter((x) => (x.kind === 'happy-hour' || x.kind === 'seasonal') && isLive(x, now))) {
    let amount = 0;
    for (const l of lines) {
      const prod = product(l.productId);
      if (!prod || (p.category && prod.category !== p.category)) continue;
      const units = Math.min(l.quantity, remaining.get(l.productId) ?? 0);
      if (units <= 0) continue;
      remaining.set(l.productId, (remaining.get(l.productId) ?? 0) - units);
      amount += p.discountType === 'percent' ? (l.unitPrice * units * p.value) / 100 : Math.min(p.value, l.unitPrice) * units;
    }
    if (amount > 0) applied.push({ id: p.id, label: p.name, amount: round2(amount) });
  }

  let afterAuto = subtotal - applied.reduce((s, a) => s + a.amount, 0);

  if (opts.tier && opts.tierRate && afterAuto > 0) {
    const amount = round2(afterAuto * opts.tierRate);
    applied.push({ id: `tier-${opts.tier}`, label: `${opts.tier[0].toUpperCase()}${opts.tier.slice(1)} member ${Math.round(opts.tierRate * 100)}%`, amount });
    afterAuto -= amount;
  }

  let codeError: string | undefined;
  let codePromo: Promotion | undefined;
  if (opts.code) {
    const code = opts.code.trim().toUpperCase();
    codePromo = promotions.find((p) => p.kind === 'code' && p.code?.toUpperCase() === code);
    if (!codePromo) codeError = 'That code doesn’t exist.';
    else if (!isLive(codePromo, now)) codeError = 'That code isn’t active right now.';
    else if (codePromo.minSpend && subtotal < codePromo.minSpend) codeError = `Spend at least ₱${codePromo.minSpend} to use this code.`;
    else {
      const amount = codePromo.discountType === 'percent' ? (afterAuto * codePromo.value) / 100 : Math.min(codePromo.value, afterAuto);
      applied.push({ id: codePromo.id, label: `Code ${codePromo.code}`, amount: round2(amount) });
    }
  }

  return {
    applied,
    total: round2(applied.reduce((s, a) => s + a.amount, 0)),
    codeError,
    codeApplied: !!opts.code && !codeError,
  };
}
