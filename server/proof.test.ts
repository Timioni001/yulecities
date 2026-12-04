import { describe, expect, it } from 'vitest';
import { Proof } from './proof.ts';

describe('proof logbook', () => {
  it('folds repeat events on a page even when they interleave', () => {
    let t = 1_000_000;
    const p = new Proof(() => t);
    p.record('join', 'emily', { n: 1 });
    t += 1000;
    p.record('join', 'rose', { n: 1 });
    t += 1000;
    p.record('join', 'emily', { n: 2, city: 'Leeds' });
    const ev = p.recent();
    expect(ev.map((e) => [e.slug, e.count])).toEqual([
      ['emily', 2],
      ['rose', 1],
    ]);
    expect(ev[0]).toMatchObject({ n: 2, city: 'Leeds' });
    t += 20_000;
    p.record('join', 'emily', { n: 1 });
    expect(p.recent()).toHaveLength(3);
  });
});
