import { describe, expect, it } from 'vitest';
import { cleanTaunt, rulesDecision } from './krampus.ts';
import { Rng } from './rng.ts';

describe('krampus', () => {
  it('keeps taunts to 12 words with no em dashes', () => {
    const t = cleanTaunt('one two three four five six seven eight nine ten eleven twelve thirteen — "fourteen"');
    expect(t.split(' ').length).toBe(12);
    expect(t).not.toMatch(/[—"]/);
  });

  it('rules fallback picks from the available list', () => {
    const d = rulesDecision(
      {
        phase: 'draft',
        squad: [],
        leaderboard: [],
        available: [
          { symbol: 'POLE', name: 'North Pole Rail', sector: 'Travel', tier: 'calm', preMarketPct: 3 },
          { symbol: 'REIN', name: 'Reindeer Air', sector: 'Travel', tier: 'wild', preMarketPct: 1 },
          { symbol: 'STAR', name: 'Tree Star', sector: 'Decor', tier: 'wild', preMarketPct: 2 },
        ],
      },
      new Rng(1),
    );
    expect(['REIN', 'STAR']).toContain(d.pick);
    expect(d.taunt.split(' ').length).toBeLessThanOrEqual(12);
  });
});
