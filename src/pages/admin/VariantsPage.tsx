import { useState } from 'react';
import { Plus, Trash2, Save } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '../../store';
import type { OptionChoice, OptionGroup } from '../../types';
import { Button, Card, PageHeader, Toggle } from '../../components/ui';
import RecipeEditor from '../../components/RecipeEditor';

const HELP: Record<OptionGroup['id'], string> = {
  size: 'Larger sizes scale the base recipe (or use a per-size recipe set on the product) and can swap the cup.',
  temperature: 'Iced adds ice to the recipe.',
  milk: 'Milk choices swap the recipe’s fresh milk for another milk, so the right stock is deducted.',
  sugar: 'Sugar levels add sugar syrup.',
  addons: 'Add-ons add their own ingredients — an extra espresso deducts more coffee beans.',
};

function GroupEditor({ group }: { group: OptionGroup }) {
  const { setOptionGroup, ingredients } = useStore();
  const [g, setG] = useState(group);
  const dirty = JSON.stringify(g) !== JSON.stringify(group);
  const update = (k: number, patch: Partial<OptionChoice>) => setG({ ...g, choices: g.choices.map((c, i) => (i === k ? { ...c, ...patch } : c)) });

  return (
    <Card
      title={g.name}
      actions={
        <Button size="sm" disabled={!dirty} onClick={() => { setOptionGroup(g); toast.success(`${g.name} saved`); }}>
          <Save className="w-4 h-4" /> Save
        </Button>
      }
    >
      <p className="text-sm text-gray-500 -mt-2 mb-4">{HELP[g.id]}</p>
      <div className="space-y-4">
        {g.choices.map((c, k) => (
          <div key={c.id} className={`border rounded-xl p-3 ${c.archived ? 'opacity-50' : ''}`}>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <input value={c.name} onChange={(e) => update(k, { name: e.target.value })} className="flex-1 min-w-32 px-2 py-1.5 border border-gray-200 rounded-lg font-semibold" aria-label="Option name" />
              <label className="flex items-center gap-1 text-sm">
                +₱<input type="number" min={0} value={c.price} onChange={(e) => update(k, { price: Number(e.target.value) })} className="w-20 px-2 py-1.5 border border-gray-200 rounded-lg" aria-label="Price" />
              </label>
              {g.id === 'size' && (
                <label className="flex items-center gap-1 text-sm">
                  ×<input type="number" min={0.1} step={0.1} value={c.scale ?? 1} onChange={(e) => update(k, { scale: Number(e.target.value) })} className="w-16 px-2 py-1.5 border border-gray-200 rounded-lg" aria-label="Recipe scale" />
                </label>
              )}
              {g.id === 'addons' && (
                <label className="flex items-center gap-1 text-xs text-gray-600"><Toggle label="Coffee only" on={!!c.coffeeOnly} onChange={(v) => update(k, { coffeeOnly: v })} /> Coffee only</label>
              )}
              <label className="flex items-center gap-1 text-xs text-gray-600"><Toggle label="Active" on={!c.archived} onChange={(v) => update(k, { archived: !v })} /> Active</label>
              <button onClick={() => setG({ ...g, choices: g.choices.filter((_, i) => i !== k) })} className="p-1 text-gray-400 hover:text-red-600" aria-label="Delete option"><Trash2 className="w-4 h-4" /></button>
            </div>
            {(g.id === 'milk' || g.id === 'size') && (
              <div className="flex flex-wrap items-center gap-2 text-sm mb-2">
                <span className="text-gray-500">Swap</span>
                <select value={c.swap?.from ?? ''} onChange={(e) => update(k, { swap: e.target.value ? { from: e.target.value, to: c.swap?.to ?? e.target.value } : undefined })} className="px-2 py-1.5 border border-gray-200 rounded-lg">
                  <option value="">— none —</option>
                  {ingredients.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
                </select>
                {c.swap && (
                  <>
                    <span className="text-gray-500">for</span>
                    <select value={c.swap.to} onChange={(e) => update(k, { swap: { from: c.swap!.from, to: e.target.value } })} className="px-2 py-1.5 border border-gray-200 rounded-lg">
                      {ingredients.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
                    </select>
                  </>
                )}
              </div>
            )}
            {g.id !== 'size' && (
              <details open={c.deltas.length > 0}>
                <summary className="text-sm text-gray-500 cursor-pointer">Extra ingredients per drink ({c.deltas.length})</summary>
                <div className="mt-2"><RecipeEditor value={c.deltas} onChange={(deltas) => update(k, { deltas })} /></div>
              </details>
            )}
          </div>
        ))}
      </div>
      <Button
        size="sm"
        variant="outline"
        className="mt-4"
        onClick={() => setG({ ...g, choices: [...g.choices, { id: `${g.id}-${Date.now()}`, name: 'New option', price: 0, deltas: [] }] })}
      >
        <Plus className="w-4 h-4" /> Add option
      </Button>
    </Card>
  );
}

export default function VariantsPage() {
  const optionGroups = useStore((s) => s.optionGroups);
  return (
    <div className="p-4 md:p-8">
      <PageHeader title="Variants & add-ons" subtitle="Sizes, temperatures, milk, sugar and add-ons offered on drinks. Prices update the menu, cart and POS automatically." />
      <div className="grid xl:grid-cols-2 gap-6">
        {optionGroups.map((g) => <GroupEditor key={g.id} group={g} />)}
      </div>
    </div>
  );
}
