import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useStore } from '../../store';
import { getPrice, isOrderable, money } from '../../lib/pricing';

export default function MenuPage() {
  const { products } = useStore();
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [query, setQuery] = useState('');

  const visible = products.filter((p) => p.available && !p.archived);
  const categories = ['All', ...Array.from(new Set(visible.map((p) => p.category)))];
  const q = query.trim().toLowerCase();
  const filteredProducts = visible
    .filter((p) => selectedCategory === 'All' || p.category === selectedCategory)
    .filter((p) => !q || p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q));

  return (
    <div className="container mx-auto px-4 py-10">
      <div className="mb-8 flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl md:text-5xl font-black text-espresso mb-2">Our Menu</h1>
          <p className="text-gray-600">Specialty coffee, all-day meals and treats — made to order.</p>
        </div>
        <div className="relative md:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search the menu…"
            className="w-full pl-10 pr-4 py-3 rounded-full bg-white border border-gray-200 focus:outline-none focus:ring-2 focus:ring-caramel"
          />
        </div>
      </div>

      {/* Category Filter */}
      <div className="flex gap-2 mb-8 overflow-x-auto pb-2 -mx-4 px-4 md:flex-wrap md:overflow-visible">
        {categories.map((category) => (
          <button
            key={category}
            onClick={() => setSelectedCategory(category)}
            className={`px-5 py-2 rounded-full font-medium whitespace-nowrap transition-colors ${
              selectedCategory === category ? 'bg-espresso text-cream' : 'bg-white text-espresso hover:bg-caramel/10'
            }`}
          >
            {category}
          </button>
        ))}
      </div>

      {filteredProducts.length === 0 ? (
        <div className="text-center py-20 text-gray-500">
          <p className="text-lg mb-2">No items match “{query}”.</p>
          <button onClick={() => { setQuery(''); setSelectedCategory('All'); }} className="text-caramel font-semibold hover:underline">
            Clear filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredProducts.map((product) => {
            const orderable = isOrderable(product);
            return (
              <Link
                key={product.id}
                to={`/product/${product.id}`}
                className={`group bg-white rounded-2xl shadow-md overflow-hidden hover:shadow-xl transition-all hover:-translate-y-1 ${orderable ? '' : 'opacity-70'}`}
              >
                <div className="relative h-48 overflow-hidden">
                  <img
                    src={product.image}
                    alt={product.name}
                    loading="lazy"
                    className={`w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 ${orderable ? '' : 'grayscale'}`}
                  />
                  {product.isPromo && product.promoPrice && orderable && (
                    <span className="absolute top-3 left-3 bg-caramel text-white text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full">
                      Promo
                    </span>
                  )}
                  {!orderable && (
                    <span className="absolute top-3 left-3 bg-espresso text-cream text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full">
                      Sold out
                    </span>
                  )}
                </div>
                <div className="p-4">
                  <h3 className="font-semibold text-lg text-espresso mb-1">{product.name}</h3>
                  <p className="text-gray-600 text-sm mb-3 line-clamp-2">{product.description}</p>
                  <div className="flex items-center justify-between">
                    <div className="flex items-baseline gap-2">
                      <span className="text-espresso font-bold text-lg">{money(getPrice(product))}</span>
                      {getPrice(product) !== product.price && (
                        <span className="text-gray-400 line-through text-sm">{money(product.price)}</span>
                      )}
                    </div>
                    <span className="text-xs text-gray-500">{product.category}</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
