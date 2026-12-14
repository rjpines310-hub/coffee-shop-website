import { Link } from 'react-router-dom';
import { ArrowRight, Coffee, UtensilsCrossed, Croissant, Tag } from 'lucide-react';
import { useStore } from '../../store';
import FlavorShowcase from '../../components/FlavorShowcase';
import { Reveal, TiltCard } from '../../components/Reveal';
import Stars from '../../components/Stars';
import { getPrice, isOrderable, money } from '../../lib/pricing';
import { isSale } from '../../lib/orders';
import { isLive, promoSchedule } from '../../lib/promotions';

const MARQUEE = ['Espresso', 'Caramel Macchiato', 'Spanish Latte', 'Matcha Latte', 'Iced Chocolate', 'Fresh Pastries', 'All-Day Meals'];

const FEATURES = [
  { icon: Coffee, title: 'Specialty Coffee', text: 'Expertly crafted from premium, freshly roasted beans' },
  { icon: UtensilsCrossed, title: 'Delicious Meals', text: 'Freshly prepared breakfast, lunch and everything between' },
  { icon: Croissant, title: 'Fresh Pastries', text: 'Baked every morning with real butter and love' },
];

export default function HomePage() {
  const { products, orders, promotions, reviews } = useStore();
  const featuredProducts = products.filter((p) => isOrderable(p) && (p.isPromo || p.category === 'Hot Coffee')).slice(0, 4);

  // Bestsellers by units sold, topped up with flagged favourites when there's little history
  const sold = new Map<string, number>();
  orders.filter(isSale).forEach((o) => o.items.forEach((i) => sold.set(i.productId, (sold.get(i.productId) ?? 0) + i.quantity)));
  const bestsellers = products
    .filter(isOrderable)
    .sort((a, b) => (sold.get(b.id) ?? 0) - (sold.get(a.id) ?? 0) || Number(!!b.bestseller) - Number(!!a.bestseller))
    .slice(0, 6);
  const livePromos = promotions.filter((p) => isLive(p)).slice(0, 3);
  const topReviews = reviews.filter((r) => !r.hidden && r.rating >= 4 && r.comment).slice(0, 3);

  return (
    <div>
      <FlavorShowcase />

      {/* Marquee */}
      <div className="relative bg-caramel text-espresso py-4 overflow-hidden -rotate-2 scale-105 shadow-2xl z-10 -mt-6">
        <div className="marquee flex w-max gap-10 font-display font-black text-2xl md:text-4xl uppercase whitespace-nowrap">
          {[...MARQUEE, ...MARQUEE].map((item, k) => (
            <span key={k} className="flex items-center gap-10">
              {item}
              <span className="text-white">✦</span>
            </span>
          ))}
        </div>
      </div>

      {/* Features */}
      <section className="py-24 bg-white">
        <div className="container mx-auto px-4">
          <Reveal className="text-center mb-14">
            <p className="uppercase tracking-[.3em] text-caramel text-sm font-semibold mb-3">Why brew&amp;bite</p>
            <h2 className="font-display text-4xl md:text-5xl font-black text-espresso">Freshly Brewed Happiness</h2>
          </Reveal>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {FEATURES.map(({ icon: Icon, title, text }, k) => (
              <Reveal key={title} delay={k * 120}>
                <div className="group text-center p-8 rounded-3xl bg-cream/60 hover:bg-espresso transition-colors duration-500 h-full">
                  <div className="bg-white w-20 h-20 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg transition-transform duration-500 group-hover:rotate-12 group-hover:scale-110">
                    <Icon className="w-10 h-10 text-espresso" />
                  </div>
                  <h3 className="text-xl font-bold mb-2 text-espresso group-hover:text-white transition-colors">{title}</h3>
                  <p className="text-gray-600 group-hover:text-white/70 transition-colors">{text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Promotions */}
      {livePromos.length > 0 && (
        <section className="py-20 bg-espresso text-cream">
          <div className="container mx-auto px-4">
            <Reveal className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-10">
              <div>
                <p className="uppercase tracking-[.3em] text-caramel text-sm font-semibold mb-3">Happening now</p>
                <h2 className="font-display text-4xl md:text-5xl font-black">Promotions</h2>
              </div>
              <Link to="/promotions" className="inline-flex items-center gap-2 text-caramel font-semibold">
                See all deals <ArrowRight className="w-4 h-4" />
              </Link>
            </Reveal>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {livePromos.map((p, k) => (
                <Reveal key={p.id} delay={k * 100}>
                  <Link to="/promotions" className="block h-full rounded-3xl bg-white/5 ring-1 ring-white/10 p-6 hover:bg-white/10 transition-colors">
                    <Tag className="w-7 h-7 text-caramel mb-3" />
                    <h3 className="text-xl font-bold mb-1">{p.name}</h3>
                    <p className="text-cream/70 mb-3">{p.description}</p>
                    <p className="text-sm text-caramel font-semibold">{p.code ? `Code ${p.code}` : promoSchedule(p)}</p>
                  </Link>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Bestsellers */}
      <section className="py-24 bg-white">
        <div className="container mx-auto px-4">
          <Reveal className="text-center mb-14">
            <p className="uppercase tracking-[.3em] text-caramel text-sm font-semibold mb-3">Most ordered</p>
            <h2 className="font-display text-4xl md:text-5xl font-black text-espresso">Bestsellers</h2>
          </Reveal>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 md:gap-6">
            {bestsellers.map((p, k) => (
              <Reveal key={p.id} delay={k * 80}>
                <Link to={`/product/${p.id}`} className="group flex items-center gap-4 p-3 rounded-2xl bg-cream/60 hover:bg-cream transition-colors">
                  <span className="font-display text-3xl font-black text-caramel w-8 text-center">{k + 1}</span>
                  <img src={p.image} alt="" loading="lazy" className="w-16 h-16 md:w-20 md:h-20 rounded-xl object-cover transition-transform group-hover:scale-105" />
                  <div className="min-w-0">
                    <h3 className="font-bold text-espresso truncate">{p.name}</h3>
                    <p className="text-sm text-gray-600">{money(getPrice(p))}</p>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Products */}
      <section className="py-24">
        <div className="container mx-auto px-4">
          <Reveal className="text-center mb-14">
            <p className="uppercase tracking-[.3em] text-caramel text-sm font-semibold mb-3">Crowd favorites</p>
            <h2 className="font-display text-4xl md:text-5xl font-black text-espresso mb-4">Featured Products</h2>
            <p className="text-gray-600 text-lg">Our most popular selections</p>
          </Reveal>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {featuredProducts.map((product, k) => (
              <Reveal key={product.id} delay={k * 100}>
                <TiltCard className="h-full rounded-3xl">
                  <Link
                    to={`/product/${product.id}`}
                    className="block h-full bg-white rounded-3xl shadow-lg overflow-hidden hover:shadow-2xl transition-shadow group"
                  >
                    <div className="relative h-56 overflow-hidden">
                      <img
                        src={product.image}
                        alt={product.name}
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                      />
                      {product.isPromo && (
                        <span className="absolute top-3 left-3 bg-caramel text-white text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full">
                          Promo
                        </span>
                      )}
                    </div>
                    <div className="p-5">
                      <h3 className="font-bold text-lg mb-1 text-espresso">{product.name}</h3>
                      <p className="text-gray-600 text-sm mb-3 line-clamp-2">{product.description}</p>
                      <div className="flex items-center justify-between">
                        <div className="flex items-baseline gap-2">
                          <span className="text-espresso font-black text-xl">{money(getPrice(product))}</span>
                          {getPrice(product) !== product.price && (
                            <span className="text-gray-400 line-through text-sm">{money(product.price)}</span>
                          )}
                        </div>
                        <span className="w-9 h-9 rounded-full bg-espresso text-white flex items-center justify-center transition-transform group-hover:translate-x-1 group-hover:bg-caramel">
                          <ArrowRight className="w-4 h-4" />
                        </span>
                      </div>
                    </div>
                  </Link>
                </TiltCard>
              </Reveal>
            ))}
          </div>
          <Reveal className="text-center mt-12">
            <Link
              to="/menu"
              className="inline-flex items-center gap-2 bg-espresso hover:bg-coffee text-white px-8 py-4 rounded-full font-semibold transition-all hover:scale-105"
            >
              <span>View Full Menu</span>
              <ArrowRight className="w-5 h-5" />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* Reviews */}
      {topReviews.length > 0 && (
        <section className="pb-24 container mx-auto px-4">
          <Reveal className="text-center mb-10">
            <p className="uppercase tracking-[.3em] text-caramel text-sm font-semibold mb-3">From our regulars</p>
            <h2 className="font-display text-4xl font-black text-espresso">What people are saying</h2>
          </Reveal>
          <div className="grid md:grid-cols-3 gap-6">
            {topReviews.map((r, k) => (
              <Reveal key={r.id} delay={k * 100}>
                <figure className="bg-white rounded-3xl p-6 shadow-sm h-full">
                  <Stars value={r.rating} />
                  <blockquote className="text-gray-700 my-3">“{r.comment}”</blockquote>
                  <figcaption className="font-semibold text-espresso">— {r.customerName}</figcaption>
                </figure>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* CTA */}
      <section className="container mx-auto px-4">
        <Reveal>
          <div className="cta-gradient relative overflow-hidden rounded-[2.5rem] px-8 py-16 md:p-20 text-center text-white">
            <h2 className="font-display text-4xl md:text-6xl font-black mb-4">Your cup is waiting.</h2>
            <p className="text-white/80 text-lg mb-8 max-w-xl mx-auto">Order ahead, skip the line, and track it live until it’s in your hands.</p>
            <Link
              to="/menu"
              className="inline-flex items-center gap-2 bg-white text-espresso px-8 py-4 rounded-full font-bold transition-transform hover:scale-105"
            >
              Start your order <ArrowRight className="w-5 h-5" />
            </Link>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
