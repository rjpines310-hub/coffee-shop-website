import { Plus, Trash2 } from 'lucide-react';
import { useStore } from '../store';
import type { RecipeLine } from '../types';

/** Editable ingredient list (recipe / BOM lines) */
export default function RecipeEditor({ value, onChange }: { value: RecipeLine[]; onChange: (lines: RecipeLine[]) => void }) {
  const ingredients = useStore((s) => s.ingredients);
  const update = (k: number, patch: Partial<RecipeLine>) => onChange(value.map((l, i) => (i === k ? { ...l, ...patch } : l)));

  return (
    <div className="space-y-2">
      {value.map((l, k) => {
        const ing = ingredients.find((i) => i.id === l.ingredientId);
        return (
          <div key={k} className="flex items-center gap-2">
            <select value={l.ingredientId} onChange={(e) => update(k, { ingredientId: e.target.value })} className="flex-1 min-w-0 px-2 py-2 border border-gray-200 rounded-lg text-sm">
              {ingredients.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
            <input
              type="number"
              min={0}
              step="any"
              value={l.quantity}
              onChange={(e) => update(k, { quantity: Number(e.target.value) })}
              className="w-24 px-2 py-2 border border-gray-200 rounded-lg text-sm"
              aria-label="Quantity"
            />
            <span className="w-8 text-xs text-gray-500">{ing?.unit}</span>
            <button type="button" onClick={() => onChange(value.filter((_, i) => i !== k))} className="p-1.5 text-gray-400 hover:text-red-600" aria-label="Remove ingredient">
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        );
      })}
      <button
        type="button"
        onClick={() => onChange([...value, { ingredientId: ingredients[0]?.id ?? '', quantity: 1 }])}
        className="text-sm text-caramel font-semibold flex items-center gap-1"
      >
        <Plus className="w-4 h-4" /> Add ingredient
      </button>
    </div>
  );
}
