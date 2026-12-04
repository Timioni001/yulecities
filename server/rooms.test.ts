import { describe, expect, it } from 'vitest';
import type { ServerMsg } from '../shared/types.ts';
import { MemoryKV } from './kv.ts';
import { Hub, type Sock } from './rooms.ts';
import { seedAndMigrate } from './seed.ts';
import { Store } from './store.ts';

function fakeSock() {
  const got: ServerMsg[] = [];
  const sock: Sock = { send: (d) => got.push(JSON.parse(d)), close: () => {} };
  return { sock, got, last: <T extends ServerMsg['t']>(t: T) => got.filter((m) => m.t === t).at(-1) as Extract<ServerMsg, { t: T }> | undefined };
}

async function setup() {
  let now = 1_000_000;
  const store = new Store(new MemoryKV());
  await seedAndMigrate(store);
  const hub = new Hub({ store, moderator: { check: async (t) => ({ ok: !/badword/.test(t), reason: 'nope' }) }, now: () => now });
  return { store, hub, tick: (ms: number) => (now += ms) };
}

const tick0 = () => new Promise((r) => setTimeout(r, 0));

describe('hub', () => {
  it('shows presence, counts hits once per person and relays guestbook entries', async () => {
    const { store, hub, tick } = await setup();
    const a = fakeSock();
    const b = fakeSock();
    const ca = hub.connect(a.sock, 'London');
    const cb = hub.connect(b.sock);
    const before = store.get('emily')!.hits;
    ca.onMessage(JSON.stringify({ t: 'enter', slug: 'emily', name: 'Jack', avatar: 'cat', clientId: 'A' }));
    await tick0();
    cb.onMessage(JSON.stringify({ t: 'enter', slug: 'emily', name: 'Sophie', avatar: 'owl', clientId: 'B' }));
    await tick0();
    expect(b.last('room')!.visitors.map((v) => v.name).sort()).toEqual(['Jack', 'Sophie']);
    expect(b.last('room')!.visitors.find((v) => v.name === 'Jack')!.city).toBe('London');
    expect(a.last('presence')!.joined!.name).toBe('Sophie');
    expect(store.get('emily')!.hits).toBe(before + 2);

    // A refresh within 10 minutes does not count.
    ca.onMessage(JSON.stringify({ t: 'enter', slug: 'emily', name: 'Jack', avatar: 'cat', clientId: 'A' }));
    await tick0();
    expect(store.get('emily')!.hits).toBe(before + 2);
    tick(11 * 60_000);
    ca.onMessage(JSON.stringify({ t: 'enter', slug: 'emily', name: 'Jack', avatar: 'cat', clientId: 'A' }));
    await tick0();
    expect(store.get('emily')!.hits).toBe(before + 3);

    cb.onMessage(JSON.stringify({ t: 'sign', text: 'Happy holidays Emily!' }));
    await tick0();
    await tick0();
    expect(a.last('guestbook')!.entry.text).toBe('Happy holidays Emily!');
    expect(b.last('signed')!.ok).toBe(true);
    expect((await store.guestbook('emily'))[0].text).toBe('Happy holidays Emily!');

    // Rate limit, then moderation.
    cb.onMessage(JSON.stringify({ t: 'sign', text: 'again' }));
    await tick0();
    expect(b.last('signed')!.ok).toBe(false);
    tick(9_000);
    cb.onMessage(JSON.stringify({ t: 'sign', text: 'badword here' }));
    await tick0();
    await tick0();
    expect(b.last('signed')).toEqual({ t: 'signed', ok: false, reason: 'nope' });

    // Snowballs only hit people in the same room.
    const target = b.last('room')!.you;
    ca.onMessage(JSON.stringify({ t: 'snowball', to: target }));
    await tick0();
    expect(b.last('snowball')).toMatchObject({ to: target, fromName: 'Jack' });

    cb.onClose();
    expect(a.last('presence')!.left).toBe(target);
  });

  it('keeps the guestbook closed on wrapped pages', async () => {
    const { store, hub } = await setup();
    const wrapped = store.all().find((p) => p.wrapped)!;
    const a = fakeSock();
    const c = hub.connect(a.sock);
    c.onMessage(JSON.stringify({ t: 'enter', slug: wrapped.slug, name: 'X', avatar: 'cat', clientId: 'A' }));
    await tick0();
    expect(a.last('room')!.guestbook).toEqual([]);
    c.onMessage(JSON.stringify({ t: 'sign', text: 'hello there' }));
    await tick0();
    expect(a.last('signed')!.ok).toBe(false);
  });

  it('seeds 21 pages with netlify pinned first', async () => {
    const { store } = await setup();
    expect(store.size).toBe(21);
    expect(store.ring()[0].slug).toBe('netlify');
    expect(store.all().filter((p) => p.wrapped)).toHaveLength(2);
  });
});
