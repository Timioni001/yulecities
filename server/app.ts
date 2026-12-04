// The HTTP + WebSocket app. netlify/server/index.ts exports it for Netlify
// Server, and scripts/dev-server.ts listens on a local port with it.

import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { WebSocketServer } from 'ws';
import { TUNES, type Tune } from '../shared/hoods.ts';
import { neighbors } from '../shared/ring.ts';
import { BLOCK_ORDER, type BlockKey, type BuildEvent } from '../shared/types.ts';
import { blocksSchema, briefSchema, cleanText, draftSchema } from '../shared/validate.ts';
import { createGenerator, type Generator } from './generate.ts';
import { createKV, type KV } from './kv.ts';
import { createModerator, type Moderator } from './moderate.ts';
import { Hub } from './rooms.ts';
import { seedIfEmpty } from './seed.ts';
import { Store } from './store.ts';
import { isSlug } from './util.ts';

export interface AppOptions {
  env?: Record<string, string | undefined>;
  kv?: KV;
  generator?: Generator;
  moderator?: Moderator;
  seed?: boolean;
  /** Reads the visitor's city for a request, when the platform knows it. */
  geo?: (req: IncomingMessage) => { city?: string; ip?: string };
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
  const kv = o.kv ?? (await createKV(log));
  const store = new Store(kv, log);
  await store.load();
  if (o.seed !== false) {
    const made = await seedIfEmpty(store);
    if (made) log(`seeded ${made} pages`);
  }
  const generator = o.generator ?? createGenerator({ env, log });
  const moderator = o.moderator ?? createModerator(env, log);
  log(`generator: ${generator.ai ? `claude (${env.YULE_MODEL || 'claude-sonnet-5-5'})` : 'templates only'}`);
  const hub = new Hub({ store, moderator, log });
  hub.start();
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

  const handle = async (req: IncomingMessage, res: ServerResponse) => {
    const url = new URL(req.url ?? '/', 'http://local');
    const path = url.pathname;
    const method = req.method ?? 'GET';

    if (method === 'GET' && path === '/api/health') {
      return json(res, 200, { ok: true, pages: store.size, surfers: hub.surfers, ai: generator.ai, persistence: kv.kind });
    }

    if (method === 'GET' && path === '/api/ring') {
      return json(res, 200, { ring: store.ring(), surfers: hub.surfers, live: hub.live() });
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
      const ctrl = new AbortController();
      res.on('close', () => ctrl.abort());
      const emit = (e: BuildEvent) => {
        if (!res.writableEnded) res.write(`data: ${JSON.stringify(e)}\n\n`);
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
      const key = body.key as BlockKey;
      if (!brief.success || !blocks.success || !BLOCK_ORDER.includes(key)) throw new HttpError(400, 'Check the page');
      const salt = typeof body.salt === 'number' ? body.salt : Math.floor(Math.random() * 1e6);
      return json(res, 200, { value: await generator.regen(brief.data, key, blocks.data, salt) });
    }

    if (method === 'POST' && path === '/api/pages') {
      const draft = draftSchema.safeParse(await readJson(req));
      if (!draft.success) throw new HttpError(400, draft.error.issues[0]?.message ?? 'Check the page');
      const b = draft.data.blocks;
      const allText = [b.title, b.marquee, b.welcome, ...b.about, ...b.top5, ...b.coolLinks.flatMap((l) => [l.label, l.blurb]), b.guestbookPrompt, draft.data.hiddenNote].join('\n');
      const verdict = await moderator.check(allText, 'page');
      if (!verdict.ok) throw new HttpError(422, verdict.reason ?? 'Some of that text did not pass the check.');
      const page = await store.create(draft.data);
      log(`wrapped /~${page.slug}`);
      return json(res, 201, { slug: page.slug, giftKey: page.giftKey });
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

    if (path === '/ws') throw new HttpError(426, 'Connect with a WebSocket');
    throw new HttpError(404, 'Not found');
  };

  const server = createServer((req, res) => {
    handle(req, res).catch((err) => {
      if (err instanceof HttpError) {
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
  server.on('upgrade', (req, socket, head) => {
    const path = new URL(req.url ?? '/', 'http://local').pathname;
    if (path !== '/ws') {
      socket.destroy();
      return;
    }
    const city = cleanText(geo(req).city ?? '', 40) || undefined;
    wss.handleUpgrade(req, socket, head, (ws) => {
      const conn = hub.connect(ws, city);
      ws.on('message', (data) => conn.onMessage(data.toString()));
      ws.on('close', conn.onClose);
      ws.on('error', () => ws.close());
    });
  });

  // Ping every 25s and drop dead sockets.
  const alive = new WeakMap<object, boolean>();
  wss.on('connection', (ws) => {
    alive.set(ws, true);
    ws.on('pong', () => alive.set(ws, true));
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
  }, 25_000);
  heartbeat.unref?.();

  const shutdown = async () => {
    clearInterval(heartbeat);
    await store.flushHits();
    hub.stop();
  };

  return { server, store, hub, shutdown };
}
