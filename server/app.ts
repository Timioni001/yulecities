// The HTTP + WebSocket app. netlify/server/index.ts exports it for Netlify
// Server, and scripts/dev-server.ts listens on a local port with it.

import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { WebSocketServer } from 'ws';
import { TUNES, type Tune } from '../shared/hoods.ts';
import { neighbors } from '../shared/ring.ts';
import { occasionOf } from '../shared/occasions.ts';
import { BLOCK_ORDER, type BlockKey, type BuildEvent, type Draft, type ManageView, type Page, type ProofView } from '../shared/types.ts';
import { designText } from '../shared/design.ts';
import { blocksSchema, briefSchema, cleanText, draftSchema } from '../shared/validate.ts';
import { createGenerator, type Generator } from './generate.ts';
import { createKV, type KV } from './kv.ts';
import { Proof } from './proof.ts';
import { createModerator, type Moderator } from './moderate.ts';
import { Hub } from './rooms.ts';
import { lookupProduct, type ProductLookup } from './product.ts';
import { CircleError, Circles } from './circles.ts';
import { Push, validSub, type Sender } from './push.ts';
import { ics } from './ics.ts';
import { seedAndMigrate } from './seed.ts';
import { Store } from './store.ts';
import { checkSlug, isSlug } from './util.ts';

export interface AppOptions {
  env?: Record<string, string | undefined>;
  kv?: KV;
  generator?: Generator;
  moderator?: Moderator;
  seed?: boolean;
  /** Reads the visitor's city for a request, when the platform knows it. */
  geo?: (req: IncomingMessage) => { city?: string; ip?: string };
  /** What Netlify's request context says about the current request, for /proof. */
  context?: () => ProofView['request'];
  /** How often to ping sockets and drop the ones that stopped answering. */
  heartbeatMs?: number;
  /** Reads shop links on wishes. Tests pass a fake. */
  products?: ProductLookup;
  /** Push sender for tests. */
  pushSender?: Sender;
}

const BODY_MAX = 24_000;
const BUILDS_PER_MIN = 6;

class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

function sendIcs(res: ServerResponse, name: string, body: string): void {
  res.writeHead(200, { 'content-type': 'text/calendar; charset=utf-8', 'content-disposition': `attachment; filename="${name}"`, 'cache-control': 'no-store' });
  res.end(body);
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > BODY_MAX) throw new HttpError(413, 'That is too much text.');
    chunks.push(chunk as Buffer);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
  } catch {
    throw new HttpError(400, 'Bad JSON');
  }
}

export async function createApp(o: AppOptions = {}) {
  const env = o.env ?? process.env;
  const log = (m: string) => console.log(`[yule] ${m}`);
  const proof = new Proof();
  const rawKv = o.kv ?? (await createKV(log));
  // Count every Netlify Blobs read and write for the /proof page.
  const kv: KV = {
    kind: rawKv.kind,
    get: <T,>(key: string) => {
      proof.count('blobReads');
      return rawKv.get<T>(key);
    },
    set: (key, value) => {
      proof.count('blobWrites');
      return rawKv.set(key, value);
    },
    delete: (key) => {
      proof.count('blobWrites');
      return rawKv.delete(key);
    },
  };
  const store = new Store(kv, log);
  await store.load();
  if (o.seed !== false) {
    const made = await seedAndMigrate(store);
    if (made) log(`seeded ${made} pages`);
  }
  const generator = o.generator ?? createGenerator({ env, log });
  const moderator = o.moderator ?? createModerator(env, log);
  log(`generator: ${generator.ai ? `claude (${env.YULE_MODEL || 'claude-sonnet-5-5'})` : 'templates only'}`);
  const origin = (env.URL || 'https://yulecities.netlify.app').replace(/\/$/, '');
  const push = new Push(kv, log, proof);
  await push.init(env, o.pushSender);
  const products = o.products ?? lookupProduct;
  const hub = new Hub({ store, moderator, log, proof, products, notify: push.notify, origin });
  hub.start();
  const circles = new Circles({ kv, moderator, products, proof, notify: push.notify, log, origin });
  await circles.load();
  log(`circles: ${circles.size}`);
  const circleTimer = setInterval(() => circles.tick(), 2_000);
  circleTimer.unref?.();
  const geo = o.geo ?? ((): { city?: string; ip?: string } => ({}));

  const buildLog = new Map<string, number[]>();
  const allowBuild = (ip: string) => {
    const t = Date.now();
    const list = (buildLog.get(ip) ?? []).filter((x) => t - x < 60_000);
    if (list.length >= BUILDS_PER_MIN) return false;
    list.push(t);
    buildLog.set(ip, list);
    if (buildLog.size > 5000) buildLog.clear();
    return true;
  };

  const json = (res: ServerResponse, status: number, body: unknown) => {
    res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    res.end(JSON.stringify(body));
  };

  const pageText = (d: Draft) => {
    const b = d.blocks;
    return [d.brief.name, d.brief.from, b.title, b.marquee, b.welcome, ...b.about, ...b.top5, ...b.coolLinks.flatMap((l) => [l.label, l.blurb]), b.guestbookPrompt, d.hiddenNote, ...designText(d.design)].join('\n');
  };

  const manageView = async (page: Page, role: 'maker' | 'owner'): Promise<ManageView> => {
    const maker = role === 'maker';
    return {
      role,
      slug: page.slug,
      name: page.name,
      from: page.from,
      occasion: occasionOf(page.occasion),
      neighborhood: page.neighborhood,
      palette: page.palette,
      stamps: page.stamps,
      title: page.blocks.title,
      wrapped: page.wrapped,
      opensAt: page.opensAt,
      createdAt: page.createdAt,
      openedAt: page.openedAt,
      hits: page.hits,
      guestbook: (await store.guestbook(page.slug)).length,
      live: hub.live()[page.slug] ?? 0,
      wishes: page.wishlist?.length ?? 0,
      wishesClaimed: page.wishlist?.filter((w) => w.claim).length ?? 0,
      giftKey: maker && page.wrapped ? page.giftKey : undefined,
      draft:
        maker && page.wrapped && page.brief
          ? { brief: page.brief, blocks: page.blocks, palette: page.palette, stamps: page.stamps, tune: page.tune, hiddenNote: page.hiddenNote, opensAt: page.opensAt, design: page.design }
          : undefined,
      canEdit: maker && page.wrapped && !!page.brief,
      canDelete: role === 'owner' || page.wrapped,
    };
  };

  /** Finds a page and who is asking: the maker (editKey) or the owner (ownerToken). */
  const authed = (slug: string, key: unknown) => {
    const page = store.get(slug);
    if (!page) throw new HttpError(404, 'No page lives at that address yet.');
    const role = store.role(slug, typeof key === 'string' ? key : undefined);
    if (!role) throw new HttpError(403, 'That manage link does not match this page.');
    return { page, role };
  };

  const handle = async (req: IncomingMessage, res: ServerResponse) => {
    const url = new URL(req.url ?? '/', 'http://local');
    const path = url.pathname;
    const method = req.method ?? 'GET';

    if (method === 'GET' && path === '/api/health') {
      return json(res, 200, { ok: true, pages: store.size, surfers: hub.surfers, ai: generator.ai, persistence: kv.kind });
    }

    if (method === 'GET' && path === '/api/proof') {
      const view: ProofView = {
        now: new Date().toISOString(),
        bootedAt: new Date(proof.bootedAt).toISOString(),
        startedAt: proof.startedAt ? new Date(proof.startedAt).toISOString() : null,
        lastHealthAt: proof.lastHealthAt ? new Date(proof.lastHealthAt).toISOString() : null,
        node: process.version,
        persistence: kv.kind,
        ai: generator.ai,
        pages: store.size,
        sockets: hub.surfers,
        rooms: hub.roomCount,
        circles: circles.size,
        circleStreams: circles.streamCount,
        counters: { ...proof.counters },
        events: proof.recent(),
        request: o.context?.() ?? {},
      };
      return json(res, 200, view);
    }

    if (method === 'GET' && path === '/api/ring') {
      return json(res, 200, { ring: store.ring(), surfers: hub.surfers, live: hub.live() });
    }

    if (method === 'GET' && path === '/api/slug') {
      const c = checkSlug(url.searchParams.get('name') ?? '');
      if (c.error) return json(res, 200, { slug: c.slug, available: false, reason: c.error });
      const available = store.free(c.slug);
      return json(res, 200, { slug: c.slug, available, reason: available ? undefined : 'Someone already lives there.' });
    }

    let m = path.match(/^\/api\/pages\/([a-z0-9-]{1,24})$/);
    if (method === 'GET' && m) {
      const page = isSlug(m[1]) ? store.get(m[1]) : undefined;
      if (!page) throw new HttpError(404, 'No page lives at that address yet.');
      const ring = store.ring();
      const owner = store.isOwner(page.slug, url.searchParams.get('token') ?? undefined);
      return json(res, 200, {
        page: store.view(page),
        owner,
        hiddenNote: owner ? page.hiddenNote : undefined,
        ring: { ...neighbors(ring, page.slug), size: ring.length, index: ring.findIndex((r) => r.slug === page.slug) },
      });
    }

    if (method === 'POST' && path === '/api/build') {
      const brief = briefSchema.safeParse(await readJson(req));
      if (!brief.success) throw new HttpError(400, brief.error.issues[0]?.message ?? 'Check the form');
      const ip = geo(req).ip ?? req.socket.remoteAddress ?? 'local';
      if (!allowBuild(ip)) throw new HttpError(429, 'Lots of pages at once! Wait a minute and try again.');
      res.writeHead(200, {
        'content-type': 'text/event-stream; charset=utf-8',
        'cache-control': 'no-store',
        'x-accel-buffering': 'no',
        connection: 'keep-alive',
      });
      res.write(': building\n\n');
      proof.count('sseStreams');
      proof.record('build', null);
      const ctrl = new AbortController();
      res.on('close', () => ctrl.abort());
      const emit = (e: BuildEvent) => {
        if (!res.writableEnded) {
          res.write(`data: ${JSON.stringify(e)}\n\n`);
          proof.count('sseEvents');
        }
      };
      try {
        await generator.stream(brief.data, emit, ctrl.signal);
      } catch (err) {
        emit({ type: 'error', message: 'The modem hung up. Try again.' });
        log(`build: ${String(err)}`);
      }
      res.end();
      return;
    }

    if (method === 'POST' && path === '/api/regen') {
      const body = (await readJson(req)) as { brief?: unknown; key?: unknown; blocks?: unknown; salt?: unknown };
      const brief = briefSchema.safeParse(body.brief);
      const blocks = blocksSchema.safeParse(body.blocks);
      const key = body.key as BlockKey | 'design';
      if (!brief.success || !blocks.success || (key !== 'design' && !BLOCK_ORDER.includes(key))) throw new HttpError(400, 'Check the page');
      const salt = typeof body.salt === 'number' ? body.salt : Math.floor(Math.random() * 1e6);
      if (key === 'design') return json(res, 200, { value: await generator.regenDesign(brief.data, blocks.data, salt) });
      return json(res, 200, { value: await generator.regen(brief.data, key, blocks.data, salt) });
    }

    if (method === 'POST' && path === '/api/pages') {
      const draft = draftSchema.safeParse(await readJson(req));
      if (!draft.success) throw new HttpError(400, draft.error.issues[0]?.message ?? 'Check the page');
      let slug: string | undefined;
      if (draft.data.slug) {
        const c = checkSlug(draft.data.slug);
        if (c.error) throw new HttpError(400, c.error);
        if (!store.free(c.slug)) throw new HttpError(409, 'Someone already lives at that address. Try another.');
        slug = c.slug;
      }
      const verdict = await moderator.check(pageText(draft.data), 'page');
      if (!verdict.ok) throw new HttpError(422, verdict.reason ?? 'Some of that text did not pass the check.');
      if (slug && !store.free(slug)) throw new HttpError(409, 'Someone already lives at that address. Try another.');
      const page = await store.create({ ...draft.data, slug });
      log(`wrapped /~${page.slug}`);
      proof.record('wrap', page.slug);
      return json(res, 201, { slug: page.slug, giftKey: page.giftKey, editKey: page.editKey });
    }

    m = path.match(/^\/api\/manage\/([a-z0-9-]{1,24})$/);
    if (m && method === 'GET') {
      const { page, role } = authed(m[1], url.searchParams.get('key'));
      return json(res, 200, await manageView(page, role));
    }
    if (m && method === 'PUT') {
      const body = (await readJson(req)) as { key?: unknown; draft?: unknown };
      const { page, role } = authed(m[1], body.key);
      if (role !== 'maker' || !page.wrapped) throw new HttpError(409, 'This page is already open. It belongs to them now.');
      const draft = draftSchema.safeParse(body.draft);
      if (!draft.success) throw new HttpError(400, draft.error.issues[0]?.message ?? 'Check the page');
      const verdict = await moderator.check(pageText(draft.data), 'page');
      if (!verdict.ok) throw new HttpError(422, verdict.reason ?? 'Some of that text did not pass the check.');
      await store.update(page, draft.data);
      log(`edited /~${page.slug}`);
      return json(res, 200, await manageView(page, role));
    }
    if (m && method === 'DELETE') {
      const { page, role } = authed(m[1], url.searchParams.get('key'));
      if (role === 'maker' && !page.wrapped) throw new HttpError(409, 'This page is open now. Only they can take it down.');
      await store.remove(page.slug);
      hub.deleted(page.slug);
      log(`deleted /~${page.slug} by ${role}`);
      return json(res, 200, { ok: true });
    }

    m = path.match(/^\/api\/pages\/([a-z0-9-]{1,24})\/open$/);
    if (method === 'POST' && m) {
      const body = (await readJson(req)) as { key?: unknown };
      const before = store.get(m[1]);
      if (!before) throw new HttpError(404, 'No page lives at that address yet.');
      const wasWrapped = before.wrapped;
      if (wasWrapped && before.opensAt && Date.parse(before.opensAt) > Date.now() && body.key === before.giftKey) {
        throw new HttpError(423, 'Not yet! This gift opens on its date.');
      }
      const page = typeof body.key === 'string' ? await store.open(m[1], body.key) : null;
      if (!page) throw new HttpError(403, 'That gift link does not match. Check the link you were sent.');
      if (wasWrapped) hub.unwrapped(page.slug);
      return json(res, 200, { ownerToken: page.ownerToken, hiddenNote: page.hiddenNote, page: store.view(page) });
    }

    m = path.match(/^\/api\/pages\/([a-z0-9-]{1,24})\/tune$/);
    if (method === 'POST' && m) {
      const body = (await readJson(req)) as { token?: unknown; tune?: unknown };
      const page = store.get(m[1]);
      if (!page || !store.isOwner(page.slug, typeof body.token === 'string' ? body.token : undefined)) throw new HttpError(403, 'Only the owner can change the tune.');
      if (!TUNES.includes(body.tune as Tune)) throw new HttpError(400, 'Unknown tune');
      page.tune = body.tune as Tune;
      await store.save(page);
      return json(res, 200, { tune: page.tune });
    }

    // --- Calendar files ----------------------------------------------------
    m = path.match(/^\/api\/pages\/([a-z0-9-]{1,24})\/ics$/);
    if (method === 'GET' && m) {
      const page = store.get(m[1]);
      if (!page) throw new HttpError(404, 'No page lives at that address yet.');
      const when = page.wrapped ? page.opensAt : page.revealAt;
      if (!when) throw new HttpError(404, 'This page has no date set.');
      const title = page.wrapped ? `Open your YuleCities gift, ${page.name}` : `${page.name}'s wishlist reveal`;
      return sendIcs(res, `yulecities-${page.slug}.ics`, ics({ uid: `${page.slug}-${Date.parse(when)}@yulecities`, start: when, title, url: `${origin}/~${page.slug}` }));
    }

    // --- Push notifications ----------------------------------------------
    if (method === 'GET' && path === '/api/push/key') return json(res, 200, { key: push.publicKey });
    if (method === 'POST' && (path === '/api/push/subscribe' || path === '/api/push/unsubscribe')) {
      const body = (await readJson(req)) as { kind?: unknown; id?: unknown; key?: unknown; sub?: unknown };
      const id = String(body.id ?? '');
      let topic: string | null = null;
      if (body.kind === 'page') {
        const role = store.role(id, typeof body.key === 'string' ? body.key : undefined);
        if (role) topic = `page:${id}:${role}`;
      } else if (body.kind === 'circle') {
        const member = circles.memberFor(id, body.key);
        if (member) topic = `circle:${id}:${member.id}`;
      }
      if (!topic) throw new HttpError(403, 'That link does not match.');
      const sub = validSub(body.sub);
      if (!sub) throw new HttpError(400, 'This browser sent a subscription we cannot use.');
      if (path.endsWith('/unsubscribe')) await push.unsubscribe(topic, sub.endpoint);
      else {
        await push.subscribe(topic, sub);
        proof.record('push', null);
      }
      return json(res, 200, { ok: true });
    }

    // --- Gift circles ----------------------------------------------------
    if (method === 'POST' && path === '/api/circles') {
      const ip = geo(req).ip ?? req.socket.remoteAddress ?? 'local';
      if (!allowBuild(`circle:${ip}`)) throw new HttpError(429, 'Lots of circles at once! Wait a minute and try again.');
      return json(res, 201, await circles.create((await readJson(req)) as Parameters<Circles['create']>[0]));
    }
    m = path.match(/^\/api\/circles\/([A-Za-z0-9_-]{6,12})(\/[a-z]+)?$/);
    if (m) {
      const [, id, sub = ''] = m;
      const tok = url.searchParams.get('token');
      if (method === 'GET' && sub === '') {
        const c = circles.get(id);
        if (!c) throw new HttpError(404, 'No circle with that link. Check the invite.');
        return json(res, 200, circles.view(c, tok));
      }
      if (method === 'POST' && sub === '/join') return json(res, 201, await circles.join(id, (await readJson(req)) as Parameters<Circles['join']>[1]));
      if (method === 'POST' && sub === '/act') {
        const body = (await readJson(req)) as { token?: unknown } & Parameters<Circles['act']>[2];
        await circles.act(id, body.token, body);
        const c = circles.get(id)!;
        return json(res, 200, circles.view(c, typeof body.token === 'string' ? body.token : null));
      }
      if (method === 'GET' && sub === '/ics') {
        const c = circles.get(id);
        if (!c?.revealAt) throw new HttpError(404, 'This circle has no reveal date yet.');
        return sendIcs(res, 'yulecities-circle.ics', ics({ uid: `circle-${c.id}-${Date.parse(c.revealAt)}@yulecities`, start: c.revealAt, title: `${c.name}: the big reveal`, url: `${origin}/circle/${c.id}` }));
      }
      if (method === 'GET' && sub === '/live') {
        if (!circles.get(id)) throw new HttpError(404, 'No circle with that link. Check the invite.');
        res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no', connection: 'keep-alive' });
        res.write(': live\n\n');
        proof.count('sseStreams');
        const off = circles.subscribe(id, tok, (v) => {
          if (res.writableEnded) return;
          res.write(`data: ${JSON.stringify(v)}\n\n`);
          proof.count('sseEvents');
        });
        const ping = setInterval(() => res.write(': ping\n\n'), 20_000);
        res.on('close', () => {
          clearInterval(ping);
          off();
        });
        return;
      }
    }

    if (path === '/ws') throw new HttpError(426, 'Connect with a WebSocket');
    throw new HttpError(404, 'Not found');
  };

  const server = createServer((req, res) => {
    proof.count('httpRequests');
    handle(req, res).catch((err) => {
      if (err instanceof HttpError || err instanceof CircleError) {
        if (!res.headersSent) json(res, err.status, { error: err.message });
        else res.end();
        return;
      }
      log(`http error: ${String(err)}`);
      if (!res.headersSent) json(res, 500, { error: 'Something broke on our side. Try again.' });
      else res.end();
    });
  });

  const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 });
  // Ping every 25s and drop sockets that did not answer the last ping.
  const alive = new WeakMap<object, boolean>();
  server.on('upgrade', (req, socket, head) => {
    const path = new URL(req.url ?? '/', 'http://local').pathname;
    if (path !== '/ws') {
      socket.destroy();
      return;
    }
    const city = cleanText(geo(req).city ?? '', 40) || undefined;
    wss.handleUpgrade(req, socket, head, (ws) => {
      // With noServer, ws does not emit 'connection' on its own, so mark the
      // socket alive here. Without this the heartbeat dropped every socket.
      alive.set(ws, true);
      ws.on('pong', () => alive.set(ws, true));
      const conn = hub.connect(ws, city);
      ws.on('message', (data) => conn.onMessage(data.toString()));
      ws.on('close', conn.onClose);
      ws.on('error', () => ws.close());
    });
  });

  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!alive.get(ws)) {
        ws.terminate();
        continue;
      }
      alive.set(ws, false);
      ws.ping();
    }
  }, o.heartbeatMs ?? 25_000);
  heartbeat.unref?.();

  const shutdown = async () => {
    clearInterval(heartbeat);
    clearInterval(circleTimer);
    await store.flushHits();
    hub.stop();
  };

  return { server, store, hub, proof, circles, push, shutdown };
}
