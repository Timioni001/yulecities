import { TICKERS, TICKER_BY_SYMBOL, type Sector, type VolTier } from '../shared/tickers.ts';
import { ROUNDS } from './config.ts';
import { preMarketChange } from './market.ts';
import type { Rng } from './rng.ts';

/** Seat index (into the draft order) that owns pick number `pickIndex`. */
export function snakeSeat(pickIndex: number, seats: number): number {
  const round = Math.floor(pickIndex / seats);
  const i = pickIndex % seats;
  return round % 2 === 0 ? i : seats - 1 - i;
}

export function roundOf(pickIndex: number, seats: number): number {
  return Math.floor(pickIndex / seats) + 1;
}

/**
 * How many players may own the same stock. 24 stocks cover four squads of
 * five. Bigger rooms let each stock be drafted twice.
 */
export function capFor(seats: number): number {
  return Math.max(1, Math.ceil((seats * ROUNDS) / TICKERS.length));
}

export function available(
  owners: Record<string, string[]>,
  cap: number,
  playerId: string,
): string[] {
  return TICKERS.map((t) => t.symbol).filter((s) => {
    const o = owners[s] ?? [];
    return o.length < cap && !o.includes(playerId);
  });
}

export type DraftStyle =
  | { kind: 'best' }
  | { kind: 'tier'; tier: VolTier }
  | { kind: 'sector'; sector: Sector }
  | { kind: 'spread' }
  | { kind: 'krampus' };

/**
 * Picks a stock. `best` (the timeout auto-pick) is the available stock with
 * the strongest pre-market walk. Bots add a style bias and a little noise.
 */
export function choosePick(
  options: string[],
  preHistory: Record<string, number[]>,
  squad: string[],
  style: DraftStyle,
  rng: Rng | null,
): string {
  let best = options[0];
  let bestScore = -Infinity;
  const squadSectors = new Set(squad.map((s) => TICKER_BY_SYMBOL[s].sector));
  for (const sym of options) {
    const t = TICKER_BY_SYMBOL[sym];
    let score = preMarketChange(preHistory[sym] ?? []) * 100;
    switch (style.kind) {
      case 'tier':
        if (t.tier === style.tier) score += 6;
        break;
      case 'sector':
        if (t.sector === style.sector) score += 8;
        break;
      case 'spread':
        if (!squadSectors.has(t.sector)) score += 5;
        break;
      case 'krampus':
        if (t.tier === 'wild') score += 5;
        if (t.tier === 'calm') score -= 3;
        break;
      case 'best':
        break;
    }
    if (rng) score += rng.range(0, 4);
    if (score > bestScore) {
      bestScore = score;
      best = sym;
    }
  }
  return best;
}

/** Captain pick for bots and for humans who let the clock run out. */
export function chooseCaptain(picks: string[], preHistory: Record<string, number[]>): string {
  const tierRank: Record<VolTier, number> = { wild: 2, normal: 1, calm: 0 };
  return picks
    .slice()
    .sort((a, b) => {
      const ta = TICKER_BY_SYMBOL[a];
      const tb = TICKER_BY_SYMBOL[b];
      const d = tierRank[tb.tier] - tierRank[ta.tier];
      if (d !== 0) return d;
      return preMarketChange(preHistory[b] ?? []) - preMarketChange(preHistory[a] ?? []);
    })[0];
}
