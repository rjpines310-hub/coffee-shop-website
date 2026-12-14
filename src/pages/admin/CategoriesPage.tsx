import { useState } from 'react';
import { Pencil, Trash2, Plus, Check, X } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '../../store';
import { Button, Input, PageHeader, Table } from '../../components/ui';

export default function CategoriesPage() {
  const { categories, products, addCategory, renameCategory, removeCategory } = useStore();
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<{ from: string; to: string } | null>(null);
  const count = (c: string) => products.filter((p) => p.category === c && !p.archived).length;

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    if (categories.includes(n)) return toast.error('That category already exists');
    addCategory(n);
    setName('');
    toast.success(`Added ${n}`);
  };

  return (
    <div className="p-4 md:p-8 max-w-3xl">
      <PageHeader title="Categories" subtitle="Group the menu into coffee, tea, pastries, meals and more." />
      <form onSubmit={add} className="flex gap-2 mb-6">
        <Input placeholder="New category name" value={name} onChange={(e) => setName(e.target.value)} />
        <Button type="submit"><Plus className="w-4 h-4" /> Add</Button>
      </form>
      <Table head={['Category', 'Products', '']}>
        {categories.map((c) => (
          <tr key={c}>
            <td>
              {editing?.from === c ? (
                <Input value={editing.to} onChange={(e) => setEditing({ ...editing, to: e.target.value })} autoFocus />
              ) : (
                <span className="font-semibold">{c}</span>
              )}
            </td>
            <td>{count(c)}</td>
            <td className="text-right whitespace-nowrap">
              {editing?.from === c ? (
                <>
                  <Button size="sm" variant="ghost" aria-label="Save" onClick={() => {
                    const to = editing.to.trim();
                    if (to && to !== c) {
                      if (categories.includes(to)) return toast.error('That name is taken');
                      renameCategory(c, to);
                      toast.success('Renamed — products moved too');
                    }
                    setEditing(null);
                  }}><Check className="w-4 h-4" /></Button>
                  <Button size="sm" variant="ghost" aria-label="Cancel" onClick={() => setEditing(null)}><X className="w-4 h-4" /></Button>
                </>
              ) : (
                <>
                  <Button size="sm" variant="ghost" aria-label={`Rename ${c}`} onClick={() => setEditing({ from: c, to: c })}><Pencil className="w-4 h-4" /></Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Delete ${c}`}
                    onClick={() => {
                      if (products.some((p) => p.category === c)) return toast.error('Move or archive its products first');
                      removeCategory(c);
                    }}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </>
              )}
            </td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
