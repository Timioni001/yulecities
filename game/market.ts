import { SECTORS, TICKERS, TIER_VOL, type Sector } from '../shared/tickers.ts';
import { BASE_DRIFT, KICKOFF_PRICE, PRE_HISTORY_POINTS, PRICE_CEIL, PRICE_FLOOR, SECTOR_VOL } from './config.ts';
import type { Rng } from './rng.ts';

/** A temporary change to how prices move, switched on by a market event. */
export interface MarketModifier {
  /** Added to every affected stock's drift per tick. */
  drift?: number;
  /** Multiplies every affected stock's volatility. */
  volMult?: number;
  /** Prices do not move at all. */
  freeze?: boolean;
  /** Limits the modifier to one sector. */
  sector?: Sector;
  /** Last live tick (inclusive) the modifier applies to. */
  untilTick: number;
}

export function clampPrice(p: number): number {
  return Math.min(PRICE_CEIL, Math.max(PRICE_FLOOR, p));
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function kickoffPrices(): Record<string, number> {
  return Object.fromEntries(TICKERS.map((t) => [t.symbol, KICKOFF_PRICE]));
}

/**
 * A pre-market walk for the draft board sparklines. It is generated
 * backwards from 100 so every line lands on the kickoff price.
 */
export function preMarketHistory(rng: Rng): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  for (const t of TICKERS) {
    const pts = [KICKOFF_PRICE];
    let p = KICKOFF_PRICE;
    const vol = TIER_VOL[t.tier] * 2;
    for (let i = 1; i < PRE_HISTORY_POINTS; i++) {
      p = clampPrice(p / (1 + vol * rng.gaussian()));
      pts.push(round2(p));
    }
    out[t.symbol] = pts.reverse();
  }
  return out;
}

/** Percent change over the pre-market walk, used by auto-pick. */
export function preMarketChange(history: number[]): number {
  if (history.length < 2) return 0;
  return history[history.length - 1] / history[0] - 1;
}

/**
 * Moves every price by one tick. Mutates and returns `prices`.
 * price *= 1 + drift + vol * gaussian + sectorShock
 */
export function stepPrices(
  prices: Record<string, number>,
  rng: Rng,
  modifiers: MarketModifier[],
  tick: number,
): Record<string, number> {
  const active = modifiers.filter((m) => tick <= m.untilTick);
  if (active.some((m) => m.freeze && !m.sector)) {
    // Silent Night. Still burn the same draws so a replay stays in sync.
    for (let i = 0; i < SECTORS.length + TICKERS.length; i++) rng.gaussian();
    return prices;
  }
  const shocks: Record<string, number> = {};
  for (const s of SECTORS) shocks[s] = SECTOR_VOL * rng.gaussian();
  for (const t of TICKERS) {
    let drift = BASE_DRIFT;
    let volMult = 1;
    for (const m of active) {
      if (m.sector && m.sector !== t.sector) continue;
      drift += m.drift ?? 0;
      volMult *= m.volMult ?? 1;
    }
    const shock = shocks[t.sector] * volMult;
    const r = drift + TIER_VOL[t.tier] * volMult * rng.gaussian() + shock;
    prices[t.symbol] = round2(clampPrice(prices[t.symbol] * (1 + r)));
  }
  return prices;
}

/** Applies an instant shock, e.g. Krampus Crash. */
export function shockPrices(
  prices: Record<string, number>,
  rng: Rng,
  minPct: number,
  maxPct: number,
): Record<string, number> {
  for (const t of TICKERS) {
    const pct = rng.range(minPct, maxPct);
    prices[t.symbol] = round2(clampPrice(prices[t.symbol] * (1 + pct)));
  }
  return prices;
}

/** Points for one pick: 1% = 100 pts. */
export function rawPoints(price: number, kickoff: number = KICKOFF_PRICE): number {
  return (price / kickoff - 1) * 10_000;
}
