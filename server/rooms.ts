// Live rooms. Every open page is a room: who's here, the hit counter, the
// guestbook, snowballs and cursor sparkles. Sockets with no page (the home
// page, the maker) still count as people surfing the ring.

import { AVATARS, type Avatar } from '../shared/hoods.ts';
import type { ClientMsg, GuestbookEntry, Page, PotView, Product, ServerMsg, Visitor, Wish, WishlistView, WishOp } from '../shared/types.ts';
import { cleanText } from '../shared/validate.ts';
import { splitLink, type ProductLookup } from './product.ts';
import { CURRENCIES, payService } from '../shared/pay.ts';
import type { Notify } from './circles.ts';
import type { Moderator } from './moderate.ts';
import type { Proof } from './proof.ts';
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
  lastWish: number;
  sparkles: number[];
}

export interface HubOptions {
  store: Store;
  moderator: Moderator;
  log?: (m: string) => void;
  now?: () => number;
  /** Optional logbook for the /proof page. */
  proof?: Proof;
  /** Reads shop links on wishes. Without it, a link is stored as a plain link. */
  products?: ProductLookup;
  /** Sends a push to a page's maker or owner. */
  notify?: Notify;
  origin?: string;
}

const HIT_DEDUPE_MS = 10 * 60_000;
const SIGN_GAP_MS = 8_000;
const SNOW_GAP_MS = 700;
const SPARKLES_PER_SEC = 12;
const RING_EVERY_MS = 2_000;
const WISH_GAP_MS = 600;
export const WISH_MAX = 12;
export const WISH_TEXT_MAX = 60;

export class Hub {
  private conns = new Set<Conn>();
  private rooms = new Map<string, Set<Conn>>();
  private lastHit = new Map<string, number>();
  private ringTimer: ReturnType<typeof setInterval> | null = null;
  private ringSig = '';
  /** Whether each room was last told its wishlist is revealed, so the reveal fires once, live. */
  private revealSent = new Map<string, boolean>();
  private store: Store;
  private moderator: Moderator;
  private log: (m: string) => void;
  private now: () => number;
  private proof?: Proof;
  private products?: ProductLookup;
  private notify?: Notify;
  private origin: string;

  constructor(o: HubOptions) {
    this.notify = o.notify;
    this.origin = o.origin ?? '';
    this.proof = o.proof;
    this.products = o.products;
    this.store = o.store;
    this.moderator = o.moderator;
    this.log = o.log ?? (() => {});
    this.now = o.now ?? Date.now;
  }

  start(): void {
    this.ringTimer = setInterval(() => {
      this.broadcastRing();
      this.checkReveals();
    }, RING_EVERY_MS);
    this.ringTimer.unref?.();
  }

  stop(): void {
    if (this.ringTimer) clearInterval(this.ringTimer);
    for (const c of this.conns) c.sock.close(1012, 'restarting');
  }

  /** How many pages have someone on them right now. */
  get roomCount(): number {
    return this.rooms.size;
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
    const conn: Conn = { sock, id: token(6), clientId: '', slug: null, visitor: null, city, lastSign: 0, lastSnow: 0, lastWish: 0, sparkles: [] };
    this.conns.add(conn);
    this.proof?.count('wsConnections');
    return {
      onMessage: (raw) => {
        this.proof?.count('wsMessages');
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
      case 'wish':
        return this.wish(c, msg);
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
    this.proof?.record('join', slug, { n: set.size, city: c.city });
    this.toRoom(slug, { t: 'presence', joined: c.visitor }, c);
    this.toRoom(slug, { t: 'hits', hits }, c);
    if (!page.wrapped) {
      if (!this.revealSent.has(slug)) this.revealSent.set(slug, this.isRevealed(page));
      this.send(c, { t: 'wishlist', list: this.wishView(page, c) });
    }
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
    this.proof?.count('guestbookSigns');
    this.proof?.record('sign', slug);
    if (!c.visitor.owner) this.notify?.(`page:${slug}:owner`, { title: `${c.visitor.name} signed your guestbook`, body: text, url: `${this.origin}/~${slug}#guestbook` });
  }

  private snowball(c: Conn, to: string): void {
    if (!c.slug || !c.visitor || typeof to !== 'string') return;
    const set = this.rooms.get(c.slug);
    if (![...(set ?? [])].some((x) => x.id === to)) return;
    const t = this.now();
    if (t - c.lastSnow < SNOW_GAP_MS) return;
    c.lastSnow = t;
    this.toRoom(c.slug, { t: 'snowball', from: c.id, fromName: c.visitor.name, to });
    this.proof?.record('snowball', c.slug);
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
    this.proof?.count('unwraps');
    this.proof?.record('unwrap', slug, { n: this.rooms.get(slug)?.size ?? 0 });
    this.toRoom(slug, { t: 'unwrapped' });
    this.broadcastWishlist(slug);
    const page = this.store.get(slug);
    if (page) this.notify?.(`page:${slug}:maker`, { title: `${page.name} just opened your gift!`, body: 'Go and say hi. They are on the page right now.', url: `${this.origin}/~${slug}` });
  }

  // -------------------------------------------------------------------------
  // The secret wishlist. The server is the referee: the first claim wins,
  // and nobody, the owner included, learns who claimed what until the reveal.

  private isRevealed(page: Page): boolean {
    return !!page.revealAt && Date.parse(page.revealAt) <= this.now();
  }

  wishView(page: Page, c: (Pick<Conn, 'clientId'> & { visitor?: Visitor | null }) | null): WishlistView {
    const revealed = this.isRevealed(page);
    // The owner never sees a pot: not its size, not who is in.
    const ownerView = !!c?.visitor?.owner;
    return {
      revealAt: page.revealAt ?? null,
      revealed,
      wishes: (page.wishlist ?? []).map((w) => ({
        id: w.id,
        text: w.text,
        product: w.product,
        claimed: !!w.claim,
        mine: !!w.claim && !!c && w.claim.clientId === c.clientId,
        by: revealed && w.claim ? { name: w.claim.name, avatar: w.claim.avatar } : undefined,
        pot: w.pot && c && !ownerView ? potView(w.pot, c.clientId) : undefined,
        chippers: revealed && w.pot ? w.pot.pledges.filter((p) => p.clientId !== w.pot!.organiser.clientId).map((p) => ({ name: p.name, avatar: p.avatar })) : undefined,
      })),
    };
  }

  /** Each visitor gets their own copy, because "mine" differs per person. */
  broadcastWishlist(slug: string): void {
    const page = this.store.get(slug);
    const set = this.rooms.get(slug);
    if (!page || page.wrapped || !set) return;
    for (const c of set) this.send(c, { t: 'wishlist', list: this.wishView(page, c) });
  }

  private wished(c: Conn, ok: boolean, reason?: string): void {
    this.send(c, { t: 'wished', ok, reason });
  }

  private async wish(c: Conn, msg: { t: 'wish' } & WishOp): Promise<void> {
    if (!c.slug || !c.visitor) return this.wished(c, false, 'Open a page first.');
    const page = this.store.get(c.slug);
    if (!page || page.wrapped) return this.wished(c, false, 'The wishlist opens after the unwrap.');
    const t = this.now();
    if (t - c.lastWish < WISH_GAP_MS) return this.wished(c, false, 'One at a time!');
    c.lastWish = t;
    const list = (page.wishlist ??= []);
    const owner = c.visitor.owner;
    const find = (id: unknown) => list.find((w) => w.id === id);

    switch (msg.op) {
      case 'add': {
        if (!owner) return this.wished(c, false, 'Only the page owner can add wishes.');
        if (list.length >= WISH_MAX) return this.wished(c, false, `That is ${WISH_MAX} wishes already. Remove one first.`);
        const { url, rest } = splitLink(String(msg.text ?? '').slice(0, 800));
        let product: Product | undefined;
        if (url) {
          const site = new URL(url).hostname.replace(/^www\./, '');
          product = this.products ? await this.products(url).catch(() => ({ url, site })) : { url, site };
        }
        const text = cleanText(rest, WISH_TEXT_MAX) || cleanText(product?.title ?? '', WISH_TEXT_MAX) || (product ? `Something from ${product.site}` : '');
        if (text.length < 2) return this.wished(c, false, 'Write a little more.');
        // Check the owner's own words and the shop's product name. Our "Something from" fallback needs no check.
        // Shop names like "etsy.com" are not links, so they are left out of the link rule.
        const words = [cleanText(rest, WISH_TEXT_MAX), product?.title].filter(Boolean).join(' / ').replace(/\b[\w-]+(\.[\w-]+)*\.(com|net|org|io|xyz|ru|ly|gg|me|co|uk|de|fr|shop|store)\b/gi, '').trim();
        const verdict = words ? await this.moderator.check(words, 'wish') : { ok: true as const, reason: undefined };
        if (!verdict.ok) return this.wished(c, false, verdict.reason ?? 'That wish did not pass the check.');
        if (list.length >= WISH_MAX) return this.wished(c, false, `That is ${WISH_MAX} wishes already. Remove one first.`);
        const wish: Wish = { id: token(6), text, ...(product ? { product } : {}), createdAt: new Date(t).toISOString(), claim: null };
        list.push(wish);
        this.proof?.record('wish', page.slug);
        break;
      }
      case 'remove': {
        if (!owner) return this.wished(c, false, 'Only the page owner can remove wishes.');
        const w = find(msg.id);
        if (!w) return this.wished(c, false, 'That wish is already gone.');
        // A claimed wish stays until the reveal, so the owner cannot work out who claimed it by elimination.
        if (w.claim && !this.isRevealed(page)) return this.wished(c, false, 'Someone is already getting this one. It stays until the reveal.');
        list.splice(list.indexOf(w), 1);
        break;
      }
      case 'claim': {
        if (owner) return this.wished(c, false, 'No peeking! You cannot claim your own wishes.');
        const w = find(msg.id);
        if (!w) return this.wished(c, false, 'That wish is gone.');
        if (w.claim) return this.wished(c, false, w.claim.clientId === c.clientId ? 'You already have this one.' : 'Too slow! Someone just claimed it.');
        w.claim = { clientId: c.clientId, name: c.visitor.name, avatar: c.visitor.avatar, at: new Date(t).toISOString() };
        this.proof?.count('wishesClaimed');
        this.proof?.record('claim', page.slug);
        this.notify?.(`page:${page.slug}:owner`, { title: 'Someone is getting you a wish!', body: `"${w.text}" is taken. You find out who at the reveal.`, url: `${this.origin}/~${page.slug}#wishlist` });
        break;
      }
      case 'group': {
        if (owner) return this.wished(c, false, 'No peeking! You cannot chip in on your own wishes.');
        const w = find(msg.id);
        if (!w) return this.wished(c, false, 'That wish is gone.');
        if (w.claim) return this.wished(c, false, 'Someone already has this one.');
        const pay = payService(String(msg.payLink ?? ''));
        if (!pay) return this.wished(c, false, 'Use a PayPal, Monzo, Cash App, Revolut, Venmo, Wise or Ko-fi link.');
        const target = Math.round(Number(msg.target) * 100) / 100;
        if (!(target >= 5 && target <= 10_000)) return this.wished(c, false, 'Pick a total between 5 and 10,000.');
        const currency = (CURRENCIES as readonly string[]).includes(msg.currency) ? msg.currency : 'USD';
        const at = new Date(t).toISOString();
        const who = { clientId: c.clientId, name: c.visitor.name, avatar: c.visitor.avatar };
        w.claim = { ...who, at };
        w.pot = { target, currency, payLink: pay.link, organiser: who, pledges: [] };
        this.proof?.count('wishesClaimed');
        this.proof?.record('claim', page.slug);
        this.notify?.(`page:${page.slug}:owner`, { title: 'Your friends are teaming up!', body: `Someone started a group gift for "${w.text}". Names at the reveal.`, url: `${this.origin}/~${page.slug}#wishlist` });
        break;
      }
      case 'chip': {
        if (owner) return this.wished(c, false, 'No peeking! You cannot chip in on your own wishes.');
        const w = find(msg.id);
        if (!w?.pot) return this.wished(c, false, 'That group gift is gone.');
        if (this.isRevealed(page)) return this.wished(c, false, 'The reveal already happened.');
        const amount = Math.round(Number(msg.amount) * 100) / 100;
        if (!(amount >= 1 && amount <= w.pot.target)) return this.wished(c, false, 'Pick an amount up to the total.');
        const pledge = { clientId: c.clientId, name: c.visitor.name, avatar: c.visitor.avatar, amount, at: new Date(t).toISOString() };
        const i = w.pot.pledges.findIndex((p) => p.clientId === c.clientId);
        if (i >= 0) w.pot.pledges[i] = pledge;
        else {
          if (w.pot.pledges.length >= 50) return this.wished(c, false, 'This group gift is full.');
          w.pot.pledges.push(pledge);
        }
        this.proof?.count('chipIns');
        this.proof?.record('chip', page.slug);
        break;
      }
      case 'unchip': {
        const w = find(msg.id);
        if (!w?.pot) return this.wished(c, false, 'That group gift is gone.');
        if (this.isRevealed(page)) return this.wished(c, false, 'The reveal already happened.');
        w.pot.pledges = w.pot.pledges.filter((p) => p.clientId !== c.clientId);
        break;
      }
      case 'unclaim': {
        const w = find(msg.id);
        if (!w?.claim || w.claim.clientId !== c.clientId) return this.wished(c, false, 'That is not your claim.');
        if (this.isRevealed(page)) return this.wished(c, false, 'The reveal already happened.');
        if (w.pot?.pledges.some((p) => p.clientId !== c.clientId)) return this.wished(c, false, 'Friends have chipped in. Ask them first, then try again.');
        w.claim = null;
        w.pot = undefined;
        break;
      }
      case 'reveal': {
        if (!owner) return this.wished(c, false, 'Only the page owner can set the reveal.');
        const at = msg.at === null ? null : typeof msg.at === 'string' && !Number.isNaN(Date.parse(msg.at)) ? new Date(msg.at).toISOString() : undefined;
        if (at === undefined) return this.wished(c, false, 'Pick a date.');
        if (this.isRevealed(page)) return this.wished(c, false, 'The reveal already happened.');
        page.revealAt = at;
        break;
      }
      default:
        return;
    }
    await this.store.save(page);
    this.wished(c, true);
    this.broadcastWishlist(page.slug);
    this.checkReveals();
  }

  /** Fires the reveal in any room whose reveal time just passed. */
  private checkReveals(): void {
    for (const slug of this.rooms.keys()) {
      const page = this.store.get(slug);
      if (!page || page.wrapped) continue;
      const now = this.isRevealed(page);
      const before = this.revealSent.get(slug);
      this.revealSent.set(slug, now);
      if (before === false && now) {
        this.broadcastWishlist(slug);
        this.toRoom(slug, { t: 'revealed' });
        this.proof?.record('reveal', slug, { n: this.rooms.get(slug)?.size });
        this.notify?.(`page:${slug}:owner`, { title: 'Your wishlist reveal is here!', body: 'See who is getting you what.', url: `${this.origin}/~${slug}#wishlist` });
      }
    }
    for (const slug of this.revealSent.keys()) if (!this.rooms.has(slug)) this.revealSent.delete(slug);
  }

  /** Tells a page's room the page is gone. */
  deleted(slug: string): void {
    this.proof?.record('delete', null);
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

function potView(pot: NonNullable<Wish['pot']>, clientId: string): PotView {
  const pay = payService(pot.payLink);
  return {
    target: pot.target,
    currency: pot.currency,
    raised: Math.round(pot.pledges.reduce((a, p) => a + p.amount, 0) * 100) / 100,
    count: pot.pledges.length,
    payLink: pot.payLink,
    payName: pay?.name ?? 'the app',
    organiser: pot.organiser.clientId === clientId,
    organiserName: pot.organiser.name,
    mine: pot.pledges.find((p) => p.clientId === clientId)?.amount ?? null,
  };
}
