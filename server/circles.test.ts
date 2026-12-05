import { describe, expect, it } from 'vitest';
import { Circles, drawNames } from './circles.ts';
import { MemoryKV } from './kv.ts';
import { validSub } from './push.ts';
import { payService, payUrl, amountOf, currencyOf } from '../shared/pay.ts';
import { ics } from './ics.ts';

describe('drawing names', () => {
  it('never draws yourself or an excluded partner, and everyone gives and gets once', () => {
    const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
    for (let i = 0; i < 200; i++) {
      const d = drawNames(ids, [['a', 'b'], ['c', 'd']])!;
      expect(Object.keys(d).sort()).toEqual(ids);
      expect(new Set(Object.values(d)).size).toBe(ids.length);
      for (const [g, r] of Object.entries(d)) {
        expect(g).not.toBe(r);
        expect([g, r].sort().join()).not.toMatch(/^(a,b|c,d)$/);
      }
    }
  });

  it('says so when the rules leave nobody to draw', () => {
    expect(drawNames(['a', 'b', 'c'], [['a', 'b'], ['a', 'c']])).toBeNull();
  });
});

async function circle() {
  let now = 1_000_000;
  const pushes: string[] = [];
  const circles = new Circles({
    kv: new MemoryKV(),
    moderator: { check: async (t) => ({ ok: !/badword/.test(t), reason: 'nope' }) },
    notify: (topic, n) => pushes.push(`${topic} ${n.title}`),
    now: () => now,
  });
  const { id, token: org } = await circles.create({ name: 'Office Santa', budget: '$25', you: { name: 'Ana', avatar: 'cat', loves: ['tea'] } });
  const toks: Record<string, string> = { Ana: org };
  for (const n of ['Ben', 'Cal', 'Dee']) toks[n] = (await circles.join(id, { name: n, avatar: 'owl' })).token;
  return { circles, id, toks, pushes, tick: (ms: number) => (now += ms) };
}

describe('gift circles', () => {
  it('keeps the draw secret: each person sees only who they drew', async () => {
    const { circles, id, toks, tick, pushes } = await circle();
    await expect(circles.act(id, toks.Ben, { op: 'draw' })).rejects.toThrow('Only the organiser');
    const ids = Object.fromEntries(circles.get(id)!.members.map((m) => [m.name, m.id]));
    await circles.act(id, toks.Ana, { op: 'exclude', a: ids.Ana, b: ids.Ben });
    tick(1000);
    await circles.act(id, toks.Ana, { op: 'draw' });
    expect(pushes.filter((p) => p.includes('names are drawn'))).toHaveLength(4);
    await expect(circles.join(id, { name: 'Eve' })).rejects.toThrow('already drawn');

    const c = circles.get(id)!;
    for (const [name, tok] of Object.entries(toks)) {
      const v = circles.view(c, tok);
      expect(v.person).toBeDefined();
      expect(v.person!.name).not.toBe(name);
      expect(v.pairs).toBeUndefined();
      // Nothing in a member's view names anyone's santa.
      const santa = Object.entries(c.assignments!).find(([, r]) => r === v.you!.id)![0];
      const santaName = c.members.find((m) => m.id === santa)!.name;
      if (v.person!.name !== santaName) expect(JSON.stringify(v)).not.toContain(`"name":"${santaName}","avatar":"owl","loves"`);
    }
    expect(circles.view(c, toks.Ana).person!.name).not.toBe('Ben');
    expect(JSON.stringify(circles.view(c, null))).not.toContain('assignments');
  });

  it('relays questions without names, hides bought marks from the person, and reveals every pair', async () => {
    const { circles, id, toks, tick, pushes } = await circle();
    tick(1000);
    await circles.act(id, toks.Ana, { op: 'draw' });
    const c = circles.get(id)!;
    const person = circles.view(c, toks.Ana).person!;
    const personTok = Object.entries(toks).find(([n]) => n === person.name)![1];

    tick(1000);
    await circles.act(id, personTok, { op: 'wish-add', text: 'A good umbrella' });
    tick(4000);
    await circles.act(id, toks.Ana, { op: 'ask', text: 'Big or small umbrella?' });
    tick(3500);
    await circles.act(id, toks.Ana, { op: 'ask', text: 'Big or small umbrella?' });
    expect(circles.view(circles.get(id)!, toks.Ana).toPerson).toHaveLength(1);
    const theirs = circles.view(c, personTok);
    expect(theirs.toSanta![0]).toMatchObject({ from: 'santa', text: 'Big or small umbrella?' });
    expect(JSON.stringify(theirs.toSanta)).not.toContain('Ana');
    expect(pushes.some((p) => p.includes('asked you something'))).toBe(true);
    tick(4000);
    await circles.act(id, personTok, { op: 'answer', text: 'Big please!' });
    expect(circles.view(c, toks.Ana).toPerson!.map((m) => m.from)).toEqual(['santa', 'person']);

    const wishId = circles.view(c, toks.Ana).person!.wishes[0].id;
    tick(1000);
    await circles.act(id, toks.Ana, { op: 'bought', id: wishId, bought: true });
    expect(circles.view(c, toks.Ana).person!.wishes[0].bought).toBe(true);
    expect(JSON.stringify(circles.view(c, personTok).you)).not.toContain('bought');

    tick(1000);
    await circles.act(id, toks.Ana, { op: 'reveal-now' });
    const after = circles.view(c, personTok);
    expect(after.revealed).toBe(true);
    expect(after.pairs).toHaveLength(4);
    expect(after.pairs).toContainEqual({ giver: { name: 'Ana', avatar: 'cat' }, receiver: { name: person.name, avatar: 'owl' } });
    expect(pushes.filter((p) => p.includes('the reveal'))).toHaveLength(4);
  });

  it('streams each member their own view', async () => {
    const { circles, id, toks, tick } = await circle();
    const seen: string[] = [];
    const off = circles.subscribe(id, toks.Ben, (v) => seen.push(v.person?.name ?? '-'));
    tick(1000);
    await circles.act(id, toks.Ana, { op: 'draw' });
    off();
    expect(seen[0]).toBe('-');
    expect(seen.at(-1)).not.toBe('-');
    expect(seen.at(-1)).not.toBe('Ben');
  });
});

describe('payment links and push', () => {
  it('only accepts known payment services and fills the amount where it can', () => {
    expect(payService('paypal.me/annaj')).toEqual({ name: 'PayPal', link: 'https://paypal.me/annaj', prefills: true });
    expect(payUrl('https://paypal.me/annaj', 20, 'GBP')).toEqual({ url: 'https://paypal.me/annaj/20.00GBP', prefilled: true });
    expect(payUrl('https://monzo.me/annaj', 15, 'GBP').url).toBe('https://monzo.me/annaj/15.00');
    expect(payUrl('https://monzo.me/annaj', 15, 'USD')).toEqual({ url: 'https://monzo.me/annaj', prefilled: false });
    expect(payService('https://cash.app/$anna')!.link).toBe('https://cash.app/$anna');
    expect(payService('https://evil.example/paypal.me/x')).toBeNull();
    expect(payService('https://paypal.me.evil.example/x')).toBeNull();
    expect(payService('javascript:alert(1)')).toBeNull();
    expect(amountOf('£24.50')).toBe(24.5);
    expect(currencyOf('£24.50')).toBe('GBP');
  });

  it('only stores subscriptions from real push services', () => {
    const keys = { p256dh: 'BN', auth: 'x' };
    expect(validSub({ endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys })).not.toBeNull();
    expect(validSub({ endpoint: 'https://web.push.apple.com/abc', keys })).not.toBeNull();
    expect(validSub({ endpoint: 'http://169.254.169.254/latest', keys })).toBeNull();
    expect(validSub({ endpoint: 'https://example.com/x', keys })).toBeNull();
  });

  it('writes a calendar file', () => {
    const f = ics({ uid: 'x@y', start: '2026-12-25T09:00:00.000Z', title: 'Reveal, at last', url: 'https://yulecities.netlify.app/circle/abc' });
    expect(f).toContain('DTSTART:20261225T090000Z');
    expect(f).toContain('SUMMARY:Reveal\\, at last');
  });
});

describe('push delivery', () => {
  it('sends to every device on a topic and forgets dead ones', async () => {
    const { Push } = await import('./push.ts');
    const kv = new MemoryKV();
    const sent: string[] = [];
    const push = new Push(kv);
    await push.init({}, async (sub, payload) => {
      sent.push(`${sub.endpoint} ${JSON.parse(payload).title}`);
      return { gone: sub.endpoint.endsWith('dead') };
    });
    expect(push.publicKey.length).toBeGreaterThan(40);
    const keys = { p256dh: 'k', auth: 'a' };
    await push.subscribe('page:emily:maker', { endpoint: 'https://fcm.googleapis.com/fcm/send/live', keys });
    await push.subscribe('page:emily:maker', { endpoint: 'https://fcm.googleapis.com/fcm/send/dead', keys });
    expect(await push.deliver('page:emily:maker', { title: 'Emily opened it', body: 'x', url: '/' })).toBe(1);
    expect(sent).toHaveLength(2);
    expect(await push.deliver('page:emily:maker', { title: 'Again', body: 'x', url: '/' })).toBe(1);
    expect(sent).toHaveLength(3);
    // The keys survive a restart.
    const again = new Push(kv);
    await again.init({});
    expect(again.publicKey).toBe(push.publicKey);
  });
});
