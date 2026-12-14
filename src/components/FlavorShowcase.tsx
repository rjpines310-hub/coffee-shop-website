import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, MousePointer2 } from 'lucide-react';
import { useStore } from '../store';
import { getPrice, money } from '../lib/pricing';
import { FLAVORS, type Particle } from '../data/flavors';

const Cup3D = lazy(() => import('./Cup3D'));

const N = FLAVORS.length;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smoothstep = (e0: number, e1: number, x: number) => {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mixColor = (a: string, b: string, t: number) => {
  const ca = rgb(a);
  const cb = rgb(b);
  return `rgb(${ca.map((c, i) => Math.round(lerp(c, cb[i], t))).join(',')})`;
};

// Fixed layout of floating particles around the cup (angle in deg, radius as % of stage, size px)
const PARTICLES = Array.from({ length: 14 }, (_, k) => ({
  angle: (k / 14) * 360 + (k % 2 ? 11 : -7),
  radius: 34 + ((k * 37) % 14),
  size: 18 + ((k * 13) % 22),
  spin: (k * 47) % 360,
  delay: (k * 0.37) % 3,
}));

function ParticleShape({ type, color }: { type: Particle; color: string }) {
  switch (type) {
    case 'bean':
      return (
        <svg viewBox="0 0 40 40" className="w-full h-full">
          <ellipse cx="20" cy="20" rx="12" ry="17" fill={color} />
          <path d="M20 4 C 13 14, 27 26, 20 36" stroke="rgba(0,0,0,.45)" strokeWidth="2.5" fill="none" />
        </svg>
      );
    case 'drop':
      return (
        <svg viewBox="0 0 40 40" className="w-full h-full">
          <path d="M20 3 C 28 16, 33 22, 33 27 A13 13 0 0 1 7 27 C 7 22, 12 16, 20 3 Z" fill={color} />
          <ellipse cx="15" cy="26" rx="3" ry="5" fill="rgba(255,255,255,.5)" />
        </svg>
      );
    case 'sparkle':
      return (
        <svg viewBox="0 0 40 40" className="w-full h-full">
          <path d="M20 2 L24 16 L38 20 L24 24 L20 38 L16 24 L2 20 L16 16 Z" fill={color} />
        </svg>
      );
    case 'leaf':
      return (
        <svg viewBox="0 0 40 40" className="w-full h-full">
          <path d="M6 34 C 6 14, 18 4, 36 4 C 36 22, 26 34, 6 34 Z" fill={color} />
          <path d="M6 34 L 28 12" stroke="rgba(0,0,0,.3)" strokeWidth="2" />
        </svg>
      );
    case 'chunk':
      return (
        <svg viewBox="0 0 40 40" className="w-full h-full">
          <rect x="6" y="6" width="28" height="28" rx="5" fill={color} />
          <path d="M6 20 H34 M20 6 V34" stroke="rgba(0,0,0,.3)" strokeWidth="2" />
        </svg>
      );
  }
}

export default function FlavorShowcase() {
  const { products } = useStore();
  const sectionRef = useRef<HTMLElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);
  const [frame, setFrame] = useState({ progress: 0, mouse: { x: 0, y: 0 } });

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ease = reduce ? 1 : 0.09;
    let target = 0;
    let current = 0;
    const mTarget = { x: 0, y: 0 };
    const mCur = { x: 0, y: 0 };
    let raf = 0;

    const readScroll = () => {
      const section = sectionRef.current;
      const sticky = stickyRef.current;
      if (!section || !sticky) return;
      const rect = section.getBoundingClientRect();
      const stickyTop = parseFloat(getComputedStyle(sticky).top) || 0;
      const range = section.offsetHeight - sticky.offsetHeight;
      target = clamp((stickyTop - rect.top) / range);
    };

    const tick = () => {
      current += (target - current) * ease;
      mCur.x += (mTarget.x - mCur.x) * 0.08;
      mCur.y += (mTarget.y - mCur.y) * 0.08;
      const settled =
        Math.abs(target - current) < 0.0002 && Math.abs(mTarget.x - mCur.x) < 0.001 && Math.abs(mTarget.y - mCur.y) < 0.001;
      if (settled) {
        current = target;
        mCur.x = mTarget.x;
        mCur.y = mTarget.y;
      }
      setFrame({ progress: current, mouse: { x: mCur.x, y: mCur.y } });
      raf = settled ? 0 : requestAnimationFrame(tick);
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };

    const onScroll = () => {
      readScroll();
      kick();
    };
    const onMouse = (e: MouseEvent) => {
      if (reduce) return;
      mTarget.x = e.clientX / window.innerWidth - 0.5;
      mTarget.y = e.clientY / window.innerHeight - 0.5;
      kick();
    };

    readScroll();
    current = target;
    kick();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    window.addEventListener('mousemove', onMouse, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      window.removeEventListener('mousemove', onMouse);
    };
  }, []);

  // Each flavor holds for a while, then the cup twists into the next one mid-segment
  const f = frame.progress * (N - 1);
  const seg = Math.min(Math.floor(f), N - 2);
  const pos = seg + smoothstep(0.2, 0.8, f - seg);
  const m = pos - seg;
  const twist = Math.sin(m * Math.PI);
  const active = Math.round(pos);
  const flavor = FLAVORS[active];
  const a = FLAVORS[seg];
  const b = FLAVORS[seg + 1];

  const bgFrom = mixColor(a.bgFrom, b.bgFrom, m);
  const bgTo = mixColor(a.bgTo, b.bgTo, m);
  const accent = mixColor(a.accent, b.accent, m);
  const product = products.find((p) => p.id === flavor.productId);
  const price = product ? getPrice(product) : null;

  const scrollToFlavor = (k: number) => {
    const section = sectionRef.current;
    const sticky = stickyRef.current;
    if (!section || !sticky) return;
    const range = section.offsetHeight - sticky.offsetHeight;
    const stickyTop = parseFloat(getComputedStyle(sticky).top) || 0;
    const top = section.getBoundingClientRect().top + window.scrollY - stickyTop;
    window.scrollTo({ top: top + (k / (N - 1)) * range, behavior: 'smooth' });
  };

  return (
    <section ref={sectionRef} style={{ height: `${N * 100}svh` }} className="relative">
      <div
        ref={stickyRef}
        className="sticky top-16 h-[calc(100svh-4rem)] overflow-hidden"
        style={{ background: `radial-gradient(120% 90% at 70% 40%, ${bgTo} 0%, ${bgFrom} 70%)` }}
      >
        {/* Grain */}
        <div className="grain absolute inset-0 pointer-events-none opacity-[.12] mix-blend-overlay" />

        {/* Giant sliding flavor names */}
        <div className="absolute inset-0 flex items-center pointer-events-none select-none">
          {FLAVORS.map((fl, k) => {
            const d = k - pos;
            return (
              <div
                key={fl.name}
                className="absolute left-0 right-0 text-center whitespace-nowrap font-display font-black uppercase leading-none"
                style={{
                  fontSize: 'clamp(5rem, 17vw, 16rem)',
                  transform: `translateX(${d * 60}vw) skewX(${d * -12}deg)`,
                  opacity: clamp(1 - Math.abs(d) * 1.4) * 0.16,
                  color: 'transparent',
                  WebkitTextStroke: `2px ${accent}`,
                }}
              >
                {fl.name}
              </div>
            );
          })}
        </div>

        {/* Splash ring on each twist */}
        <div
          className="absolute left-1/2 top-[38%] md:top-1/2 md:left-3/4 w-[60vmin] h-[60vmin] rounded-full pointer-events-none"
          style={{
            border: `2px solid ${accent}`,
            transform: `translate(-50%,-50%) scale(${0.4 + m * 1.8})`,
            opacity: twist * 0.5,
          }}
        />

        <div className="relative z-10 container mx-auto px-4 h-full grid grid-rows-[1fr_auto] md:grid-rows-1 md:grid-cols-2 items-center gap-4">
          {/* Copy */}
          <div
            className="order-2 md:order-1 text-white pb-10 md:pb-0 max-w-xl"
            style={{ opacity: 1 - twist * 0.7, filter: `blur(${twist * 6}px)`, transform: `translateY(${twist * -24}px)` }}
          >
            <p className="uppercase tracking-[.35em] text-xs md:text-sm mb-3 md:mb-5" style={{ color: accent }}>
              {String(active + 1).padStart(2, '0')} / {String(N).padStart(2, '0')} · brew&amp;bite signatures
            </p>
            <h1 key={flavor.name} className="font-display font-black leading-[0.95] text-5xl md:text-7xl lg:text-8xl mb-3 md:mb-5" aria-live="polite">
              {flavor.name.split(' ').map((word, w, words) => {
                const offset = words.slice(0, w).join(' ').length + (w ? 1 : 0);
                return (
                  <span key={w} className="inline-block whitespace-nowrap mr-[0.25em]">
                    {word.split('').map((ch, k) => (
                      <span key={k} className="char-rise inline-block" style={{ animationDelay: `${(offset + k) * 28}ms` }}>
                        {ch}
                      </span>
                    ))}
                  </span>
                );
              })}
            </h1>
            <p key={flavor.tagline} className="fade-up text-xl md:text-2xl font-semibold mb-2 md:mb-4" style={{ color: accent }}>
              {flavor.tagline}
            </p>
            <p key={flavor.description} className="fade-up hidden sm:block text-white/75 text-base md:text-lg mb-6 md:mb-8 max-w-md" style={{ animationDelay: '120ms' }}>
              {flavor.description}
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <Link
                to={product ? `/product/${product.id}` : '/menu'}
                className="group inline-flex items-center gap-2 px-7 py-4 rounded-full font-bold text-espresso shadow-xl transition-transform hover:scale-105 active:scale-95"
                style={{ background: accent, boxShadow: `0 10px 40px -8px ${accent}` }}
              >
                Order now
                {price !== null && <span className="opacity-70">· {money(price)}</span>}
                <ArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-1" />
              </Link>
              <Link to="/menu" className="text-white/80 hover:text-white underline-offset-4 hover:underline font-medium">
                Full menu
              </Link>
            </div>
          </div>

          {/* Cup stage */}
          <div className="order-1 md:order-2 relative h-full flex items-center justify-center">
            <div className="relative w-[min(66vw,42vh)] md:w-[min(36vw,64vh)] aspect-[3/4]">
              {/* Glow */}
              <div
                className="absolute inset-[-25%] rounded-full blur-3xl pointer-events-none"
                style={{ background: `radial-gradient(circle, ${accent}55 0%, transparent 65%)`, transform: `scale(${1 + twist * 0.3})` }}
              />
              {/* Particles burst outward on each twist */}
              {PARTICLES.map((p, k) => {
                const r = p.radius * (1 + twist * 0.9);
                const ang = ((p.angle + twist * 40) * Math.PI) / 180;
                return (
                  <div
                    key={k}
                    className="absolute pointer-events-none"
                    style={{
                      width: p.size,
                      height: p.size,
                      left: `${50 + Math.cos(ang) * r * 1.3}%`,
                      top: `${50 + Math.sin(ang) * r * 1.0}%`,
                      transform: 'translate(-50%,-50%)',
                      opacity: (1 - twist * 0.6) * 0.95,
                    }}
                  >
                    <div className="float-particle w-full h-full" style={{ animationDelay: `${p.delay}s` }}>
                      <div className="w-full h-full" style={{ transform: `rotate(${p.spin + pos * 220}deg) scale(${1 + twist * 0.5})` }}>
                        <ParticleShape type={flavor.particle} color={k % 3 === 0 ? '#ffffff' : accent} />
                      </div>
                    </div>
                  </div>
                );
              })}
              <Suspense fallback={null}>
                <Cup3D pos={pos} mouse={frame.mouse} />
              </Suspense>
            </div>
          </div>
        </div>

        {/* Progress dots */}
        <div className="absolute right-4 md:right-8 top-1/2 -translate-y-1/2 z-20 flex flex-col gap-3">
          {FLAVORS.map((fl, k) => (
            <button
              key={fl.name}
              onClick={() => scrollToFlavor(k)}
              aria-label={`Show ${fl.name}`}
              className="group flex items-center justify-end gap-3"
            >
              <span className="hidden md:inline text-xs uppercase tracking-widest text-white/0 group-hover:text-white/80 transition-colors">
                {fl.name}
              </span>
              <span
                className="block rounded-full transition-all duration-300"
                style={{
                  width: 10,
                  height: k === active ? 34 : 10,
                  background: k === active ? accent : 'rgba(255,255,255,.35)',
                }}
              />
            </button>
          ))}
        </div>

        {/* Progress bar */}
        <div className="absolute bottom-0 left-0 h-1 z-20" style={{ width: `${frame.progress * 100}%`, background: accent }} />

        {/* Scroll hint */}
        <div
          className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 hidden md:flex flex-col items-center gap-2 text-white/70 text-xs uppercase tracking-[.3em] pointer-events-none"
          style={{ opacity: clamp(1 - frame.progress * 25) }}
        >
          <MousePointer2 className="w-4 h-4 animate-bounce" />
          Scroll to twist
        </div>
      </div>
    </section>
  );
}
