import { Link } from 'react-router-dom';
import { Heart, Leaf, Mountain, Flame, Users } from 'lucide-react';
import { Reveal } from '../../components/Reveal';

const VALUES = [
  { icon: Leaf, title: 'Ethically sourced', text: 'We buy directly from farming families in Benguet, Sagada and Mt. Apo, paying above fair-trade prices.' },
  { icon: Flame, title: 'Roasted weekly', text: 'Small-batch roasting every Monday means every cup is brewed within three weeks of roast.' },
  { icon: Users, title: 'Made for community', text: 'Our cafés are built for lingering — long tables, good Wi-Fi and staff who know your order.' },
];

const BEANS = [
  { origin: 'Benguet Arabica', notes: 'Brown sugar, citrus, cocoa', roast: 'Medium', use: 'House espresso blend' },
  { origin: 'Sagada Typica', notes: 'Floral, red apple, honey', roast: 'Light', use: 'Pour-over & single origin' },
  { origin: 'Mt. Apo Robusta', notes: 'Dark chocolate, nutty, bold', roast: 'Medium-dark', use: 'Spanish latte & iced drinks' },
];

export default function AboutPage() {
  return (
    <div>
      <section className="relative bg-espresso text-cream overflow-hidden">
        <img src="https://images.unsplash.com/photo-1442512595331-e89e73853f31?w=1600" alt="" className="absolute inset-0 w-full h-full object-cover opacity-25" />
        <div className="relative container mx-auto px-4 py-24 max-w-3xl">
          <p className="uppercase tracking-[.3em] text-caramel text-sm font-semibold mb-3">Our story</p>
          <h1 className="font-display text-5xl md:text-6xl font-black mb-6">Brewed in Makati, rooted in the mountains.</h1>
          <p className="text-cream/80 text-lg">
            brew&amp;bite started in 2019 as a six-seat espresso bar in Poblacion. Our founders, a barista and a chef, wanted a place where great
            Filipino coffee and honest, all-day food could share the same table. Today we serve thousands of cups a week — still pulling every shot by hand.
          </p>
        </div>
      </section>

      <section className="container mx-auto px-4 py-20 grid md:grid-cols-2 gap-12 items-center">
        <Reveal>
          <h2 className="font-display text-4xl font-black text-espresso mb-4 flex items-center gap-3"><Heart className="w-8 h-8 text-caramel" /> Our mission</h2>
          <p className="text-gray-700 text-lg mb-4">
            To make every visit the best part of someone’s day — with coffee that honours the farmers who grow it, food made from scratch, and service that remembers your name.
          </p>
          <p className="text-gray-700 text-lg">We measure success in regulars, not just receipts.</p>
        </Reveal>
        <Reveal delay={120}>
          <img src="https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=1000" alt="Barista preparing coffee" className="rounded-3xl shadow-xl w-full aspect-[4/3] object-cover" />
        </Reveal>
      </section>

      <section className="bg-white py-20">
        <div className="container mx-auto px-4 grid md:grid-cols-3 gap-6">
          {VALUES.map(({ icon: Icon, title, text }, k) => (
            <Reveal key={title} delay={k * 100}>
              <div className="p-8 rounded-3xl bg-cream/60 h-full">
                <Icon className="w-10 h-10 text-caramel mb-4" />
                <h3 className="text-xl font-bold text-espresso mb-2">{title}</h3>
                <p className="text-gray-600">{text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="container mx-auto px-4 py-20">
        <h2 className="font-display text-4xl font-black text-espresso mb-2 flex items-center gap-3"><Mountain className="w-8 h-8 text-caramel" /> Our coffee</h2>
        <p className="text-gray-600 mb-8 text-lg">Three Philippine origins, each roasted for how we brew it.</p>
        <div className="grid md:grid-cols-3 gap-6">
          {BEANS.map((b) => (
            <div key={b.origin} className="bg-espresso text-cream rounded-3xl p-6">
              <h3 className="text-2xl font-black mb-1">{b.origin}</h3>
              <p className="text-caramel font-semibold mb-4">{b.roast} roast</p>
              <p className="text-cream/80"><span className="text-cream/50">Tasting notes:</span> {b.notes}</p>
              <p className="text-cream/80"><span className="text-cream/50">Best in:</span> {b.use}</p>
            </div>
          ))}
        </div>
        <div className="text-center mt-12">
          <Link to="/menu" className="inline-block bg-caramel text-white px-8 py-4 rounded-full font-bold hover:brightness-110">Taste it yourself</Link>
        </div>
      </section>
    </div>
  );
}
