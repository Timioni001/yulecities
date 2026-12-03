export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="#0f1a35" stroke="rgb(255 255 255 / 0.12)" />
      <path d="M10 42 L24 28 L33 35 L52 14" fill="none" stroke="#2fd07a" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M44 14 H52 V22" fill="none" stroke="#2fd07a" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8 51 H48 Q57 51 57 42" fill="none" stroke="#ff3b4e" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M16 51 V46 M40 51 V46" stroke="#ff3b4e" strokeWidth="3" strokeLinecap="round" />
      <circle cx="52" cy="14" r="3" fill="#ffc94a" />
    </svg>
  );
}

export function Logo({ size = 'md' }: { size?: 'md' | 'lg' }) {
  const big = size === 'lg';
  return (
    <div className="flex items-center gap-3">
      <LogoMark size={big ? 56 : 32} />
      <div className={`font-extrabold tracking-tight ${big ? 'text-4xl sm:text-5xl' : 'text-xl'}`} style={{ fontVariationSettings: '"wdth" 90' }}>
        Sleigh <span className="text-candy">Street</span>
      </div>
    </div>
  );
}
