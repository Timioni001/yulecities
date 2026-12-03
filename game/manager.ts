// Holds every room in memory on the single Netlify Server instance, wires
// sockets to rooms, runs the clock, and snapshots rooms to Netlify Blobs.

import type { ClientMsg, DailyEntry, ServerMsg, Timings } from '../shared/types.ts';
import { MAX_SEATS } from './config.ts';
import type { KrampusBrain } from './krampus.ts';
import type { KV } from './persistence.ts';
import { randomSeed } from './rng.ts';
import { Room, type RoomSnapshot } from './room.ts';
import { cleanName, parseClientMsg } from './sanitize.ts';

/** The bit of a WebSocket the manager needs. Works with `ws` and browser-style sockets. */
export interface SocketLike {
  readonly readyState: number;
  send(data: string): void;
  close(code?: number, reason?: string): void;
}

interface Conn {
  ws: SocketLike;
  room: Room | null;
  playerId: string | null;
  role: 'player' | 'spectator';
  name: string;
  lastCheerAt: number;
  budget: number;
  budgetAt: number;
}

export interface ManagerDeps {
  kv: KV;
  brain: KrampusBrain | null;
  timings: Timings;
  clock?: () => number;
  log?: (m: string) => void;
}

const LOOP_MS = 100;
const SNAPSHOT_MS = 10_000;
const IDLE_DROP_MS = 15 * 60_000;
const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const OPEN = 1;

export function dayKey(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export class RoomManager {
  rooms = new Map<string, Room>();
  private conns = new Set<Conn>();
  private timer: ReturnType<typeof setInterval> | null = null;
  private lastSnapshot = 0;
  private restoring = new Map<string, Promise<Room | null>>();
  private daily: { day: string; entries: DailyEntry[] } | null = null;
  readonly clock: () => number;
  private log: (m: string) => void;

  constructor(private deps: ManagerDeps) {
    this.clock = deps.clock ?? Date.now;
    this.log = deps.log ?? (() => {});
  }

  start(): void {
    if (this.timer) return;
    this.timer = setInterval(() => this.loop(), LOOP_MS);
    this.timer.unref?.();
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  stats() {
    return {
      rooms: this.rooms.size,
      sockets: this.conns.size,
      live: [...this.rooms.values()].filter((r) => r.phase === 'live').length,
      persistence: this.deps.kv.kind,
      ai: Boolean(this.deps.brain),
    };
  }

  // -------------------------------------------------------------------------
  // Sockets

  connect(ws: SocketLike): { onMessage: (data: string) => void; onClose: () => void } {
    const conn: Conn = {
      ws,
      room: null,
      playerId: null,
      role: 'spectator',
      name: 'Guest',
      lastCheerAt: 0,
      budget: 20,
      budgetAt: this.clock(),
    };
    this.conns.add(conn);
    return {
      onMessage: (data) => {
        void this.onMessage(conn, data).catch((err) => this.log(`message error: ${String(err)}`));
      },
      onClose: () => this.onClose(conn),
    };
  }

  private send(conn: Conn, msg: ServerMsg): void {
    if (conn.ws.readyState !== OPEN) return;
    try {
      conn.ws.send(JSON.stringify(msg));
    } catch {
      // The close handler cleans up.
    }
  }

  private error(conn: Conn, message: string, code?: 'not_found' | 'full' | 'bad_request'): void {
    this.send(conn, { t: 'error', now: this.clock(), message, code });
  }

  private allow(conn: Conn): boolean {
    const now = this.clock();
    conn.budget = Math.min(20, conn.budget + ((now - conn.budgetAt) / 1000) * 10);
    conn.budgetAt = now;
    if (conn.budget < 1) return false;
    conn.budget -= 1;
    return true;
  }

  private async onMessage(conn: Conn, data: string): Promise<void> {
    if (!this.allow(conn)) return;
    const msg = parseClientMsg(data);
    if (!msg) return this.error(conn, 'That message did not make sense', 'bad_request');
    if (msg.t === 'ping') return this.send(conn, { t: 'pong', now: this.clock() });
    if (msg.t === 'join') return this.join(conn, msg);
    if (msg.t === 'leave') return this.leave(conn);
    const room = conn.room;
    if (!room) return this.error(conn, 'Join a room first');
    if (msg.t === 'cheer') {
      const now = this.clock();
      if (now - conn.lastCheerAt < 600) return;
      conn.lastCheerAt = now;
      room.cheer(conn.name, msg.emoji);
      return this.flush(room);
    }
    if (!conn.playerId) return this.error(conn, 'Spectators can only cheer');
    const err = this.act(room, conn.playerId, msg);
    if (err) this.error(conn, err);
    this.flush(room);
  }

  private act(room: Room, playerId: string, msg: ClientMsg): string | null {
    switch (msg.t) {
      case 'start':
        return room.start(playerId);
      case 'pick':
        return room.pick(playerId, msg.ticker);
      case 'captain':
        return room.setCaptain(playerId, msg.ticker);
      case 'gift':
        return room.sendGift(playerId, msg.to);
      case 'rematch':
        return room.rematch(playerId);
      default:
        return null;
    }
  }

  private newCode(): string {
    for (;;) {
      let code = '';
      for (let i = 0; i < 5; i++) code += CODE_LETTERS[Math.floor(Math.random() * CODE_LETTERS.length)];
      if (!this.rooms.has(code)) return code;
    }
  }

  createRoom(playNow: boolean): Room {
    const room = new Room(
      { code: this.newCode(), seed: randomSeed(), playNow, timings: this.deps.timings },
      { clock: this.clock, brain: this.deps.brain, onResults: (r) => void this.recordDaily(r), log: this.log },
    );
    this.rooms.set(room.code, room);
    return room;
  }

  /** Finds a room in memory, or restores it from its Blobs snapshot. */
  async findRoom(code: string): Promise<Room | null> {
    const hit = this.rooms.get(code);
    if (hit) return hit;
    let pending = this.restoring.get(code);
    if (!pending) {
      pending = (async () => {
        try {
          const snap = await this.deps.kv.get<RoomSnapshot>(`rooms/${code}`);
          if (!snap || snap.version !== 1) return null;
          const again = this.rooms.get(code);
          if (again) return again;
          const room = Room.restore(snap, {
            clock: this.clock,
            brain: this.deps.brain,
            onResults: (r) => void this.recordDaily(r),
            log: this.log,
          });
          this.rooms.set(code, room);
          this.log(`restored room ${code} (${room.phase})`);
          return room;
        } catch (err) {
          this.log(`restore ${code} failed: ${String(err)}`);
          return null;
        } finally {
          this.restoring.delete(code);
        }
      })();
      this.restoring.set(code, pending);
    }
    return pending;
  }

  private async join(conn: Conn, msg: Extract<ClientMsg, { t: 'join' }>): Promise<void> {
    if (conn.room) this.leave(conn);
    conn.name = cleanName(msg.name);
    let room: Room | null;
    if (msg.mode === 'playnow') room = this.createRoom(true);
    else if (msg.mode === 'create') room = this.createRoom(false);
    else room = msg.code ? await this.findRoom(msg.code) : null;
    if (!room) return this.error(conn, 'No room with that code. Check it and try again', 'not_found');

    let player = msg.mode === 'watch' ? null : room.join(msg.clientId, conn.name, msg.avatar);
    if (msg.mode === 'watch') {
      // Someone already seated who opens the watch link gets their seat back.
      const seated = room.d.players.find((p) => p.clientId === msg.clientId);
      if (seated) player = room.join(msg.clientId, conn.name, msg.avatar);
    }
    conn.room = room;
    conn.playerId = player?.id ?? null;
    conn.role = player ? 'player' : 'spectator';
    this.updateSpectators(room);
    this.send(conn, { t: 'welcome', now: this.clock(), you: conn.playerId, role: conn.role, room: room.view(true) });
    if (!player && msg.mode !== 'watch') {
      const why = room.phase === 'lobby' ? `The room is full (${MAX_SEATS} seats)` : 'This match already started';
      this.error(conn, `${why}. You are watching as a spectator`, 'full');
    }
    this.flush(room);
  }

  private leave(conn: Conn): void {
    const room = conn.room;
    if (!room) return;
    if (conn.playerId) {
      const stillHere = [...this.conns].some((c) => c !== conn && c.room === room && c.playerId === conn.playerId);
      if (!stillHere) room.setConnected(conn.playerId, false);
    }
    conn.room = null;
    conn.playerId = null;
    this.updateSpectators(room);
    this.flush(room);
  }

  private onClose(conn: Conn): void {
    this.leave(conn);
    this.conns.delete(conn);
  }

  private updateSpectators(room: Room): void {
    const n = [...this.conns].filter((c) => c.room === room && c.role === 'spectator').length;
    if (n !== room.spectators) {
      room.spectators = n;
      room.dirty = true;
    }
  }

  // -------------------------------------------------------------------------
  // Clock and broadcast

  private connsFor(room: Room): Conn[] {
    return [...this.conns].filter((c) => c.room === room);
  }

  flush(room: Room): void {
    const conns = this.connsFor(room);
    const msgs = room.drain();
    if (room.dirty) {
      room.dirty = false;
      const state = JSON.stringify({ t: 'state', now: this.clock(), room: room.view() } satisfies ServerMsg);
      for (const c of conns) if (c.ws.readyState === OPEN) c.ws.send(state);
    }
    for (const m of msgs) {
      const s = JSON.stringify(m);
      for (const c of conns) if (c.ws.readyState === OPEN) c.ws.send(s);
    }
  }

  loop(): void {
    const now = this.clock();
    for (const room of this.rooms.values()) {
      try {
        room.update();
      } catch (err) {
        this.log(`room ${room.code} update failed: ${err instanceof Error ? err.stack : String(err)}`);
      }
      this.flush(room);
      const idle = this.connsFor(room).length === 0 && now - room.lastActivityAt() > IDLE_DROP_MS;
      if (idle) {
        this.rooms.delete(room.code);
        void this.deps.kv.delete(`rooms/${room.code}`).catch(() => {});
      }
    }
    if (now - this.lastSnapshot >= SNAPSHOT_MS) {
      this.lastSnapshot = now;
      void this.snapshotAll();
    }
  }

  async snapshotAll(): Promise<void> {
    const jobs = [...this.rooms.values()].map((room) =>
      this.deps.kv.set(`rooms/${room.code}`, room.toSnapshot()).catch((err) => this.log(`snapshot ${room.code} failed: ${String(err)}`)),
    );
    await Promise.all(jobs);
  }

  /** Called on instance shutdown: save every room, then ask clients to reconnect. */
  async shutdown(): Promise<void> {
    this.stop();
    await this.snapshotAll();
    for (const c of this.conns) {
      try {
        c.ws.close(1012, 'Server restarting');
      } catch {
        // ignore
      }
    }
  }

  // -------------------------------------------------------------------------
  // Daily leaderboard: best single-match score of the day across all rooms.

  async getDaily(): Promise<DailyEntry[]> {
    const day = dayKey(this.clock());
    if (this.daily?.day === day) return this.daily.entries;
    const entries = (await this.deps.kv.get<DailyEntry[]>(`daily/${day}`).catch(() => null)) ?? [];
    this.daily = { day, entries };
    return entries;
  }

  private async recordDaily(room: Room): Promise<void> {
    try {
      const results = room.d.results;
      if (!results) return;
      const entries = (await this.getDaily()).slice();
      for (const s of results.standings) {
        const p = room.player(s.playerId);
        if (!p || p.kind !== 'human') continue;
        entries.push({ name: p.name, avatar: p.avatar, score: s.score, code: room.code, at: this.clock() });
      }
      entries.sort((a, b) => b.score - a.score);
      const top = entries.slice(0, 20);
      const day = dayKey(this.clock());
      this.daily = { day, entries: top };
      await this.deps.kv.set(`daily/${day}`, top);
    } catch (err) {
      this.log(`daily board failed: ${String(err)}`);
    }
  }
}
