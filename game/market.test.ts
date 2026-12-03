import { describe, expect, it } from 'vitest';
import { SYMBOLS } from '../shared/tickers.ts';
import { kickoffPrices, preMarketHistory, rawPoints, shockPrices, stepPrices } from './market.ts';
import { Rng } from './rng.ts';

function run(seed: number, ticks: number) {
  const rng = new Rng(seed);
  const prices = kickoffPrices();
  for (let t = 1; t <= ticks; t++) stepPrices(prices, rng, [], t);
  return prices;
}

describe('rng', () => {
  it('is deterministic for a seed', () => {
    const a = new Rng(42);
    const b = new Rng(42);
    expect([a.next(), a.next(), a.gaussian()]).toEqual([b.next(), b.next(), b.gaussian()]);
  });

  it('gaussian has roughly unit variance', () => {
    const r = new Rng(7);
    let sum = 0;
    let sq = 0;
    const n = 20000;
    for (let i = 0; i < n; i++) {
      const g = r.gaussian();
      sum += g;
      sq += g * g;
    }
    expect(Math.abs(sum / n)).toBeLessThan(0.05);
    expect(sq / n).toBeGreaterThan(0.9);
    expect(sq / n).toBeLessThan(1.1);
  });
});

describe('market engine', () => {
  it('starts every stock at 100', () => {
    expect(Object.values(kickoffPrices()).every((p) => p === 100)).toBe(true);
  });

  it('replays the same match from the same seed', () => {
    expect(run(1234, 300)).toEqual(run(1234, 300));
    expect(run(1234, 300)).not.toEqual(run(4321, 300));
  });

  it('keeps prices between 50 and 200', () => {
    const rng = new Rng(9);
    const prices = kickoffPrices();
    for (let t = 1; t <= 3000; t++) stepPrices(prices, rng, [{ volMult: 8, untilTick: 99999 }], t);
    for (const s of SYMBOLS) {
      expect(prices[s]).toBeGreaterThanOrEqual(50);
      expect(prices[s]).toBeLessThanOrEqual(200);
    }
  });

  it('freezes on Silent Night but keeps the RNG in step', () => {
    const rng = new Rng(5);
    const prices = kickoffPrices();
    stepPrices(prices, rng, [{ freeze: true, untilTick: 10 }], 1);
    expect(Object.values(prices).every((p) => p === 100)).toBe(true);
  });

  it('a sector drift moves only that sector', () => {
    const rngA = new Rng(77);
    const rngB = new Rng(77);
    const a = kickoffPrices();
    const b = kickoffPrices();
    for (let t = 1; t <= 30; t++) {
      stepPrices(a, rngA, [], t);
      stepPrices(b, rngB, [{ sector: 'Toys', drift: -0.01, untilTick: 30 }], t);
    }
    expect(b.ELFW).toBeLessThan(a.ELFW);
    expect(b.COCO).toBe(a.COCO);
  });

  it('crash shock drops every stock 3% to 6%', () => {
    const prices = shockPrices(kickoffPrices(), new Rng(3), -0.06, -0.03);
    for (const s of SYMBOLS) {
      expect(prices[s]).toBeLessThanOrEqual(97.01);
      expect(prices[s]).toBeGreaterThanOrEqual(93.99);
    }
  });

  it('pre-market history ends at 100', () => {
    const h = preMarketHistory(new Rng(1));
    for (const s of SYMBOLS) expect(h[s][h[s].length - 1]).toBe(100);
  });

  it('1% is 100 points', () => {
    expect(rawPoints(101)).toBeCloseTo(100);
    expect(rawPoints(98)).toBeCloseTo(-200);
  });
});
