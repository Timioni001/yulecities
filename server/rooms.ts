// Live rooms. Every open page is a room: who's here, the hit counter, the
// guestbook, snowballs and cursor sparkles. Sockets with no page (the home
// page, the maker) still count as people surfing the ring.

import { AVATARS, type Avatar } from '../shared/hoods.ts';
import type { ClientMsg, GuestbookEntry, ServerMsg, Visitor } from '../shared/types.ts';
import { cleanText } from '../shared/validate.ts';
import type { Moderator } from './moderate.ts';
import type { Store } from './store.ts';
import { isSlug, token } from './util.ts';

export interface Sock {
  send(data: string): void;
  close(code?: number, reason?: string): void;
}

interface Conn {
  sock: Sock;
  id: string;
  clientId: string;
  slug: string | null;
  visitor: Visitor | null;
  city?: string;
  lastSign: number;
  lastSnow: number;
  sparkles: number[];
}

export interface HubOptions {
  store: Store;
  moderator: Moderator;
  log?: (m: string) => void;
  now?: () => number;
}

const HIT_DEDUPE_MS = 10 * 60_000;
const SIGN_GAP_MS = 8_000;
const SNOW_GAP_MS = 700;
const SPARKLES_PER_SEC = 12;
const RING_EVERY_MS = 2_000;

export class Hub {
  private conns = new Set<Conn>();
  private rooms = new Map<string, Set<Conn>>();
  private lastHit = new Map<string, number>();
  private ringTimer: ReturnType<typeof setInterval> | null = null;
  private ringSig = '';
  private store: Store;
  private moderator: Moderator;
  private log: (m: string) => void;
  private now: () => number;

  constructor(o: HubOptions) {
    this.store = o.store;
    this.moderator = o.moderator;
    this.log = o.log ?? (() => {});
    this.now = o.now ?? Date.now;
  }

  start(): void {
    this.ringTimer = setInterval(() => this.broadcastRing(), RING_EVERY_MS);
    this.ringTimer.unref?.();
  }

  stop(): void {
    if (this.ringTimer) clearInterval(this.ringTimer);
    for (const c of this.conns) c.sock.close(1012, 'restarting');
  }

  get surfers(): number {
    return this.conns.size;
  }

  live(): Record<string, number> {
    const out: Record<string, number> = {};
    for (const [slug, set] of this.rooms) if (set.size) out[slug] = set.size;
    return out;
  }

  connect(sock: Sock, city?: string): { onMessage: (raw: string) => void; onClose: () => void } {
    const conn: Conn = { sock, id: token(6), clientId: '', slug: null, visitor: null, city, lastSign: 0, lastSnow: 0, sparkles: [] };
    this.conns.add(conn);
    return {
      onMessage: (raw) => {
        let msg: ClientMsg;
        try {
          msg = JSON.parse(raw);
        } catch {
          return;
        }
        this.handle(conn, msg).catch((err) => this.log(`hub: ${String(err)}`));
      },
      onClose: () => this.drop(conn),
    };
  }

  private send(c: Conn, m: ServerMsg): void {
    try {
      c.sock.send(JSON.stringify(m));
    } catch {
      // socket already gone
    }
  }

  private toRoom(slug: string, m: ServerMsg, except?: Conn): void {
    const set = this.rooms.get(slug);
    if (!set) return;
    const data = JSON.stringify(m);
    for (const c of set) {
      if (c === except) continue;
      try {
        c.sock.send(data);
      } catch {
        // ignore
      }
    }
  }

  private leaveRoom(c: Conn): void {
    if (!c.slug) return;
    const set = this.rooms.get(c.slug);
    set?.delete(c);
    if (set && set.size === 0) this.rooms.delete(c.slug);
    if (c.visitor) this.toRoom(c.slug, { t: 'presence', left: c.visitor.id });
    c.slug = null;
  }

  private drop(c: Conn): void {
    this.leaveRoom(c);
    this.conns.delete(c);
  }

  private async handle(c: Conn, msg: ClientMsg): Promise<void> {
    switch (msg.t) {
      case 'enter':
        return this.enter(c, msg);
      case 'sign':
        return this.sign(c, msg.text);
      case 'snowball':
        return this.snowball(c, msg.to);
      case 'sparkle':
        return this.sparkle(c, msg.x, msg.y);
      case 'ping':
        return this.send(c, { t: 'pong' });
    }
  }

  private async enter(c: Conn, msg: Extract<ClientMsg, { t: 'enter' }>): Promise<void> {
    this.leaveRoom(c);
    c.clientId = cleanText(msg.clientId, 40) || c.id;
    const avatar: Avatar = AVATARS.includes(msg.avatar) ? msg.avatar : 'penguin';
    const name = cleanText(msg.name, 20) || 'Guest';
    const slug = typeof msg.slug === 'string' && isSlug(msg.slug) ? msg.slug : null;
    const page = slug ? this.store.get(slug) : undefined;
    if (!slug || !page) {
      c.visitor = null;
      this.send(c, { t: 'room', you: c.id, slug: null, visitors: [], hits: 0, guestbook: [], surfers: this.surfers });
      return;
    }
    const owner = this.store.isOwner(slug, msg.ownerToken);
    c.visitor = { id: c.id, name: owner ? page.name : name, avatar, city: c.city, owner };
    c.slug = slug;
    let set = this.rooms.get(slug);
    if (!set) this.rooms.set(slug, (set = new Set()));
    set.add(c);

    // One hit per person per page every 10 minutes, so refreshes don't count.
    const key = `${slug}|${c.clientId}`;
    const t = this.now();
    let hits = page.hits;
    if (t - (this.lastHit.get(key) ?? -Infinity) > HIT_DEDUPE_MS) {
      this.lastHit.set(key, t);
      hits = this.store.addHit(slug);
      if (this.lastHit.size > 50_000) this.lastHit.clear();
    }

    const guestbook = page.wrapped ? [] : (await this.store.guestbook(slug)).slice(0, 30);
    if (c.slug !== slug) return; // moved on while loading
    this.send(c, {
      t: 'room',
      you: c.id,
      slug,
      visitors: [...set].map((x) => x.visitor!).filter(Boolean),
      hits,
      guestbook,
      surfers: this.surfers,
    });
    this.toRoom(slug, { t: 'presence', joined: c.visitor }, c);
    this.toRoom(slug, { t: 'hits', hits }, c);
  }

  private async sign(c: Conn, raw: string): Promise<void> {
    if (!c.slug || !c.visitor) return this.send(c, { t: 'signed', ok: false, reason: 'Open a page first.' });
    const page = this.store.get(c.slug);
    if (!page) return;
    if (page.wrapped) return this.send(c, { t: 'signed', ok: false, reason: 'The guestbook opens after the unwrap.' });
    const text = cleanText(raw, 280);
    if (text.length < 2) return this.send(c, { t: 'signed', ok: false, reason: 'Write a little more.' });
    const t = this.now();
    if (t - c.lastSign < SIGN_GAP_MS) return this.send(c, { t: 'signed', ok: false, reason: 'Slow down. One entry every few seconds.' });
    c.lastSign = t;
    const slug = c.slug;
    const verdict = await this.moderator.check(`${c.visitor.name}: ${text}`, 'guestbook');
    if (!verdict.ok) return this.send(c, { t: 'signed', ok: false, reason: verdict.reason });
    const entry: GuestbookEntry = {
      id: token(6),
      slug,
      name: c.visitor.name,
      avatar: c.visitor.avatar,
      text,
      city: c.visitor.city,
      owner: c.visitor.owner || undefined,
      at: new Date(t).toISOString(),
    };
    await this.store.sign(entry);
    this.send(c, { t: 'signed', ok: true });
    this.toRoom(slug, { t: 'guestbook', entry });
  }

  private snowball(c: Conn, to: string): void {
    if (!c.slug || !c.visitor || typeof to !== 'string') return;
    const set = this.rooms.get(c.slug);
    if (![...(set ?? [])].some((x) => x.id === to)) return;
    const t = this.now();
    if (t - c.lastSnow < SNOW_GAP_MS) return;
    c.lastSnow = t;
    this.toRoom(c.slug, { t: 'snowball', from: c.id, fromName: c.visitor.name, to });
  }

  private sparkle(c: Conn, x: number, y: number): void {
    if (!c.slug || !Number.isFinite(x) || !Number.isFinite(y)) return;
    const t = this.now();
    c.sparkles = c.sparkles.filter((s) => t - s < 1000);
    if (c.sparkles.length >= SPARKLES_PER_SEC) return;
    c.sparkles.push(t);
    const cx = Math.max(0, Math.min(1, x));
    const cy = Math.max(0, Math.min(20_000, Math.round(y)));
    this.toRoom(c.slug, { t: 'sparkle', id: c.id, x: Math.round(cx * 1000) / 1000, y: cy }, c);
  }

  /** Tells a page's room it just got unwrapped, so visitors reload it. */
  unwrapped(slug: string): void {
    this.toRoom(slug, { t: 'unwrapped' });
  }

  /** Tells a page's room the page is gone. */
  deleted(slug: string): void {
    this.toRoom(slug, { t: 'deleted' });
  }

  private broadcastRing(): void {
    const live = this.live();
    const msg: ServerMsg = { t: 'ring', surfers: this.surfers, live };
    const sig = JSON.stringify(msg);
    if (sig === this.ringSig) return;
    this.ringSig = sig;
    for (const c of this.conns) {
      try {
        c.sock.send(sig);
      } catch {
        // ignore
      }
    }
  }
}
