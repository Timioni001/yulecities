// End to end over real HTTP, SSE and WebSockets, with the AI off.
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { createApp } from '../server/app.ts';
import { createGenerator } from '../server/generate.ts';
import { MemoryKV } from '../server/kv.ts';
import type { BuildEvent, Draft, ServerMsg } from '../shared/types.ts';

let base = '';
let wsUrl = '';
let app: Awaited<ReturnType<typeof createApp>>;
const kv = new MemoryKV();

beforeAll(async () => {
  const env = { YULE_DISABLE_AI: '1' };
  app = await createApp({ env, kv, generator: createGenerator({ env, log: () => {}, paceMs: 0 }), geo: () => ({ city: 'London' }), products: async (url) => ({ url, site: 'toys.example', title: 'Wooden train set', price: '$20.00' }) });
  await new Promise<void>((r) => app.server.listen(0, r));
  const port = (app.server.address() as AddressInfo).port;
  base = `http://127.0.0.1:${port}`;
  wsUrl = `ws://127.0.0.1:${port}/ws`;
});

afterAll(async () => {
  await app.shutdown();
  app.server.close();
});

function client() {
  const ws = new WebSocket(wsUrl);
  const msgs: ServerMsg[] = [];
  ws.on('message', (d) => msgs.push(JSON.parse(d.toString())));
  const until = async <T extends ServerMsg['t']>(t: T, pred: (m: Extract<ServerMsg, { t: T }>) => boolean = () => true) => {
    for (let i = 0; i < 200; i++) {
      const m = msgs.find((x) => x.t === t && pred(x as Extract<ServerMsg, { t: T }>));
      if (m) return m as Extract<ServerMsg, { t: T }>;
      await new Promise((r) => setTimeout(r, 10));
    }
    throw new Error(`timed out waiting for ${t}`);
  };
  return { ws, msgs, until, open: new Promise((r) => ws.on('open', r)) };
}

describe('yulecities server', () => {
  it('serves the seeded ring', async () => {
    const r = await (await fetch(`${base}/api/ring`)).json();
    expect(r.ring.length).toBe(21);
    expect(r.ring[0].slug).toBe('netlify');
  });

  it('builds, wraps, hides contents, opens and goes live', async () => {
    const brief = { name: 'Zoë', loves: ['plants', 'mince pies'], joke: 'always late', relation: 'my sister', from: 'Jack', hood: 'gingerbread', occasion: 'birthday' };
    const res = await fetch(`${base}/api/build`, { method: 'POST', body: JSON.stringify(brief) });
    expect(res.headers.get('content-type')).toContain('text/event-stream');
    const text = await res.text();
    const events = text
      .split('\n\n')
      .filter((l) => l.startsWith('data: '))
      .map((l) => JSON.parse(l.slice(6)) as BuildEvent);
    expect(events.filter((e) => e.type === 'block').map((e) => (e as { key: string }).key)[0]).toBe('title');
    const done = events.find((e) => e.type === 'done') as Extract<BuildEvent, { type: 'done' }>;
    expect(done.source).toBe('template');

    const draft: Draft = { brief: brief as Draft['brief'], blocks: done.blocks, palette: done.palette, stamps: done.stamps, tune: 'jingle-pop', hiddenNote: 'Love you, sis', opensAt: null };
    const created = await (await fetch(`${base}/api/pages`, { method: 'POST', body: JSON.stringify(draft) })).json();
    expect(created.slug).toBe('zoe');

    // Strangers see the box, never the contents or the note.
    const view = await (await fetch(`${base}/api/pages/zoe`)).json();
    expect(view.page.wrapped).toBe(true);
    expect(JSON.stringify(view)).not.toContain('Love you');
    expect(JSON.stringify(view)).not.toContain(done.blocks.welcome.slice(0, 20));

    // A stranger watches the box while the recipient opens it.
    const watcher = client();
    await watcher.open;
    watcher.ws.send(JSON.stringify({ t: 'enter', slug: 'zoe', name: 'Sophie', avatar: 'owl', clientId: 'K' }));
    const room = await watcher.until('room');
    expect(room.hits).toBe(1);

    const bad = await fetch(`${base}/api/pages/zoe/open`, { method: 'POST', body: JSON.stringify({ key: 'nope' }) });
    expect(bad.status).toBe(403);
    const opened = await (await fetch(`${base}/api/pages/zoe/open`, { method: 'POST', body: JSON.stringify({ key: created.giftKey }) })).json();
    expect(opened.hiddenNote).toBe('Love you, sis');
    expect(opened.page.wrapped).toBe(false);
    await watcher.until('unwrapped');

    // The owner signs their own guestbook; the watcher sees it live.
    const owner = client();
    await owner.open;
    owner.ws.send(JSON.stringify({ t: 'enter', slug: 'zoe', name: 'ignored', avatar: 'cat', clientId: 'Z', ownerToken: opened.ownerToken }));
    const join = await watcher.until('presence', (m) => !!m.joined);
    expect(join.joined).toMatchObject({ name: 'Zoë', owner: true, city: 'London' });
    watcher.ws.send(JSON.stringify({ t: 'enter', slug: 'zoe', name: 'Sophie', avatar: 'owl', clientId: 'K' }));
    await new Promise((r) => setTimeout(r, 30));
    owner.ws.send(JSON.stringify({ t: 'sign', text: 'Thank you Jack!!' }));
    const entry = await watcher.until('guestbook');
    expect(entry.entry).toMatchObject({ name: 'Zoë', owner: true, text: 'Thank you Jack!!' });

    // Only the owner can change the tune.
    const no = await fetch(`${base}/api/pages/zoe/tune`, { method: 'POST', body: JSON.stringify({ token: 'x', tune: 'aurora' }) });
    expect(no.status).toBe(403);
    const yes = await fetch(`${base}/api/pages/zoe/tune`, { method: 'POST', body: JSON.stringify({ token: opened.ownerToken, tune: 'aurora' }) });
    expect(yes.status).toBe(200);

    // Ring traffic reaches every socket.
    const ring = await watcher.until('ring', (m) => (m.live.zoe ?? 0) >= 2);
    expect(ring.surfers).toBeGreaterThanOrEqual(2);

    watcher.ws.close();
    owner.ws.close();
  }, 15_000);

  it('survives a restart: pages and guestbooks come back from storage', async () => {
    await app.store.flushHits();
    const again = await createApp({ env: { YULE_DISABLE_AI: '1' }, kv });
    const p = again.store.get('zoe');
    expect(p?.wrapped).toBe(false);
    expect(p?.tune).toBe('aurora');
    expect((await again.store.guestbook('zoe'))[0].text).toBe('Thank you Jack!!');
    expect(again.store.size).toBe(22);
    await again.shutdown();
  });

  it('lets the giver claim an address, then manage, edit and delete the page', async () => {
    const taken = await (await fetch(`${base}/api/slug?name=emily`)).json();
    expect(taken).toMatchObject({ slug: 'emily', available: false });
    const reserved = await (await fetch(`${base}/api/slug?name=console`)).json();
    expect(reserved.available).toBe(false);
    const free = await (await fetch(`${base}/api/slug?name=${encodeURIComponent('Nan & Grandad')}`)).json();
    expect(free).toMatchObject({ slug: 'nan-grandad', available: true });

    const brief = { name: 'Nan', loves: ['bingo', 'trifle'], joke: '', relation: 'my nan', from: 'Jack', hood: 'fireplace', occasion: 'thanks' };
    const draft = { brief, blocks: { title: 'Nan HQ', marquee: 'hi', welcome: 'Welcome to Nan HQ.', about: ['a'], top5: ['t'], coolLinks: [{ label: 'l', blurb: 'b' }], guestbookPrompt: 'Sign!' }, palette: 'ember', stamps: [], tune: 'snowfall', hiddenNote: 'Secret thanks', opensAt: null, slug: 'Nan & Grandad' };
    const made = await (await fetch(`${base}/api/pages`, { method: 'POST', body: JSON.stringify(draft) })).json();
    expect(made.slug).toBe('nan-grandad');
    expect(made.editKey).toBeTruthy();
    expect((await fetch(`${base}/api/pages`, { method: 'POST', body: JSON.stringify(draft) })).status).toBe(409);

    // The public view never carries the edit key or brief.
    const pub = await (await fetch(`${base}/api/pages/nan-grandad`)).json();
    expect(JSON.stringify(pub)).not.toContain(made.editKey);
    expect(pub.page.occasion).toBe('thanks');

    expect((await fetch(`${base}/api/manage/nan-grandad?key=nope`)).status).toBe(403);
    const mv = await (await fetch(`${base}/api/manage/nan-grandad?key=${made.editKey}`)).json();
    expect(mv).toMatchObject({ role: 'maker', wrapped: true, canEdit: true, canDelete: true, giftKey: made.giftKey, guestbook: 0 });
    expect(mv.draft.hiddenNote).toBe('Secret thanks');

    const edit = await fetch(`${base}/api/manage/nan-grandad`, { method: 'PUT', body: JSON.stringify({ key: made.editKey, draft: { ...mv.draft, blocks: { ...mv.draft.blocks, title: 'Nan Is The Best' } } }) });
    expect(edit.status).toBe(200);
    expect(app.store.get('nan-grandad')?.blocks.title).toBe('Nan Is The Best');

    // Once opened, the giver can no longer edit or delete; the owner can delete.
    const opened = await (await fetch(`${base}/api/pages/nan-grandad/open`, { method: 'POST', body: JSON.stringify({ key: made.giftKey }) })).json();
    const after = await (await fetch(`${base}/api/manage/nan-grandad?key=${made.editKey}`)).json();
    expect(after).toMatchObject({ canEdit: false, canDelete: false });
    expect(after.giftKey).toBeUndefined();
    expect((await fetch(`${base}/api/manage/nan-grandad?key=${made.editKey}`, { method: 'DELETE' })).status).toBe(409);
    const ownerView = await (await fetch(`${base}/api/manage/nan-grandad?key=${opened.ownerToken}`)).json();
    expect(ownerView).toMatchObject({ role: 'owner', canDelete: true });
    expect((await fetch(`${base}/api/manage/nan-grandad?key=${opened.ownerToken}`, { method: 'DELETE' })).status).toBe(200);
    expect((await fetch(`${base}/api/pages/nan-grandad`)).status).toBe(404);
  });

  it('swaps the first seed list for the English one, keeping pages people made', async () => {
    const old = new MemoryKV();
    const legacy = await createApp({ env: { YULE_DISABLE_AI: '1' }, kv: old, seed: false });
    const d = (name: string, from: string): Draft => ({
      brief: { name, loves: ['x'], joke: '', relation: '', from, hood: 'tinsel', occasion: 'christmas' },
      blocks: { title: 't', marquee: 'm', welcome: 'w', about: ['a'], top5: ['t'], coolLinks: [{ label: 'l', blurb: 'b' }], guestbookPrompt: 'g' },
      palette: 'disco', stamps: [], tune: 'jingle-pop', hiddenNote: '', opensAt: null,
    });
    await legacy.store.create(d('Ada', 'Tunde'), { slug: 'ada' });
    await legacy.store.create(d('Ada', 'Tunde'), { slug: 'ada-2' });
    await legacy.store.create(d('Mo', 'Chidi'), { slug: 'mo' });
    await legacy.store.create(d('Kemi', 'Real Friend'), { slug: 'kemi' });
    await legacy.shutdown();
    const next = await createApp({ env: { YULE_DISABLE_AI: '1' }, kv: old });
    expect(next.store.get('ada')).toBeUndefined();
    expect(next.store.get('ada-2')).toBeUndefined();
    expect(next.store.get('mo')).toBeUndefined();
    expect(next.store.get('kemi')?.from).toBe('Real Friend');
    expect(next.store.get('emily')?.from).toBe('Jack');
    expect(next.store.get('emily')?.wishlist?.length).toBe(4);
    expect(next.store.size).toBe(21);
    await next.shutdown();
  });

  it('runs the secret wishlist: live claims, no double claims, hidden until the reveal', async () => {
    const page = await app.store.create(
      {
        brief: { name: 'Isla', loves: ['records'], joke: '', relation: '', from: 'Henry', hood: 'aurora', occasion: 'christmas' },
        blocks: { title: 't', marquee: 'm', welcome: 'w', about: ['a'], top5: ['t'], coolLinks: [{ label: 'l', blurb: 'b' }], guestbookPrompt: 'g' },
        palette: 'borealis', stamps: [], tune: 'aurora', hiddenNote: '', opensAt: null,
      },
      { slug: 'isla', wrapped: false, ownerToken: 'owner-isla' },
    );
    const owner = client();
    const amy = client();
    const sam = client();
    await Promise.all([owner.open, amy.open, sam.open]);
    owner.ws.send(JSON.stringify({ t: 'enter', slug: page.slug, name: 'x', avatar: 'cat', clientId: 'O', ownerToken: 'owner-isla' }));
    amy.ws.send(JSON.stringify({ t: 'enter', slug: page.slug, name: 'Amy', avatar: 'owl', clientId: 'A' }));
    sam.ws.send(JSON.stringify({ t: 'enter', slug: page.slug, name: 'Sam', avatar: 'elf', clientId: 'S' }));
    await Promise.all([owner.until('wishlist'), amy.until('wishlist'), sam.until('wishlist')]);

    // Only the owner can add wishes.
    amy.ws.send(JSON.stringify({ t: 'wish', op: 'add', text: 'A record player' }));
    expect((await amy.until('wished')).ok).toBe(false);
    owner.ws.send(JSON.stringify({ t: 'wish', op: 'add', text: 'A record player' }));
    const added = await sam.until('wishlist', (m) => m.list.wishes.length === 1);
    const id = added.list.wishes[0].id;

    // A pasted shop link becomes a product card; the link is fine, the words are still checked.
    await new Promise((r) => setTimeout(r, 650));
    owner.ws.send(JSON.stringify({ t: 'wish', op: 'add', text: 'https://toys.example/train?id=4' }));
    const linked = await sam.until('wishlist', (m) => m.list.wishes.length === 2);
    expect(linked.list.wishes[1]).toMatchObject({ text: 'Wooden train set', product: { url: 'https://toys.example/train?id=4', site: 'toys.example', price: '$20.00' } });

    // Amy claims first; Sam is too slow; the owner sees it claimed but not by whom.
    await new Promise((r) => setTimeout(r, 650));
    amy.ws.send(JSON.stringify({ t: 'wish', op: 'claim', id }));
    await amy.until('wishlist', (m) => m.list.wishes[0]?.mine === true);
    await new Promise((r) => setTimeout(r, 650));
    sam.ws.send(JSON.stringify({ t: 'wish', op: 'claim', id }));
    expect(await sam.until('wished', (m) => !m.ok)).toMatchObject({ reason: 'Too slow! Someone just claimed it.' });
    const ownerView = await owner.until('wishlist', (m) => m.list.wishes[0]?.claimed === true);
    expect(ownerView.list.wishes[0]).toMatchObject({ claimed: true, mine: false });
    expect(ownerView.list.wishes[0].by).toBeUndefined();
    expect(JSON.stringify(owner.msgs.filter((m) => m.t === 'wishlist'))).not.toContain('Amy');

    // Sam starts a group gift on the train; Amy chips in. The owner sees only "claimed".
    const trainId = linked.list.wishes[1].id;
    await new Promise((r) => setTimeout(r, 650));
    sam.msgs.length = 0;
    sam.ws.send(JSON.stringify({ t: 'wish', op: 'group', id: trainId, target: 60, currency: 'GBP', payLink: 'https://evil.example/pay' }));
    expect((await sam.until('wished', (m) => !m.ok)).reason).toContain('PayPal');
    await new Promise((r) => setTimeout(r, 650));
    sam.ws.send(JSON.stringify({ t: 'wish', op: 'group', id: trainId, target: 60, currency: 'GBP', payLink: 'paypal.me/samsmith' }));
    await amy.until('wishlist', (m) => !!m.list.wishes[1]?.pot);
    amy.ws.send(JSON.stringify({ t: 'wish', op: 'chip', id: trainId, amount: 20 }));
    const pot = await sam.until('wishlist', (m) => m.list.wishes[1]?.pot?.raised === 20);
    expect(pot.list.wishes[1].pot).toMatchObject({ target: 60, currency: 'GBP', count: 1, payLink: 'https://paypal.me/samsmith', payName: 'PayPal', organiser: true });
    const ownerPot = await owner.until('wishlist', (m) => m.list.wishes[1]?.claimed === true);
    expect(ownerPot.list.wishes[1].pot).toBeUndefined();
    expect(JSON.stringify(owner.msgs.filter((m) => m.t === 'wishlist'))).not.toContain('paypal');

    // The owner cannot remove a claimed wish (that would give the claimer away) or claim their own.
    await new Promise((r) => setTimeout(r, 650));
    owner.ws.send(JSON.stringify({ t: 'wish', op: 'remove', id }));
    expect((await owner.until('wished', (m) => !m.ok)).ok).toBe(false);

    // The public page view never carries the wishlist.
    const pub = await (await fetch(`${base}/api/pages/isla`)).json();
    expect(JSON.stringify(pub)).not.toContain('record player');

    // Reveal now: everyone learns who is getting what, live.
    await new Promise((r) => setTimeout(r, 650));
    owner.msgs.length = 0;
    owner.ws.send(JSON.stringify({ t: 'wish', op: 'reveal', at: new Date(Date.now() - 1000).toISOString() }));
    await owner.until('revealed');
    const after = await sam.until('wishlist', (m) => m.list.revealed);
    expect(after.list.wishes[0].by).toEqual({ name: 'Amy', avatar: 'owl' });
    expect(after.list.wishes[1].chippers).toEqual([{ name: 'Amy', avatar: 'owl' }]);
    owner.ws.close();
    amy.ws.close();
    sam.ws.close();
  });

  it('upgrades a seeded store without deleting anything, and refills missing samples', async () => {
    const kv2 = new MemoryKV();
    const first = await createApp({ env: { YULE_DISABLE_AI: '1' }, kv: kv2 });
    await first.store.remove('emily');
    await first.store.remove('poppy');
    for (const p of first.store.all()) if (p.seeded) await first.store.save({ ...p, seeded: 2, wishlist: undefined });
    const before = first.store.size;
    await first.shutdown();
    // Pretend this store was made by an older seed version.
    await kv2.set('meta/seed', 2);
    const next = await createApp({ env: { YULE_DISABLE_AI: '1' }, kv: kv2 });
    expect(before).toBe(19);
    expect(next.store.size).toBe(21);
    expect(next.store.get('grandma-rose')?.wishlist?.length).toBe(3);
    expect(next.store.get('chloe')?.seeded).toBe(2);
    expect(next.store.get('emily')).toBeDefined();
    await next.shutdown();
  });

  it('removes only the exact QA leftovers from Dec 4', async () => {
    const kv3 = new MemoryKV();
    const first = await createApp({ env: { YULE_DISABLE_AI: '1' }, kv: kv3 });
    const isla = (title: string): Draft => ({
      brief: { name: 'Isla', loves: ['jazz'], joke: '', relation: '', from: 'Henry', hood: 'aurora', occasion: 'christmas' },
      blocks: { title, marquee: 'm', welcome: 'w', about: ['a'], top5: ['t'], coolLinks: [{ label: 'l', blurb: 'b' }], guestbookPrompt: 'g' },
      palette: 'borealis', stamps: [], tune: 'aurora', hiddenNote: '', opensAt: null,
    });
    await first.store.create(isla("Isla's Jazz Corner"), { slug: 'isla-390-928', wrapped: false });
    await first.store.create(isla('A real page for Isla'), { slug: 'isla-1440-12', wrapped: false });
    const emily = first.store.get('emily')!;
    const open = emily.wishlist!.find((w) => !w.claim)!;
    open.claim = { clientId: 'abc123', name: 'Amy', avatar: 'owl', at: new Date().toISOString() };
    await first.store.save(emily);
    await first.shutdown();
    await kv3.set('meta/seed', 4);
    const next = await createApp({ env: { YULE_DISABLE_AI: '1' }, kv: kv3 });
    expect(next.store.get('isla-390-928')).toBeUndefined();
    expect(next.store.get('isla-1440-12')).toBeDefined();
    expect(next.store.get('emily')!.wishlist!.filter((w) => w.claim).length).toBe(2);
    await next.shutdown();
  });

  it('reports live proof without leaking names, keys or wishes', async () => {
    const proof = await (await fetch(`${base}/api/proof`)).json();
    expect(proof.persistence).toBe('memory');
    expect(proof.pages).toBe(app.store.size);
    expect(proof.counters.wsConnections).toBeGreaterThan(0);
    expect(proof.counters.sseStreams).toBeGreaterThan(0);
    expect(proof.counters.blobWrites).toBeGreaterThan(0);
    expect(proof.counters.wishesClaimed).toBeGreaterThan(0);
    const types = proof.events.map((e: { type: string }) => e.type);
    expect(types).toEqual(expect.arrayContaining(['join', 'claim', 'reveal', 'unwrap', 'wrap', 'build']));
    const text = JSON.stringify(proof);
    expect(text).not.toContain('Amy');
    expect(text).not.toContain('record player');
    expect(text).not.toContain('owner-isla');
    expect(text).not.toContain('Love you');
  });

  it('rejects bad input and moderates pages', async () => {
    expect((await fetch(`${base}/api/build`, { method: 'POST', body: JSON.stringify({ name: '' }) })).status).toBe(400);
    expect((await fetch(`${base}/api/pages/nobody`)).status).toBe(404);
    const draft = {
      brief: { name: 'Rude', loves: ['x'], joke: '', relation: '', from: '', hood: 'tinsel' },
      blocks: { title: 'shit page', marquee: 'm', welcome: 'w', about: ['a'], top5: ['t'], coolLinks: [{ label: 'l', blurb: 'b' }], guestbookPrompt: 'g' },
      palette: 'disco', stamps: [], tune: 'jingle-pop', hiddenNote: '', opensAt: null,
    };
    expect((await fetch(`${base}/api/pages`, { method: 'POST', body: JSON.stringify(draft) })).status).toBe(422);
  });

  it('keeps healthy sockets open across heartbeats', async () => {
    const hb = await createApp({ env: { YULE_DISABLE_AI: '1' }, kv: new MemoryKV(), heartbeatMs: 60 });
    await new Promise<void>((r) => hb.server.listen(0, r));
    const port = (hb.server.address() as AddressInfo).port;
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    let closed = false;
    ws.on('close', () => (closed = true));
    await new Promise((r) => ws.on('open', r));
    await new Promise((r) => setTimeout(r, 400));
    expect(closed).toBe(false);
    expect(ws.readyState).toBe(WebSocket.OPEN);
    ws.close();
    await hb.shutdown();
    hb.server.close();
  });
});
