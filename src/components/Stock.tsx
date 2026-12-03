import { TICKER_BY_SYMBOL, type VolTier } from '../../shared/tickers.ts';

const TIER_STYLE: Record<VolTier, { label: string; cls: string }> = {
  calm: { label: 'Calm', cls: 'bg-frost/12 text-frost' },
  normal: { label: 'Normal', cls: 'bg-white/8 text-ink-dim' },
  wild: { label: 'Wild', cls: 'bg-candy/15 text-[#ff8a96]' },
};

export function TierTag({ tier }: { tier: VolTier }) {
  const s = TIER_STYLE[tier];
  return <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${s.cls}`}>{s.label}</span>;
}

export function StockChip({ symbol, size = 'md' }: { symbol: string; size?: 'sm' | 'md' }) {
  const t = TICKER_BY_SYMBOL[symbol];
  if (!t) return null;
  return (
    <span className={`inline-flex items-center gap-1 ${size === 'sm' ? 'text-[11px]' : 'text-sm'}`}>
      <span aria-hidden="true">{t.emoji}</span>
      <span className="num font-bold">${t.symbol}</span>
    </span>
  );
}

/** The antler armband. */
export function Armband({ size = 18, x3 = false }: { size?: number; x3?: boolean }) {
  return (
    <span
      title={x3 ? 'Captain x3 (Golden Star)' : 'Captain x2'}
      className="inline-flex shrink-0 items-center justify-center rounded-full font-extrabold text-night"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.5,
        background: 'linear-gradient(180deg, #ffe08a, #ffb81f)',
        boxShadow: '0 0 0 2px rgb(255 201 74 / 0.25), 0 2px 8px rgb(255 201 74 / 0.4)',
      }}
    >
      {x3 ? '3x' : 'C'}
    </span>
  );
}
