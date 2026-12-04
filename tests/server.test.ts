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
  app = await createApp({ env, kv, generator: createGenerator({ env, log: () => {}, paceMs: 0 }), geo: () => ({ city: 'Lagos' }) });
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
    const brief = { name: 'Zoë', loves: ['plants', 'suya'], joke: 'always late', relation: 'my sister', from: 'Tunde', hood: 'gingerbread' };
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
    watcher.ws.send(JSON.stringify({ t: 'enter', slug: 'zoe', name: 'Kemi', avatar: 'owl', clientId: 'K' }));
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
    expect(join.joined).toMatchObject({ name: 'Zoë', owner: true, city: 'Lagos' });
    watcher.ws.send(JSON.stringify({ t: 'enter', slug: 'zoe', name: 'Kemi', avatar: 'owl', clientId: 'K' }));
    await new Promise((r) => setTimeout(r, 30));
    owner.ws.send(JSON.stringify({ t: 'sign', text: 'Thank you Tunde!!' }));
    const entry = await watcher.until('guestbook');
    expect(entry.entry).toMatchObject({ name: 'Zoë', owner: true, text: 'Thank you Tunde!!' });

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
    expect((await again.store.guestbook('zoe'))[0].text).toBe('Thank you Tunde!!');
    expect(again.store.size).toBe(22);
    await again.shutdown();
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
});
