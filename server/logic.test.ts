import { describe, expect, it } from 'vitest';
import { neighbors, orderRing, randomOther } from '../shared/ring.ts';
import { BLOCK_ORDER, type Brief } from '../shared/types.ts';
import { blocksSchema, cleanText } from '../shared/validate.ts';
import { templateArt, templateBlocks } from './fallback.ts';
import { parseLine } from './generate.ts';
import { localCheck } from './moderate.ts';
import { isSlug, slugify } from './util.ts';

const brief: Brief = { name: 'Ada', loves: ['plants', 'suya', 'podcasts'], joke: 'always late', relation: 'my sister', from: 'Tunde', hood: 'gingerbread' };

describe('ring', () => {
  const pages = [
    { slug: 'b', neighborhood: 'snowfield' as const, createdAt: '2026-12-02' },
    { slug: 'a', neighborhood: 'fireplace' as const, createdAt: '2026-12-03' },
    { slug: 'c', neighborhood: 'fireplace' as const, createdAt: '2026-12-01' },
    { slug: 'pin', neighborhood: 'aurora' as const, createdAt: '2026-12-05', pinned: true },
  ];
  it('puts pinned first, then neighborhoods in order by creation time', () => {
    expect(orderRing(pages).map((p) => p.slug)).toEqual(['pin', 'c', 'a', 'b']);
  });
  it('loops prev and next', () => {
    const ring = orderRing(pages);
    expect(neighbors(ring, 'pin')).toEqual({ prev: 'b', next: 'c' });
    expect(neighbors(ring, 'b')).toEqual({ prev: 'a', next: 'pin' });
  });
  it('random never returns the current page', () => {
    for (let i = 0; i < 20; i++) expect(randomOther(pages, 'a')).not.toBe('a');
    expect(randomOther([{ slug: 'a' }], 'a')).toBeNull();
  });
});

describe('slugs and text', () => {
  it('slugifies names', () => {
    expect(slugify('Adaeze O.')).toBe('adaeze-o');
    expect(slugify('Zoë  Ünal!!')).toBe('zoe-unal');
    expect(slugify('***')).toBe('friend');
    expect(isSlug('ada')).toBe(true);
    expect(isSlug('-ada')).toBe(false);
  });
  it('strips tags, control chars and em dashes', () => {
    expect(cleanText('<b>hi</b>\u0007 there — friend', 50)).toBe('hi there , friend');
  });
});

describe('template writer', () => {
  it('writes a valid page for every neighborhood', () => {
    for (const hood of ['fireplace', 'snowfield', 'tinsel', 'gingerbread', 'workshop', 'aurora'] as const) {
      const b = templateBlocks({ ...brief, hood });
      expect(blocksSchema.safeParse(b).success).toBe(true);
      expect(b.title).toContain('Ada');
      const text = Object.values(b).flat().map((v) => (typeof v === 'string' ? v : `${v.label} ${v.blurb}`)).join(' ');
      expect(text).not.toMatch(/[\u2014{}]/);
    }
  });
  it('is repeatable and picks art from the neighborhood', () => {
    expect(templateBlocks(brief)).toEqual(templateBlocks(brief));
    expect(['icing', 'caramel', 'peppermint']).toContain(templateArt(brief).palette);
  });
});

describe('model line parser', () => {
  it('accepts valid blocks and rejects junk', () => {
    expect(parseLine('{"key":"title","value":"Ada\'s Page"}')).toEqual({ key: 'title', value: "Ada's Page" });
    expect(parseLine('{"key":"title","value":""}')).toBeNull();
    expect(parseLine('{"key":"script","value":"x"}')).toBeNull();
    expect(parseLine('not json')).toBeNull();
    expect(parseLine('{"key":"art","palette":"icing","stamps":["cat","dragon"]}')).toEqual({ key: 'art', palette: 'icing', stamps: ['cat'] });
    expect(parseLine('{"key":"art","palette":"plaid"}')).toBeNull();
  });
  it('strips any HTML the model tries to sneak in', () => {
    const r = parseLine('{"key":"welcome","value":"<script>alert(1)</script>Hello"}');
    expect(r).toEqual({ key: 'welcome', value: 'alert(1)Hello' });
  });
  it('covers every block key', () => {
    expect(BLOCK_ORDER).toHaveLength(7);
  });
});

describe('local moderation', () => {
  it('blocks the obvious and links in guestbooks', () => {
    expect(localCheck('you are a bitch', 'guestbook').ok).toBe(false);
    expect(localCheck('visit www.spam.com', 'guestbook').ok).toBe(false);
    expect(localCheck('aaaaaaaaaaaaaaaaaa', 'guestbook').ok).toBe(false);
    expect(localCheck('Happy holidays Ada!!', 'guestbook').ok).toBe(true);
  });
});
