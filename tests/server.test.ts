import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import WebSocket from 'ws';
import type { ServerMsg } from '../shared/types.ts';
import { createApp } from '../game/app.ts';

let base = '';
let app: Awaited<ReturnType<typeof createApp>>;

beforeAll(async () => {
  app = await createApp({ SLEIGH_FAST: '1', SLEIGH_DISABLE_AI: '1' });
  await new Promise<void>((r) => app.server.listen(0, r));
  base = `localhost:${(app.server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  app.manager.stop();
  await new Promise((r) => app.server.close(r));
});

function client() {
  const ws = new WebSocket(`ws://${base}/ws`);
  const inbox: ServerMsg[] = [];
  ws.on('message', (d) => inbox.push(JSON.parse(d.toString())));
  const opened = new Promise((r) => ws.on('open', r));
  const send = (m: unknown) => ws.send(JSON.stringify(m));
  const waitFor = async <T extends ServerMsg['t']>(t: T, pred: (m: Extract<ServerMsg, { t: T }>) => boolean = () => true, ms = 8000) => {
    const start = Date.now();
    while (Date.now() - start < ms) {
      const hit = inbox.find((m) => m.t === t && pred(m as Extract<ServerMsg, { t: T }>));
      if (hit) return hit as Extract<ServerMsg, { t: T }>;
      await new Promise((r) => setTimeout(r, 20));
    }
    throw new Error(`timed out waiting for ${t}`);
  };
  return { ws, inbox, opened, send, waitFor };
}

describe('server', () => {
  it('serves health and rejects unknown rooms', async () => {
    const h = await fetch(`http://${base}/api/health`).then((r) => r.json());
    expect(h.ok).toBe(true);
    expect(h.persistence).toBe('memory');
    expect((await fetch(`http://${base}/api/rooms/ZZZZZ`)).status).toBe(404);
  });

  it('Play now creates a room with bots and starts the draft', async () => {
    const a = client();
    await a.opened;
    a.send({ t: 'join', mode: 'playnow', name: 'Timi', avatar: '⛄', clientId: 'client-aaaa-1' });
    const w = await a.waitFor('welcome');
    expect(w.you).toBeTruthy();
    expect(w.room.players).toHaveLength(4);
    const s = await a.waitFor('state', (m) => m.room.phase === 'draft');
    expect(s.room.draft!.order).toHaveLength(4);

    // A spectator can watch the same room and cheer.
    const b = client();
    await b.opened;
    b.send({ t: 'join', mode: 'watch', code: w.room.code, name: 'Fan', avatar: '🐧', clientId: 'client-bbbb-2' });
    const wb = await b.waitFor('welcome');
    expect(wb.role).toBe('spectator');
    b.send({ t: 'cheer', emoji: '🎉' });
    await a.waitFor('fx', (m) => m.fx.kind === 'cheer');
    await a.waitFor('state', (m) => m.room.spectators === 1);

    // Picking out of turn is rejected; picking on turn works.
    const turn = await a.waitFor('state', (m) => m.room.draft?.turnPlayerId === w.you, 20000);
    const taken = Object.keys(turn.room.draft!.owners);
    const free = Object.keys(turn.room.preHistory).find((x) => !taken.includes(x))!;
    a.send({ t: 'pick', ticker: free });
    await a.waitFor('fx', (m) => m.fx.kind === 'pick' && m.fx.playerId === w.you && m.fx.ticker === free);

    // The room endpoint sees it.
    const info = await fetch(`http://${base}/api/rooms/${w.room.code}`).then((r) => r.json());
    expect(info.exists).toBe(true);
    a.ws.close();
    b.ws.close();
  }, 30000);

  it('reconnects a player to their seat by client id', async () => {
    const a = client();
    await a.opened;
    a.send({ t: 'join', mode: 'create', name: 'Host', avatar: '🦌', clientId: 'client-cccc-3' });
    const w = await a.waitFor('welcome');
    expect(w.room.phase).toBe('lobby');
    const code = w.room.code;
    a.send({ t: 'start' });
    await a.waitFor('state', (m) => m.room.phase === 'draft');
    a.ws.close();
    await new Promise((r) => setTimeout(r, 100));

    const again = client();
    await again.opened;
    again.send({ t: 'join', mode: 'join', code, name: 'Host', avatar: '🦌', clientId: 'client-cccc-3' });
    const w2 = await again.waitFor('welcome');
    expect(w2.you).toBe(w.you);
    expect(w2.role).toBe('player');

    // A stranger joining mid-match becomes a spectator.
    const late = client();
    await late.opened;
    late.send({ t: 'join', mode: 'join', code, name: 'Late', avatar: '🐧', clientId: 'client-dddd-4' });
    const w3 = await late.waitFor('welcome');
    expect(w3.role).toBe('spectator');
    await late.waitFor('error', (m) => m.code === 'full');
    again.ws.close();
    late.ws.close();
  }, 20000);

  it('restores a room from its snapshot after a restart', async () => {
    const a = client();
    await a.opened;
    a.send({ t: 'join', mode: 'create', name: 'Snap', avatar: '🔔', clientId: 'client-eeee-5' });
    const w = await a.waitFor('welcome');
    await app.manager.snapshotAll();
    app.manager.rooms.delete(w.room.code); // simulate the instance restarting
    a.ws.close();
    const b = client();
    await b.opened;
    b.send({ t: 'join', mode: 'join', code: w.room.code, name: 'Snap', avatar: '🔔', clientId: 'client-eeee-5' });
    const w2 = await b.waitFor('welcome');
    expect(w2.you).toBe(w.you);
    b.ws.close();
  });
});
