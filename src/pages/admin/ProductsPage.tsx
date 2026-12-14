import { useState } from 'react';
import { Plus, Pencil, Archive, ArchiveRestore } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '../../store';
import type { Product } from '../../types';
import { getPrice, money } from '../../lib/pricing';
import { groupsFor, itemCost, defaultCustomizations } from '../../lib/menu';
import { Badge, Button, Field, Input, Modal, PageHeader, Select, Table, Tabs, Textarea, Toggle } from '../../components/ui';
import RecipeEditor from '../../components/RecipeEditor';

const blank = (category: string): Product => ({
  id: `p-${Date.now()}`,
  name: '',
  description: '',
  price: 0,
  category,
  image: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=800',
  station: 'barista',
  available: true,
  soldOut: false,
  isPromo: false,
  ingredients: [],
});

function ProductEditor({ product, onClose }: { product: Product; onClose: () => void }) {
  const { categories, upsert, optionGroups, ingredients, logActivity } = useStore();
  const [p, setP] = useState(product);
  const sizes = groupsFor(p, optionGroups).find((g) => g.id === 'size')?.choices ?? [];
  const [sizeTab, setSizeTab] = useState('base');
  const cost = itemCost(p, defaultCustomizations(p, optionGroups), optionGroups, ingredients);
  const margin = getPrice(p) ? (1 - cost / (getPrice(p) / 1.12)) * 100 : 0;

  const save = () => {
    if (!p.name.trim()) return toast.error('Name is required');
    if (p.price <= 0) return toast.error('Price must be above zero');
    if (p.isPromo && (!p.promoPrice || p.promoPrice >= p.price)) return toast.error('Promo price must be lower than the regular price');
    upsert('products', { ...p, name: p.name.trim() });
    logActivity(`${product.name ? 'Edited' : 'Created'} product ${p.name}`);
    toast.success('Product saved');
    onClose();
  };

  return (
    <Modal open onClose={onClose} title={product.name ? `Edit ${product.name}` : 'New product'} wide>
      <div className="grid md:grid-cols-2 gap-4">
        <Field label="Name"><Input value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} /></Field>
        <Field label="Category">
          <Select value={p.category} onChange={(e) => setP({ ...p, category: e.target.value })}>
            {categories.map((c) => <option key={c}>{c}</option>)}
          </Select>
        </Field>
        <Field label="Description" className="md:col-span-2"><Textarea rows={2} value={p.description} onChange={(e) => setP({ ...p, description: e.target.value })} /></Field>
        <Field label="Price (₱, VAT-inclusive)"><Input type="number" min={0} value={p.price} onChange={(e) => setP({ ...p, price: Number(e.target.value) })} /></Field>
        <Field label="Promo price (optional)"><Input type="number" min={0} value={p.promoPrice ?? ''} onChange={(e) => setP({ ...p, promoPrice: e.target.value ? Number(e.target.value) : undefined })} /></Field>
        <Field label="Image URL" className="md:col-span-2" hint="Paste an image link (e.g. from Cloudinary or Unsplash)">
          <div className="flex gap-3 items-center">
            <img src={p.image} alt="" className="w-12 h-12 rounded-lg object-cover bg-gray-100" />
            <Input value={p.image} onChange={(e) => setP({ ...p, image: e.target.value })} />
          </div>
        </Field>
        <Field label="Prepared at">
          <Select value={p.station} onChange={(e) => setP({ ...p, station: e.target.value as Product['station'] })}>
            <option value="barista">Barista (drinks — gets size/milk/sugar options)</option>
            <option value="kitchen">Kitchen (food)</option>
          </Select>
        </Field>
        <div className="flex flex-wrap items-end gap-5 pb-2">
          <label className="flex items-center gap-2 text-sm"><Toggle label="On menu" on={p.available} onChange={(v) => setP({ ...p, available: v })} /> On menu</label>
          <label className="flex items-center gap-2 text-sm"><Toggle label="Promo active" on={p.isPromo} onChange={(v) => setP({ ...p, isPromo: v })} /> Promo</label>
          <label className="flex items-center gap-2 text-sm"><Toggle label="Bestseller" on={!!p.bestseller} onChange={(v) => setP({ ...p, bestseller: v })} /> Bestseller</label>
        </div>
      </div>

      <div className="mt-6">
        <h3 className="font-semibold mb-1">Recipe (bill of materials)</h3>
        <p className="text-sm text-gray-500 mb-3">
          Ingredients deducted per unit sold. Add-ons, milk swaps, sugar and ice are added automatically from Variants. Est. cost {money(cost)} · margin {margin.toFixed(0)}%
        </p>
        {sizes.length > 1 && (
          <Tabs
            tabs={[{ id: 'base', label: sizes[0].name }, ...sizes.slice(1).map((s) => ({ id: s.id, label: s.name }))]}
            value={sizeTab}
            onChange={setSizeTab}
          />
        )}
        {sizeTab === 'base' ? (
          <RecipeEditor value={p.ingredients} onChange={(ingredients) => setP({ ...p, ingredients })} />
        ) : p.recipeBySize?.[sizeTab] ? (
          <>
            <RecipeEditor value={p.recipeBySize[sizeTab]} onChange={(lines) => setP({ ...p, recipeBySize: { ...p.recipeBySize, [sizeTab]: lines } })} />
            <button
              className="mt-2 text-sm text-gray-500 hover:text-red-600"
              onClick={() => {
                const next = { ...p.recipeBySize };
                delete next[sizeTab];
                setP({ ...p, recipeBySize: next });
              }}
            >
              Use automatic scaling instead
            </button>
          </>
        ) : (
          <div className="bg-gray-50 rounded-xl p-4 text-sm">
            <p className="mb-2">This size scales the base recipe automatically (×{sizes.find((s) => s.id === sizeTab)?.scale ?? 1}, bigger cup).</p>
            <Button size="sm" variant="outline" onClick={() => setP({ ...p, recipeBySize: { ...p.recipeBySize, [sizeTab]: p.ingredients.map((l) => ({ ...l })) } })}>
              Set a custom recipe for this size
            </Button>
          </div>
        )}
      </div>

      <div className="flex justify-end gap-2 mt-6">
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button onClick={save}>Save product</Button>
      </div>
    </Modal>
  );
}

export default function ProductsPage() {
  const { products, updateProduct, categories } = useStore();
  const [editing, setEditing] = useState<Product | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [category, setCategory] = useState('All');
  const list = products
    .filter((p) => !!p.archived === showArchived)
    .filter((p) => category === 'All' || p.category === category);

  return (
    <div className="p-4 md:p-8">
      <PageHeader
        title="Products"
        subtitle="Changes apply instantly to the website, POS and kitchen."
        actions={<Button onClick={() => setEditing(blank(categories[0]))}><Plus className="w-4 h-4" /> New product</Button>}
      />
      <div className="flex flex-wrap gap-2 mb-4">
        <Select value={category} onChange={(e) => setCategory(e.target.value)} className="!w-56">
          <option>All</option>
          {categories.map((c) => <option key={c}>{c}</option>)}
        </Select>
        <Button variant="outline" onClick={() => setShowArchived((s) => !s)}>{showArchived ? 'Show active' : 'Show archived'}</Button>
      </div>

      <Table head={['Product', 'Category', 'Price', 'On menu', 'In stock', 'Promo', '']}>
        {list.map((p) => (
          <tr key={p.id}>
            <td>
              <div className="flex items-center gap-3">
                <img src={p.image} alt="" className={`w-10 h-10 rounded-lg object-cover ${p.available ? '' : 'grayscale opacity-60'}`} />
                <div>
                  <span className="font-semibold">{p.name}</span>
                  {p.bestseller && <Badge className="ml-2 bg-caramel/15 text-caramel">Bestseller</Badge>}
                </div>
              </div>
            </td>
            <td className="text-gray-600">{p.category}</td>
            <td className="whitespace-nowrap">
              <span className="font-semibold">{money(getPrice(p))}</span>
              {getPrice(p) !== p.price && <span className="block text-gray-400 line-through">{money(p.price)}</span>}
            </td>
            <td><Toggle label={`${p.name} on menu`} on={p.available} onChange={(v) => updateProduct(p.id, { available: v })} /></td>
            <td><Toggle label={`${p.name} in stock`} on={!p.soldOut} onChange={(v) => updateProduct(p.id, { soldOut: !v })} /></td>
            <td>{p.promoPrice ? <Toggle label={`${p.name} promo`} on={p.isPromo} onChange={(v) => updateProduct(p.id, { isPromo: v })} /> : <span className="text-gray-300">—</span>}</td>
            <td className="whitespace-nowrap text-right">
              <Button size="sm" variant="ghost" onClick={() => setEditing(p)} aria-label={`Edit ${p.name}`}><Pencil className="w-4 h-4" /></Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => { updateProduct(p.id, { archived: !p.archived }); toast.success(p.archived ? 'Restored' : 'Archived — hidden from menu and POS'); }}
                aria-label={p.archived ? 'Restore' : 'Archive'}
              >
                {p.archived ? <ArchiveRestore className="w-4 h-4" /> : <Archive className="w-4 h-4" />}
              </Button>
            </td>
          </tr>
        ))}
      </Table>
      {editing && <ProductEditor product={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
