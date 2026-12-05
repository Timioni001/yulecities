import { describe, expect, it } from 'vitest';
import { neighbors, orderRing, randomOther } from '../shared/ring.ts';
import { OCCASIONS } from '../shared/occasions.ts';
import { BLOCK_ORDER, type Brief } from '../shared/types.ts';
import { blocksSchema, cleanText } from '../shared/validate.ts';
import { templateArt, templateBlocks, templateDesign } from './fallback.ts';
import { parseLine } from './generate.ts';
import { localCheck } from './moderate.ts';
import { checkSlug, isSlug, slugify } from './util.ts';

const brief: Brief = { name: 'Emily', loves: ['plants', 'mince pies', 'podcasts'], joke: 'always late', relation: 'my sister', from: 'Jack', hood: 'gingerbread', occasion: 'christmas' };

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
    expect(slugify('Mary Jane O.')).toBe('mary-jane-o');
    expect(slugify('Zoë  Ünal!!')).toBe('zoe-unal');
    expect(slugify('***')).toBe('friend');
    expect(isSlug('emily')).toBe(true);
    expect(isSlug('-emily')).toBe(false);
  });
  it('checks custom addresses', () => {
    expect(checkSlug('Emily Rose!')).toEqual({ slug: 'emily-rose' });
    expect(checkSlug('https://yulecities.netlify.app/~nan')).toEqual({ slug: 'nan' });
    expect(checkSlug('ok').error).toBeTruthy();
    expect(checkSlug('***').error).toBeTruthy();
    expect(checkSlug('Netlify').error).toBe('That address is reserved.');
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
      expect(b.title).toContain('Emily');
      const text = Object.values(b).flat().map((v) => (typeof v === 'string' ? v : `${v.label} ${v.blurb}`)).join(' ');
      expect(text).not.toMatch(/[\u2014{}]/);
    }
  });
  it('writes for every occasion', () => {
    for (const occasion of OCCASIONS) {
      const b = templateBlocks({ ...brief, occasion });
      expect(blocksSchema.safeParse(b).success).toBe(true);
      const text = Object.values(b).flat().map((v) => (typeof v === 'string' ? v : `${v.label} ${v.blurb}`)).join(' ');
      expect(text).not.toMatch(/[\u2014{}]/);
      expect(text).toContain('Emily');
    }
    const bday = [0, 1, 2, 3, 4, 5].map((salt) => templateBlocks({ ...brief, occasion: 'birthday' }, salt));
    expect(bday.some((b) => /birthday/i.test(`${b.title} ${b.marquee} ${b.welcome}`))).toBe(true);
  });
  it('says who is whose relation the right way round', () => {
    const b = templateBlocks(brief);
    expect(b.about.join(' ')).toContain("Jack's sister");
  });
  it('is repeatable and picks art from the neighborhood', () => {
    expect(templateBlocks(brief)).toEqual(templateBlocks(brief));
    expect(['icing', 'caramel', 'peppermint']).toContain(templateArt(brief).palette);
  });
});

describe('model line parser', () => {
  it('reads a design line and a template design is always valid', () => {
    const r = parseLine('{"key":"design","value":{"colors":{"bg":"#000000","pattern":"#111111","panel":"#222222","panelInk":"#eeeeee","ink":"#ffffff","head":"#ffcc00","link":"#88ccff","accent":"#ff0066","border":"#444444"},"motif":"stars","headFont":"impact","bodyFont":"courier","layout":"single","panel":"double","order":[],"extras":[]}}');
    expect(r && r.key === 'design' && r.design.layout).toBe('single');
    expect(parseLine('{"key":"design","value":{"colors":{}}}')).toBeNull();
    for (let salt = 0; salt < 6; salt++) {
      const d = templateDesign({ name: 'Ada', loves: ['chess', 'tea'], joke: 'Always wins', relation: 'sister', from: 'Mo', hood: 'aurora', occasion: 'birthday' }, salt);
      expect(d.order).toHaveLength(4 + d.extras.length);
    }
  });

  it('accepts valid blocks and rejects junk', () => {
    expect(parseLine('{"key":"title","value":"Emily\'s Page"}')).toEqual({ key: 'title', value: "Emily's Page" });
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
    expect(localCheck('Happy holidays Emily!!', 'guestbook').ok).toBe(true);
  });
});
