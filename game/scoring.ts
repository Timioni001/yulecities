import type { GiftKind } from '../shared/types.ts';
import { COAL_POINTS, RUSH_POINTS_PER_TICK } from './gifts.ts';
import { rawPoints } from './market.ts';
import type { Rng } from './rng.ts';

/**
 * Scores are built tick by tick. With no gifts and no captain switch this
 * equals the closed form from the spec:
 *   pick score   = (price_now / price_at_kickoff - 1) * 10000
 *   player score = sum(pick scores) + captain pick score again (x2 total)
 * Building it per tick lets a captain switch count only from that tick on,
 * and lets gift effects apply to one player's score without touching the
 * shared prices.
 */
export interface ScoreEffect {
  kind: GiftKind;
  ticker: string | null;
  fromTick: number;
  untilTick: number;
}

export interface Scorable {
  picks: string[];
  captain: string | null;
  pickPoints: Record<string, number>;
  effects: ScoreEffect[];
}

export function isActive(e: ScoreEffect, tick: number): boolean {
  return tick >= e.fromTick && tick <= e.untilTick;
}

export function captainMultiplier(p: Scorable, ticker: string, tick: number): number {
  if (p.captain !== ticker) return 1;
  return p.effects.some((e) => e.kind === 'star' && isActive(e, tick)) ? 3 : 2;
}

/** Adds one tick of movement to every pick. Mutates `p.pickPoints`. */
export function scoreTick(
  p: Scorable,
  prev: Record<string, number>,
  now: Record<string, number>,
  tick: number,
  rng: Rng,
): void {
  const globe = p.effects.some((e) => e.kind === 'globe' && isActive(e, tick));
  for (const t of p.picks) {
    const mult = captainMultiplier(p, t, tick);
    let d = (rawPoints(now[t]) - rawPoints(prev[t])) * mult;
    const frozen = p.effects.some((e) => e.kind === 'coal' && e.ticker === t && isActive(e, tick));
    if (frozen) d = 0;
    if (globe && d > 0) d = 0;
    const rush = p.effects.some((e) => e.kind === 'rush' && e.ticker === t && isActive(e, tick));
    if (rush && !frozen) d += RUSH_POINTS_PER_TICK * mult * rng.gaussian();
    p.pickPoints[t] = (p.pickPoints[t] ?? 0) + d;
  }
}

/** Lump of Coal lands: the pick drops 4% straight away. */
export function applyCoalHit(p: Scorable, ticker: string, tick: number): void {
  p.pickPoints[ticker] = (p.pickPoints[ticker] ?? 0) - COAL_POINTS * captainMultiplier(p, ticker, tick);
}

export function totalScore(p: Scorable): number {
  return p.picks.reduce((s, t) => s + (p.pickPoints[t] ?? 0), 0);
}
