// Brand mark recreated from the brew&bite logo: orange cup with two steam bars
export function LogoMark({ className = 'w-8 h-8', steam = '#F6F1EA' }: { className?: string; steam?: string }) {
  return (
    <svg viewBox="0 0 40 32" className={className} aria-hidden="true">
      <rect x="11" y="2" width="2.6" height="7" rx="1.3" fill={steam} />
      <rect x="15.6" y="0" width="2.6" height="9" rx="1.3" fill={steam} />
      <path d="M1 13 H25.5 C26 14.6 27 15.8 28.6 16.4 C27 22.5 21.5 27 14.8 27 C7.2 27 1.6 21.1 1 13 Z" fill="#E07A3F" />
      <circle cx="31.5" cy="16.5" r="5" fill="none" stroke="#E07A3F" strokeWidth="3.2" />
    </svg>
  );
}

export default function Logo({ tone = 'light', className = '' }: { tone?: 'light' | 'dark'; className?: string }) {
  const ink = tone === 'light' ? '#F6F1EA' : '#171412';
  return (
    <span className={`inline-flex items-center gap-2 font-brand font-bold tracking-tight leading-none ${className}`}>
      <LogoMark className="h-[1.15em] w-auto" steam={ink} />
      <span style={{ color: ink }}>
        brew<span className="text-caramel">&amp;</span>bite
      </span>
    </span>
  );
}
