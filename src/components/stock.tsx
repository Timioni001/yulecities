import { Cake, Coffee, Cookie, Megaphone, Moon, Mountain, ShoppingBag, Snowflake, Star, ToyBrick, TramFront, TreePine, TrendingDown, TrendingUp, Zap, type LucideIcon } from 'lucide-react';
import { TICKER_BY_SYMBOL, type Sector, type VolTier } from '../../shared/tickers.ts';
import type { EventKind, GiftKind } from '../../shared/types.ts';
import { copy } from '../lib/copy.ts';
import { fmtPct, toneClass } from '../lib/format.ts';
import { cn } from '../lib/utils.ts';

export const SECTOR_ICON: Record<Sector, LucideIcon> = {
  Toys: ToyBrick,
  Food: Cookie,
  Travel: TramFront,
  Decor: TreePine,
};

export const SECTOR_TINT: Record<Sector, string> = {
  Toys: 'text-sector-toys',
  Food: 'text-sector-food',
  Travel: 'text-sector-travel',
  Decor: 'text-sector-decor',
};

export const GIFT_ICON: Record<GiftKind, LucideIcon> = {
  coal: Mountain,
  globe: Snowflake,
  star: Star,
  rush: Zap,
  fruitcake: Cake,
};

/** Gift outcomes keep the colour rules: bad for you is red, captain is gold. */
export const GIFT_TONE: Record<GiftKind, string> = {
  coal: 'text-bear',
  globe: 'text-muted',
  star: 'text-gold',
  rush: 'text-foreground',
  fruitcake: 'text-muted',
};

export const EVENT_ICON: Record<EventKind, LucideIcon> = {
  rally: TrendingUp,
  crash: TrendingDown,
  strike: Megaphone,
  cocoa: Coffee,
  frenzy: ShoppingBag,
  silent: Moon,
};

/** Square tile with the stock's sector icon. */
export function TickerBadge({ symbol, size = 36, className }: { symbol: string; size?: number; className?: string }) {
  const t = TICKER_BY_SYMBOL[symbol];
  if (!t) return null;
  const Icon = SECTOR_ICON[t.sector];
  return (
    <span
      className={cn('inline-flex shrink-0 items-center justify-center rounded-[10px] bg-surface-2 shadow-[inset_0_0_0_1px_var(--hairline)]', className)}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <Icon className={SECTOR_TINT[t.sector]} size={Math.round(size * 0.46)} strokeWidth={1.8} />
    </span>
  );
}

/** Ticker in mono plus the company name. */
export function TickerName({ symbol, sub = true, className }: { symbol: string; sub?: boolean; className?: string }) {
  const t = TICKER_BY_SYMBOL[symbol];
  if (!t) return null;
  return (
    <span className={cn('flex min-w-0 flex-col leading-tight', className)}>
      <span className="num text-sm font-semibold tracking-tight">{t.symbol}</span>
      {sub ? <span className="truncate text-[11px] text-muted">{t.name}</span> : null}
    </span>
  );
}

const TIER_BARS: Record<VolTier, number> = { calm: 1, normal: 2, wild: 3 };

/** Volatility as one, two or three bars. Monochrome on purpose. */
export function TierTag({ tier, className }: { tier: VolTier; className?: string }) {
  const n = TIER_BARS[tier];
  return (
    <span className={cn('inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-muted', className)} title={`${copy.tiers[tier]} mover`}>
      <span className="flex items-end gap-[2px]" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <span key={i} className={cn('w-[3px] rounded-[1px]', i < n ? 'bg-foreground' : 'bg-surface-3')} style={{ height: 4 + i * 3 }} />
        ))}
      </span>
      {copy.tiers[tier]}
    </span>
  );
}

/** A price move. Green up, red down, grey flat. */
export function Move({ pct, digits = 2, className }: { pct: number; digits?: number; className?: string }) {
  return <span className={cn('num', toneClass(pct), className)}>{fmtPct(pct, digits)}</span>;
}

/** The captain armband. Gold is reserved for it. */
export function Armband({ size = 18, x3 = false }: { size?: number; x3?: boolean }) {
  return (
    <span
      title={x3 ? 'Captain x3' : 'Captain x2'}
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-gold font-display font-extrabold text-black"
      style={{ width: size, height: size, fontSize: size * (x3 ? 0.44 : 0.55), lineHeight: 1 }}
    >
      {x3 ? '3x' : 'C'}
    </span>
  );
}

/** A wrapped present. Our own drawing: white box, black ribbon. */
export function Present({ size = 28, muted = false }: { size?: number; muted?: boolean }) {
  const box = muted ? '#3a3a3f' : '#f4f4f4';
  const ribbon = muted ? '#1c1c1f' : '#0a0a0a';
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <rect x="6" y="16" width="28" height="20" rx="2.5" fill={box} />
      <rect x="4" y="11" width="32" height="7" rx="2" fill={box} />
      <rect x="4" y="16.5" width="32" height="1.5" fill="rgb(0 0 0 / 0.18)" />
      <rect x="17.5" y="11" width="5" height="25" fill={ribbon} />
      <path d="M20 11 C15 3 7 6 12 11 Z M20 11 C25 3 33 6 28 11 Z" fill="none" stroke={box} strokeWidth="2.4" strokeLinejoin="round" />
    </svg>
  );
}
