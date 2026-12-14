import { Check, Minus, Plus } from 'lucide-react';
import { useStore } from '../store';
import type { Customizations, Product } from '../types';
import { groupsFor, isChosen, setChoice } from '../lib/menu';
import { money } from '../lib/pricing';

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`px-4 py-2 rounded-full border font-medium transition-colors ${
        active ? 'bg-espresso border-espresso text-cream' : 'bg-white border-gray-200 hover:border-caramel'
      }`}
    >
      {children}
    </button>
  );
}

export function Stepper({ value, onChange, min = 0, max = 99, label }: { value: number; onChange: (v: number) => void; min?: number; max?: number; label: string }) {
  return (
    <div className="inline-flex items-center gap-3 bg-white border border-gray-200 rounded-full p-1">
      <button type="button" aria-label={`Decrease ${label}`} onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-cream disabled:opacity-40">
        <Minus className="w-4 h-4" />
      </button>
      <span className="w-6 text-center font-semibold">{value}</span>
      <button type="button" aria-label={`Increase ${label}`} onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-cream disabled:opacity-40">
        <Plus className="w-4 h-4" />
      </button>
    </div>
  );
}

/** Size, temperature, milk, sugar and add-on pickers for a product. Prices update via the caller. */
export default function ProductCustomizer({ product, value, onChange }: { product: Product; value: Customizations; onChange: (c: Customizations) => void }) {
  const optionGroups = useStore((s) => s.optionGroups);
  const groups = groupsFor(product, optionGroups);
  if (groups.length === 0) return null;

  return (
    <div className="space-y-6">
      {groups.map((g) => (
        <section key={g.id}>
          <h3 className="font-semibold mb-3">
            {g.name}
            {g.multi && <span className="font-normal text-gray-500 text-sm"> · choose any</span>}
          </h3>
          {g.multi ? (
            <div className="space-y-2">
              {g.choices.map((c) => {
                const on = isChosen(value, g, c.name);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onChange(setChoice(value, g, c.name))}
                    aria-pressed={on}
                    className={`w-full flex items-center gap-3 p-3 rounded-xl border text-left transition-colors ${on ? 'border-caramel bg-caramel/10' : 'border-gray-200 bg-white hover:border-caramel'}`}
                  >
                    <span className={`w-5 h-5 rounded-md border flex items-center justify-center ${on ? 'bg-caramel border-caramel text-white' : 'border-gray-300'}`}>
                      {on && <Check className="w-3.5 h-3.5" />}
                    </span>
                    <span className="flex-1 font-medium">{c.name}</span>
                    <span className="text-gray-600">+{money(c.price)}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {g.choices.map((c) => (
                <Chip key={c.id} active={isChosen(value, g, c.name)} onClick={() => onChange(setChoice(value, g, c.name))}>
                  {c.name}
                  {c.price > 0 && <span className="opacity-60"> +{money(c.price)}</span>}
                </Chip>
              ))}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
