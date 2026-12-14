import type { Customizations, Ingredient, OptionChoice, OptionGroup, OptionGroupId, Order, Product, RecipeLine } from '../types';
import { ING } from '../data/defaults';
import { getPrice } from './pricing';

export const isDrink = (p: Product) => p.station === 'barista';
export const isCoffee = (p: Product) => /coffee/i.test(p.category) && !/non-coffee/i.test(p.category);
export const usesMilk = (p: Product) => p.ingredients.some((i) => i.ingredientId === ING.milk);

const CUSTOMIZATION_KEY: Record<OptionGroupId, keyof Customizations> = {
  size: 'size',
  temperature: 'temperature',
  milk: 'milk',
  sugar: 'sugarLevel',
  addons: 'addOns',
};

/** Option groups that apply to a product, with only the choices it can take. */
export function groupsFor(product: Product, groups: OptionGroup[]): OptionGroup[] {
  if (!isDrink(product)) return [];
  return groups
    .filter((g) => g.id !== 'milk' || usesMilk(product))
    .map((g) => ({ ...g, choices: g.choices.filter((c) => !c.archived && (!c.coffeeOnly || isCoffee(product))) }))
    .filter((g) => g.choices.length > 0);
}

export function defaultCustomizations(product: Product, groups: OptionGroup[]): Customizations {
  const applicable = groupsFor(product, groups);
  const c: Customizations = { addOns: [] };
  for (const g of applicable) {
    if (g.multi) continue;
    let choice = g.choices[0];
    if (g.id === 'temperature') {
      const iced = /iced/i.test(product.name) || /iced/i.test(product.category);
      choice = g.choices.find((x) => x.name === (iced ? 'Iced' : 'Hot')) ?? choice;
    }
    if (g.id === 'sugar') choice = g.choices.find((x) => x.name === '50%') ?? choice;
    (c as unknown as Record<string, string>)[CUSTOMIZATION_KEY[g.id]] = choice.name;
  }
  return c;
}

function chosen(groups: OptionGroup[], c: Customizations): OptionChoice[] {
  const out: OptionChoice[] = [];
  for (const g of groups) {
    const value = c[CUSTOMIZATION_KEY[g.id]];
    const names = Array.isArray(value) ? value : value ? [value] : [];
    for (const name of names) {
      const choice = g.choices.find((x) => x.name === name);
      if (choice) out.push(choice);
    }
  }
  return out;
}

export function unitPriceFor(product: Product, c: Customizations, groups: OptionGroup[]) {
  return getPrice(product) + chosen(groupsFor(product, groups), c).reduce((s, x) => s + x.price, 0);
}

export function setChoice(c: Customizations, group: OptionGroup, name: string): Customizations {
  if (group.multi) {
    const has = c.addOns.includes(name);
    return { ...c, addOns: has ? c.addOns.filter((a) => a !== name) : [...c.addOns, name] };
  }
  return { ...c, [CUSTOMIZATION_KEY[group.id]]: name };
}

export function isChosen(c: Customizations, group: OptionGroup, name: string) {
  const value = c[CUSTOMIZATION_KEY[group.id]];
  return Array.isArray(value) ? value.includes(name) : value === name;
}

const merge = (lines: RecipeLine[]) => {
  const m = new Map<string, number>();
  lines.forEach((l) => m.set(l.ingredientId, (m.get(l.ingredientId) ?? 0) + l.quantity));
  return [...m.entries()].map(([ingredientId, quantity]) => ({ ingredientId, quantity }));
};

const swapLine = (lines: RecipeLine[], swap?: { from: string; to: string }) =>
  swap ? lines.map((l) => (l.ingredientId === swap.from ? { ...l, ingredientId: swap.to } : l)) : lines;

/**
 * Ingredients consumed by ONE unit of a product with these customizations.
 * Size uses its own recipe when configured, otherwise scales the base recipe.
 */
export function recipeFor(product: Product, c: Customizations, groups: OptionGroup[], ingredients: Ingredient[]): RecipeLine[] {
  const applicable = groupsFor(product, groups);
  const size = applicable.find((g) => g.id === 'size')?.choices.find((x) => x.name === c.size);
  let lines: RecipeLine[];
  const override = size && product.recipeBySize?.[size.id];
  if (override && override.length) {
    lines = override;
  } else if (size && (size.scale ?? 1) !== 1) {
    const unit = (id: string) => ingredients.find((i) => i.id === id)?.unit;
    lines = swapLine(
      product.ingredients.map((l) => (unit(l.ingredientId) === 'pcs' ? l : { ...l, quantity: Math.round(l.quantity * (size.scale ?? 1)) })),
      size.swap
    );
  } else {
    lines = product.ingredients;
  }

  for (const choice of chosen(applicable, c)) {
    if (choice === size) continue;
    lines = swapLine(lines, choice.swap);
    lines = [...lines, ...choice.deltas];
  }
  // Older orders stored extra shots as a count
  if (c.extraShots) lines = [...lines, { ingredientId: ING.beans, quantity: 18 * c.extraShots }];
  return merge(lines);
}

export function itemCost(product: Product | undefined, c: Customizations, groups: OptionGroup[], ingredients: Ingredient[]) {
  if (!product) return 0;
  return recipeFor(product, c, groups, ingredients).reduce(
    (s, l) => s + l.quantity * (ingredients.find((i) => i.id === l.ingredientId)?.cost ?? 0),
    0
  );
}

/** Cost of goods for an order — snapshot if stored, otherwise computed from today's costs. */
export function orderCogs(order: Order, products: Product[], groups: OptionGroup[], ingredients: Ingredient[]) {
  if (order.cogs != null) return order.cogs;
  return order.items.reduce(
    (s, i) => s + i.quantity * itemCost(products.find((p) => p.id === i.productId), i.customizations, groups, ingredients),
    0
  );
}

/** Total ingredient needs for a set of lines, used for deduction and availability. */
export function consumption(
  lines: Array<{ productId: string; quantity: number; customizations: Customizations }>,
  products: Product[],
  groups: OptionGroup[],
  ingredients: Ingredient[]
) {
  const need = new Map<string, number>();
  for (const l of lines) {
    const product = products.find((p) => p.id === l.productId);
    if (!product) continue;
    for (const r of recipeFor(product, l.customizations, groups, ingredients)) {
      need.set(r.ingredientId, (need.get(r.ingredientId) ?? 0) + r.quantity * l.quantity);
    }
  }
  return need;
}
