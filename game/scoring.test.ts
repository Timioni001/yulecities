import { describe, expect, it } from 'vitest';
import { kickoffPrices, rawPoints, stepPrices } from './market.ts';
import { Rng } from './rng.ts';
import { applyCoalHit, scoreTick, totalScore, type Scorable } from './scoring.ts';

const picks = ['ELFW', 'COCO', 'REIN', 'STAR', 'POLE'];

function simulate(ticks: number, onTick?: (p: Scorable, t: number) => void) {
  const rng = new Rng(2024);
  const gameRng = new Rng(1);
  const prices = kickoffPrices();
  const p: Scorable = { picks, captain: 'REIN', pickPoints: {}, effects: [] };
  for (let t = 1; t <= ticks; t++) {
    onTick?.(p, t);
    const prev = { ...prices };
    stepPrices(prices, rng, [], t);
    scoreTick(p, prev, prices, t, gameRng);
  }
  return { p, prices };
}

describe('scoring', () => {
  it('matches the closed form: sum of picks plus captain again', () => {
    const { p, prices } = simulate(300);
    const closed = picks.reduce((s, t) => s + rawPoints(prices[t]), 0) + rawPoints(prices.REIN);
    expect(totalScore(p)).toBeCloseTo(closed, 6);
  });

  it('a captain switch only counts from that tick on', () => {
    let at150: Record<string, number> = {};
    const { p, prices } = simulate(300, (pl, t) => {
      if (t === 151) {
        at150 = { ...kickoffPrices() };
        pl.captain = 'STAR';
      }
    });
    // Recompute prices at tick 150 with the same seed.
    const rng = new Rng(2024);
    const mid = kickoffPrices();
    for (let t = 1; t <= 150; t++) stepPrices(mid, rng, [], t);
    void at150;
    const expected =
      picks.reduce((s, t) => s + rawPoints(prices[t]), 0) +
      rawPoints(mid.REIN) + // REIN's captain bonus up to the switch
      (rawPoints(prices.STAR) - rawPoints(mid.STAR)); // STAR's bonus after
    expect(totalScore(p)).toBeCloseTo(expected, 6);
  });

  it('coal drops a pick 4% and freezes it', () => {
    const p: Scorable = { picks: ['ELFW'], captain: 'ELFW', pickPoints: { ELFW: 150 }, effects: [] };
    applyCoalHit(p, 'ELFW', 10);
    expect(p.pickPoints.ELFW).toBe(150 - 800); // captain doubles the hit
    p.effects.push({ kind: 'coal', ticker: 'ELFW', fromTick: 11, untilTick: 30 });
    scoreTick(p, { ELFW: 100 }, { ELFW: 110 }, 12, new Rng(1));
    expect(p.pickPoints.ELFW).toBe(-650);
  });

  it('snow globe blocks gains but not losses', () => {
    const p: Scorable = { picks: ['ELFW'], captain: null, pickPoints: { ELFW: 0 }, effects: [{ kind: 'globe', ticker: null, fromTick: 1, untilTick: 15 }] };
    scoreTick(p, { ELFW: 100 }, { ELFW: 101 }, 2, new Rng(1));
    expect(p.pickPoints.ELFW).toBe(0);
    scoreTick(p, { ELFW: 101 }, { ELFW: 100 }, 3, new Rng(1));
    expect(p.pickPoints.ELFW).toBeCloseTo(-100);
  });

  it('golden star makes the captain x3', () => {
    const p: Scorable = { picks: ['ELFW'], captain: 'ELFW', pickPoints: { ELFW: 0 }, effects: [{ kind: 'star', ticker: null, fromTick: 1, untilTick: 20 }] };
    scoreTick(p, { ELFW: 100 }, { ELFW: 101 }, 2, new Rng(1));
    expect(p.pickPoints.ELFW).toBeCloseTo(300);
  });
});
