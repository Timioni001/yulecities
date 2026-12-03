import { describe, expect, it } from 'vitest';
import { available, capFor, choosePick, snakeSeat } from './draft.ts';
import { preMarketHistory } from './market.ts';
import { Rng } from './rng.ts';

describe('draft', () => {
  it('runs a snake order', () => {
    const seats = Array.from({ length: 12 }, (_, i) => snakeSeat(i, 4));
    expect(seats).toEqual([0, 1, 2, 3, 3, 2, 1, 0, 0, 1, 2, 3]);
  });

  it('lets each stock be drafted once in small rooms and twice in big ones', () => {
    expect(capFor(4)).toBe(1);
    expect(capFor(5)).toBe(2);
    expect(capFor(8)).toBe(2);
  });

  it('never offers a stock you already own or that is used up', () => {
    const owners = { ELFW: ['a'], COCO: ['b', 'c'] };
    const a = available(owners, 2, 'a');
    expect(a).not.toContain('ELFW');
    expect(a).not.toContain('COCO');
    expect(available(owners, 2, 'd')).toContain('ELFW');
  });

  it('auto-pick takes the strongest pre-market stock', () => {
    const h = preMarketHistory(new Rng(11));
    const opts = Object.keys(h);
    const pick = choosePick(opts, h, [], { kind: 'best' }, null);
    const change = (s: string) => h[s][h[s].length - 1] / h[s][0];
    expect(opts.every((s) => change(s) <= change(pick))).toBe(true);
  });
});
