import { TICKERS } from '../../shared/tickers.ts';
import { fmtPct, toneClass } from '../lib/format.ts';

/**
 * Decorative tape for the home screen. Uses fixed sample moves so nothing
 * here pretends to be a live price.
 */
const SAMPLE = [2.41, -1.12, 4.87, 0.36, -3.05, 1.78, -0.42, 6.12, -2.2, 0.95, 3.3, -1.7, 1.06, -4.4, 2.02, 0.18, -0.88, 5.5, -1.3, 2.75, 0.61, -2.9, 1.44, 3.9];

export function TickerTape({ prices }: { prices?: Record<string, number> }) {
  const items = TICKERS.map((t, i) => ({
    sym: t.symbol,
    emoji: t.emoji,
    move: prices ? (prices[t.symbol] / 100 - 1) * 100 : SAMPLE[i],
  }));
  const row = (
    <div className="flex shrink-0 items-center gap-6 pr-6">
      {items.map((it) => (
        <span key={it.sym} className="flex items-center gap-1.5 whitespace-nowrap text-xs">
          <span aria-hidden="true">{it.emoji}</span>
          <span className="num font-semibold text-ink">${it.sym}</span>
          <span className={`num ${toneClass(it.move)}`}>{fmtPct(it.move)}</span>
        </span>
      ))}
    </div>
  );
  return (
    <div className="relative overflow-hidden border-b border-line bg-night-2/80 py-2" aria-hidden="true">
      <div className="tape flex w-max">
        {row}
        {row}
      </div>
      <div className="pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-night-2 to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-night-2 to-transparent" />
    </div>
  );
}
