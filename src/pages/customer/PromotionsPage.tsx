import { useNavigate } from 'react-router-dom';
import { Clock, Copy, Package, Percent, Snowflake, Tag } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '../../store';
import type { Promotion } from '../../types';
import { getPrice, isOrderable, money } from '../../lib/pricing';
import { isLive, promoSchedule } from '../../lib/promotions';
import { defaultCustomizations, unitPriceFor } from '../../lib/menu';
import { Reveal } from '../../components/Reveal';

const KIND_ICON = { code: Tag, 'happy-hour': Clock, bundle: Package, seasonal: Snowflake };
const KIND_LABEL = { code: 'Promo code', 'happy-hour': 'Happy hour', bundle: 'Bundle', seasonal: 'Seasonal' };

export default function PromotionsPage() {
  const { promotions, products, optionGroups, addToCart, setCartPromoCode } = useStore();
  const navigate = useNavigate();
  const visible = promotions.filter((p) => p.active && (!p.endsAt || p.endsAt >= new Date().toISOString().slice(0, 10)));

  const addBundle = (p: Promotion) => {
    const items = (p.bundleProductIds ?? []).map((id) => products.find((x) => x.id === id)).filter((x) => x && isOrderable(x));
    if (items.length !== (p.bundleProductIds ?? []).length) return toast.error('Part of this bundle is unavailable right now');
    items.forEach((product) => {
      const c = defaultCustomizations(product!, optionGroups);
      const unitPrice = unitPriceFor(product!, c, optionGroups);
      addToCart({ id: crypto.randomUUID(), product: product!, quantity: 1, customizations: c, unitPrice, totalPrice: unitPrice });
    });
    toast.success(`${p.name} added — the bundle price applies in your cart`);
    navigate('/cart');
  };

  return (
    <div>
      <section className="bg-caramel text-white py-14">
        <div className="container mx-auto px-4 text-center">
          <Percent className="w-10 h-10 mx-auto mb-2" />
          <h1 className="font-display text-5xl font-black mb-2">Promotions</h1>
          <p className="text-white/85 text-lg">Bundles, happy hours, seasonal treats and codes — all in one place.</p>
        </div>
      </section>

      <div className="container mx-auto px-4 py-12 grid md:grid-cols-2 gap-6">
        {visible.length === 0 && <p className="text-gray-500 col-span-full text-center">No promotions right now — check back soon!</p>}
        {visible.map((p, k) => {
          const Icon = KIND_ICON[p.kind];
          const live = isLive(p);
          const bundleItems = (p.bundleProductIds ?? []).map((id) => products.find((x) => x.id === id)).filter(Boolean);
          const regular = bundleItems.reduce((s, x) => s + getPrice(x!), 0);
          return (
            <Reveal key={p.id} delay={k * 80}>
              <article className="bg-white rounded-3xl shadow-md overflow-hidden h-full flex flex-col">
                {p.image && <img src={p.image} alt="" className="h-44 w-full object-cover" />}
                <div className="p-6 flex-1 flex flex-col">
                  <div className="flex items-center justify-between mb-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-caramel">
                      <Icon className="w-4 h-4" /> {KIND_LABEL[p.kind]}
                    </span>
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${live ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'}`}>
                      {live ? 'Active now' : 'Upcoming'}
                    </span>
                  </div>
                  <h2 className="text-2xl font-black text-espresso mb-1">{p.name}</h2>
                  <p className="text-gray-600 mb-3">{p.description}</p>
                  <p className="text-sm text-gray-500 mb-4">{promoSchedule(p)}{p.minSpend ? ` · min. spend ${money(p.minSpend)}` : ''}</p>
                  <div className="mt-auto">
                    {p.kind === 'bundle' && (
                      <div className="flex items-center justify-between gap-3">
                        <p>
                          <span className="text-2xl font-black text-espresso">{money(p.bundlePrice ?? 0)}</span>{' '}
                          <span className="text-gray-400 line-through">{money(regular)}</span>
                        </p>
                        <button onClick={() => addBundle(p)} disabled={!live} className="bg-caramel text-white px-5 py-2.5 rounded-full font-bold disabled:opacity-40">
                          Add bundle
                        </button>
                      </div>
                    )}
                    {p.kind === 'code' && p.code && (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => { navigator.clipboard?.writeText(p.code!); toast.success('Code copied'); }}
                          className="font-mono font-bold border-2 border-dashed border-caramel text-espresso px-4 py-2 rounded-xl flex items-center gap-2"
                        >
                          {p.code} <Copy className="w-4 h-4" />
                        </button>
                        <button onClick={() => { setCartPromoCode(p.code!); toast.success(`${p.code} will apply in your cart`); }} className="text-caramel font-semibold">
                          Apply to cart
                        </button>
                      </div>
                    )}
                    {(p.kind === 'happy-hour' || p.kind === 'seasonal') && (
                      <p className="text-sm font-semibold text-espresso">
                        {p.discountType === 'percent' ? `${p.value}% off` : `${money(p.value)} off`} {p.category ?? 'everything'} · applied automatically
                      </p>
                    )}
                  </div>
                </div>
              </article>
            </Reveal>
          );
        })}
      </div>
    </div>
  );
}
