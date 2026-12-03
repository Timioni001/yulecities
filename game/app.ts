// The HTTP + WebSocket app. netlify/server/index.ts exports it for Netlify
// Server, and scripts/dev-server.ts listens on a local port with it.

import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { WebSocketServer } from 'ws';
import { timingsFromEnv } from './config.ts';
import { createAiBrain } from './krampus.ts';
import { RoomManager } from './manager.ts';
import { createKV } from './persistence.ts';
import { cleanCode } from './sanitize.ts';

export async function createApp(env: Record<string, string | undefined> = process.env) {
  const log = (m: string) => console.log(`[sleigh] ${m}`);
  const kv = await createKV(log);
  const brain = createAiBrain(env);
  log(`krampus brain: ${brain ? `claude (${env.KRAMPUS_MODEL || 'claude-opus-5-5'})` : 'rules only'}`);
  const manager = new RoomManager({ kv, brain, timings: timingsFromEnv(env), log });
  manager.start();

  const json = (res: ServerResponse, status: number, body: unknown) => {
    res.writeHead(status, {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    });
    res.end(JSON.stringify(body));
  };

  const handle = async (req: IncomingMessage, res: ServerResponse) => {
    const url = new URL(req.url ?? '/', 'http://local');
    const path = url.pathname;
    if (req.method !== 'GET') return json(res, 405, { error: 'method not allowed' });
    if (path === '/api/health') return json(res, 200, { ok: true, ...manager.stats() });
    if (path === '/api/daily') return json(res, 200, { day: new Date().toISOString().slice(0, 10), entries: await manager.getDaily() });
    const m = path.match(/^\/api\/rooms\/([A-Za-z]{5})$/);
    if (m) {
      const code = cleanCode(m[1]);
      const room = code ? await manager.findRoom(code) : null;
      if (!room) return json(res, 404, { exists: false });
      const v = room.view();
      return json(res, 200, {
        exists: true,
        code: v.code,
        phase: v.phase,
        players: v.players.map((p) => ({ name: p.name, avatar: p.avatar, kind: p.kind })),
        spectators: v.spectators,
      });
    }
    if (path === '/ws') return json(res, 426, { error: 'connect with a WebSocket' });
    return json(res, 404, { error: 'not found' });
  };

  const server = createServer((req, res) => {
    handle(req, res).catch((err) => {
      log(`http error: ${String(err)}`);
      if (!res.headersSent) json(res, 500, { error: 'server error' });
    });
  });

  const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 });
  server.on('upgrade', (req, socket, head) => {
    const path = new URL(req.url ?? '/', 'http://local').pathname;
    if (path !== '/ws') {
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      const conn = manager.connect(ws);
      ws.on('message', (data) => conn.onMessage(data.toString()));
      ws.on('close', conn.onClose);
      ws.on('error', () => ws.close());
    });
  });

  // Keep idle sockets honest: ping every 25s, drop the dead ones.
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

  return { server, manager };
}
