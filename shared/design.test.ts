import { describe, expect, it } from 'vitest';
import { contrast, designSchema, normalOrder } from './design.ts';

const base = {
  colors: { bg: '#101020', pattern: '#181830', panel: '#fff8e7', panelInk: '#fff8e7', ink: '#151525', head: '#ff66cc', link: '#fff9f0', accent: '#ffcc00', border: '#ff66cc' },
  motif: 'notes',
  headFont: 'pixel',
  bodyFont: 'verdana',
  layout: 'sidebar',
  panel: 'glow',
  order: ['x0', 'top5', 'nope', 'top5'],
  extras: [{ kind: 'quote', text: 'Life is a mixtape.', by: 'Isla' }, { kind: 'facts', title: 'Stats', items: [] }, { kind: 'shrine' }, { kind: 'nowPlaying', title: 'Snow Waltz', artist: 'The Mittens', note: 'On repeat' }],
};

describe('design', () => {
  it('fixes unreadable colours', () => {
    const d = designSchema.parse(base);
    expect(contrast(d.colors.panelInk, d.colors.panel)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(d.colors.ink, d.colors.bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(d.colors.link, d.colors.panel)).toBeGreaterThanOrEqual(3);
    expect(d.colors.head).toBe('#ff66cc');
  });

  it('drops bad extras one by one and falls back on unknown options', () => {
    const d = designSchema.parse({ ...base, motif: 'lava', layout: '3d' });
    expect(d.extras.map((x) => x.kind)).toEqual(['quote', 'nowPlaying']);
    expect(d.motif).toBe('dots');
    expect(d.layout).toBe('classic');
    expect(d.order).toEqual(['x0', 'top5', 'welcome', 'about', 'coolLinks', 'x1']);
  });

  it('rejects colours that are not hex', () => {
    expect(designSchema.safeParse({ ...base, colors: { ...base.colors, bg: 'url(x)' } }).success).toBe(false);
  });

  it('lists every section once', () => {
    expect(normalOrder([], 1)).toEqual(['welcome', 'about', 'top5', 'coolLinks', 'x0']);
    expect(normalOrder(['x5', 'x0'], 1)).toEqual(['x0', 'welcome', 'about', 'top5', 'coolLinks']);
  });
});
