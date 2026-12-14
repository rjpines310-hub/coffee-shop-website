import { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Star } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '../../store';
import { getPrice, isOrderable, money } from '../../lib/pricing';
import { defaultCustomizations, unitPriceFor } from '../../lib/menu';
import ProductCustomizer, { Stepper } from '../../components/ProductCustomizer';
import Stars from '../../components/Stars';

// Packaging and ice aren't "ingredients" from a customer's point of view
const HIDDEN_INGREDIENT = /cup|ice$/i;

// Remount per product so options don't leak between items
export default function ProductDetailPage() {
  const { id } = useParams();
  return <ProductDetail key={id} id={id} />;
}

function ProductDetail({ id }: { id?: string }) {
  const navigate = useNavigate();
  const { products, addToCart, optionGroups, ingredients, reviews } = useStore();
  const product = products.find((p) => p.id === id);

  const [quantity, setQuantity] = useState(1);
  const [custom, setCustom] = useState(() => (product ? defaultCustomizations(product, optionGroups) : { addOns: [] }));

  if (!product || !product.available || product.archived) {
    return (
      <div className="container mx-auto px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-espresso mb-3">Product not found</h1>
        <Link to="/menu" className="text-caramel font-semibold hover:underline">Back to menu</Link>
      </div>
    );
  }

  const orderable = isOrderable(product);
  const unitPrice = unitPriceFor(product, custom, optionGroups);
  const ingredientNames = product.ingredients
    .map((r) => ingredients.find((i) => i.id === r.ingredientId)?.name)
    .filter((n): n is string => !!n && !HIDDEN_INGREDIENT.test(n));
  const productReviews = reviews.filter((r) => !r.hidden && r.productIds.includes(product.id));
  const avg = productReviews.length ? productReviews.reduce((s, r) => s + r.rating, 0) / productReviews.length : 0;

  const handleAddToCart = () => {
    if (!orderable) {
      toast.error('This item is sold out');
      return;
    }
    addToCart({
      id: crypto.randomUUID(),
      product,
      quantity,
      customizations: custom,
      unitPrice,
      totalPrice: unitPrice * quantity,
    });
    toast.success(`${quantity}× ${product.name} added to cart`, {
      action: { label: 'View cart', onClick: () => navigate('/cart') },
    });
    setQuantity(1);
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-espresso mb-6 hover:text-caramel font-medium">
        <ArrowLeft className="w-5 h-5" />
        <span>Back</span>
      </button>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
        <div className="md:sticky md:top-24 self-start">
          <img
            src={product.image}
            alt={product.name}
            className={`w-full aspect-square md:aspect-[4/5] object-cover rounded-3xl shadow-xl ${orderable ? '' : 'grayscale'}`}
          />
        </div>

        <div>
          <p className="uppercase tracking-[.25em] text-caramel text-xs font-semibold mb-2">{product.category}</p>
          <h1 className="font-display text-4xl md:text-5xl font-black text-espresso mb-3">{product.name}</h1>
          {productReviews.length > 0 && (
            <a href="#reviews" className="inline-flex items-center gap-2 text-sm text-gray-600 mb-3 hover:text-caramel">
              <Stars value={avg} /> {avg.toFixed(1)} · {productReviews.length} review{productReviews.length > 1 ? 's' : ''}
            </a>
          )}
          <p className="text-gray-600 text-lg mb-4">{product.description}</p>
          {ingredientNames.length > 0 && (
            <p className="text-sm text-gray-500 mb-4">
              <span className="font-semibold text-espresso">Ingredients:</span> {ingredientNames.join(', ')}
            </p>
          )}
          <div className="flex items-baseline gap-3 mb-8">
            <span className="text-3xl font-bold text-espresso">{money(getPrice(product))}</span>
            {getPrice(product) !== product.price && <span className="text-gray-400 line-through text-lg">{money(product.price)}</span>}
            {!orderable && <span className="bg-espresso text-cream text-xs font-bold uppercase px-3 py-1 rounded-full">Sold out</span>}
          </div>

          <div className="mb-8">
            <ProductCustomizer product={product} value={custom} onChange={setCustom} />
          </div>

          <div className="flex items-center justify-between gap-4 mb-5">
            <Stepper value={quantity} onChange={setQuantity} min={1} max={20} label="quantity" />
            <div className="text-right">
              <p className="text-xs text-gray-500">{quantity > 1 ? `${money(unitPrice)} each` : 'Total'}</p>
              <p className="text-2xl font-bold text-espresso" aria-live="polite">{money(unitPrice * quantity)}</p>
            </div>
          </div>

          <button
            onClick={handleAddToCart}
            disabled={!orderable}
            className="w-full bg-caramel hover:brightness-110 text-white py-4 rounded-full text-lg font-bold transition disabled:bg-gray-400 disabled:cursor-not-allowed"
          >
            {orderable ? `Add to cart · ${money(unitPrice * quantity)}` : 'Sold out'}
          </button>
        </div>
      </div>

      <section id="reviews" className="mt-16 max-w-3xl">
        <h2 className="font-display text-3xl font-black text-espresso mb-4 flex items-center gap-2">
          <Star className="w-6 h-6 text-caramel" /> Reviews
        </h2>
        {productReviews.length === 0 ? (
          <p className="text-gray-500">No reviews yet. Order this and be the first to rate it!</p>
        ) : (
          <div className="space-y-3">
            {productReviews.slice(0, 10).map((r) => (
              <div key={r.id} className="bg-white rounded-2xl p-4 shadow-sm">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-semibold">{r.customerName}</span>
                  <Stars value={r.rating} />
                </div>
                {r.comment && <p className="text-gray-700">{r.comment}</p>}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
