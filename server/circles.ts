// Gift circles. The server draws names in secret, keeps each person's
// wishlist for their santa, relays anonymous questions and reveals every
// pair at the same moment. Each member streams their own view over SSE,
// because no two members are allowed to see the same thing.

import { randomInt } from 'node:crypto';
import { AVATARS, type Avatar } from '../shared/hoods.ts';
import { CIRCLE_MAX, CIRCLE_MIN, CIRCLE_WISH_MAX, THREAD_MAX, type Circle, type CircleMember, type CircleOp, type CircleView, type ThreadMsg } from '../shared/circle.ts';
import { cleanText } from '../shared/text.ts';
import type { Product } from '../shared/types.ts';
import type { KV } from './kv.ts';
import type { Moderator } from './moderate.ts';
import { splitLink, type ProductLookup } from './product.ts';
import type { Proof } from './proof.ts';
import { token } from './util.ts';

export class CircleError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Something to tell a member's phone. Topics look like "circle:ID:MEMBER". */
export type Notify = (topic: string, note: { title: string; body: string; url: string }) => void;

type Rand = (n: number) => number;

/**
 * Who gives to whom. Nobody draws themselves or someone they are excluded
 * from. A randomised depth-first search, so a valid draw is always found
 * when one exists. Returns null when the exclusions make it impossible.
 */
export function drawNames(ids: string[], exclusions: [string, string][], rand: Rand = randomInt): Record<string, string> | null {
  const banned = new Set(exclusions.flatMap(([a, b]) => [`${a}>${b}`, `${b}>${a}`]));
  const shuffle = <T,>(a: T[]) => {
    const out = [...a];
    for (let i = out.length - 1; i > 0; i--) {
      const j = rand(i + 1);
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  const givers = shuffle(ids);
  const taken = new Set<string>();
  const out: Record<string, string> = {};
  let steps = 0;
  const place = (i: number): boolean => {
    if (i === givers.length) return true;
    if (++steps > 200_000) return false;
    const g = givers[i];
    for (const r of shuffle(ids)) {
      if (r === g || taken.has(r) || banned.has(`${g}>${r}`)) continue;
      taken.add(r);
      out[g] = r;
      if (place(i + 1)) return true;
      taken.delete(r);
    }
    return false;
  };
  return place(0) ? out : null;
}

const ASK_GAP_MS = 3_000;
const OP_GAP_MS = 300;
const iso = (t: number) => new Date(t).toISOString();

interface Stream {
  memberId: string | null;
  send: (v: CircleView) => void;
}

export interface CirclesOptions {
  kv: KV;
  moderator: Moderator;
  products?: ProductLookup;
  proof?: Proof;
  notify?: Notify;
  now?: () => number;
  log?: (m: string) => void;
  origin?: string;
}

export class Circles {
  private circles = new Map<string, Circle>();
  private streams = new Map<string, Set<Stream>>();
  private lastOp = new Map<string, number>();
  private revealedSent = new Set<string>();
  private now: () => number;
  private o: CirclesOptions;

  constructor(o: CirclesOptions) {
    this.o = o;
    this.now = o.now ?? Date.now;
  }

  async load(): Promise<void> {
    const ids = (await this.o.kv.get<string[]>('circles')) ?? [];
    const all = await Promise.all(ids.map((id) => this.o.kv.get<Circle>(`circle/${id}`)));
    for (const c of all)
      if (c) {
        this.circles.set(c.id, c);
        if (this.isRevealed(c)) this.revealedSent.add(c.id);
      }
  }

  get size(): number {
    return this.circles.size;
  }

  get(id: string): Circle | undefined {
    return this.circles.get(id);
  }

  private async save(c: Circle, isNew = false): Promise<void> {
    this.circles.set(c.id, c);
    await this.o.kv.set(`circle/${c.id}`, c);
    if (isNew) await this.o.kv.set('circles', [...this.circles.keys()]);
    this.broadcast(c);
  }

  isRevealed(c: Circle): boolean {
    return !!c.drawnAt && !!c.revealAt && Date.parse(c.revealAt) <= this.now();
  }

  private member(c: Circle, tok: unknown): CircleMember {
    const m = typeof tok === 'string' && tok ? c.members.find((x) => x.token === tok) : undefined;
    if (!m) throw new CircleError(403, 'That link does not match anyone in this circle.');
    return m;
  }

  private find(id: string): Circle {
    const c = this.circles.get(id);
    if (!c) throw new CircleError(404, 'No circle with that link. Check the invite.');
    return c;
  }

  private async newMember(input: { name?: unknown; avatar?: unknown; loves?: unknown }): Promise<CircleMember> {
    const name = cleanText(String(input.name ?? ''), 24);
    if (name.length < 1) throw new CircleError(400, 'Add your name.');
    const loves = Array.isArray(input.loves) ? input.loves.map((l) => cleanText(String(l), 40)).filter(Boolean).slice(0, 5) : [];
    const verdict = await this.o.moderator.check([name, ...loves].join(' / '), 'guestbook');
    if (!verdict.ok) throw new CircleError(422, verdict.reason ?? 'That did not pass the check.');
    const avatar: Avatar = AVATARS.includes(input.avatar as Avatar) ? (input.avatar as Avatar) : 'penguin';
    return { id: token(6), token: token(), name, avatar, loves, wishes: [], joinedAt: iso(this.now()) };
  }

  async create(input: { name?: unknown; budget?: unknown; revealAt?: unknown; you?: { name?: unknown; avatar?: unknown; loves?: unknown } }): Promise<{ id: string; token: string }> {
    const name = cleanText(String(input.name ?? ''), 40);
    if (name.length < 2) throw new CircleError(400, 'Give the circle a name.');
    const budget = cleanText(String(input.budget ?? ''), 20);
    const verdict = await this.o.moderator.check(`${name} / ${budget}`, 'guestbook');
    if (!verdict.ok) throw new CircleError(422, verdict.reason ?? 'That did not pass the check.');
    const me = await this.newMember(input.you ?? {});
    const c: Circle = {
      id: token(6),
      name,
      budget,
      organiserId: me.id,
      members: [me],
      exclusions: [],
      assignments: null,
      drawnAt: null,
      revealAt: this.revealDate(input.revealAt),
      threads: {},
      createdAt: iso(this.now()),
    };
    await this.save(c, true);
    this.o.proof?.record('circle', null);
    return { id: c.id, token: me.token };
  }

  private revealDate(raw: unknown): string | null {
    if (raw === null || raw === undefined || raw === '') return null;
    const t = Date.parse(String(raw));
    if (!Number.isFinite(t)) throw new CircleError(400, 'Pick a reveal date.');
    if (t > this.now() + 400 * 86_400_000) throw new CircleError(400, 'Pick a reveal date within a year.');
    return iso(t);
  }

  async join(id: string, input: { name?: unknown; avatar?: unknown; loves?: unknown }): Promise<{ token: string }> {
    const c = this.find(id);
    if (c.drawnAt) throw new CircleError(409, 'Names are already drawn. Ask the organiser to start a new circle.');
    if (c.members.length >= CIRCLE_MAX) throw new CircleError(409, `This circle is full (${CIRCLE_MAX} people).`);
    const m = await this.newMember(input);
    if (c.members.some((x) => x.name.toLowerCase() === m.name.toLowerCase())) throw new CircleError(409, 'Someone here already has that name. Add an initial.');
    c.members.push(m);
    await this.save(c);
    this.o.notify?.(`circle:${c.id}:${c.organiserId}`, { title: c.name, body: `${m.name} joined. ${c.members.length} people in.`, url: this.url(c) });
    return { token: m.token };
  }

  private url(c: Circle): string {
    return `${this.o.origin ?? ''}/circle/${c.id}`;
  }

  /** One member's view. Strangers get the lobby only. */
  view(c: Circle, tok?: string | null): CircleView {
    const revealed = this.isRevealed(c);
    const organiser = c.members.find((m) => m.id === c.organiserId);
    const v: CircleView = {
      id: c.id,
      name: c.name,
      budget: c.budget,
      createdAt: c.createdAt,
      drawnAt: c.drawnAt,
      revealAt: c.revealAt,
      revealed,
      members: c.members.map((m) => ({ id: m.id, name: m.name, avatar: m.avatar, wishes: m.wishes.length })),
      exclusions: c.exclusions,
      organiser: { id: c.organiserId, name: organiser?.name ?? '' },
    };
    const me = tok ? c.members.find((m) => m.token === tok) : undefined;
    if (me) {
      v.you = { id: me.id, name: me.name, avatar: me.avatar, organiser: me.id === c.organiserId, loves: me.loves, wishes: me.wishes.map(({ bought: _b, ...w }) => w) };
      const personId = c.assignments?.[me.id];
      const person = personId ? c.members.find((m) => m.id === personId) : undefined;
      if (person) {
        v.person = { id: person.id, name: person.name, avatar: person.avatar, loves: person.loves, wishes: person.wishes };
        v.toPerson = c.threads[person.id] ?? [];
      }
      if (c.assignments) v.toSanta = c.threads[me.id] ?? [];
    }
    if (revealed && c.assignments) {
      const byId = new Map(c.members.map((m) => [m.id, m]));
      v.pairs = Object.entries(c.assignments).flatMap(([g, r]) => {
        const giver = byId.get(g);
        const receiver = byId.get(r);
        return giver && receiver ? [{ giver: { name: giver.name, avatar: giver.avatar }, receiver: { name: receiver.name, avatar: receiver.avatar } }] : [];
      });
    }
    return v;
  }

  /** Live view for one member (or a stranger). Returns the unsubscribe. */
  subscribe(id: string, tok: string | null, send: (v: CircleView) => void): () => void {
    const c = this.find(id);
    const me = tok ? c.members.find((m) => m.token === tok) : undefined;
    const s: Stream = { memberId: me?.id ?? null, send: (v) => send(v) };
    let set = this.streams.get(id);
    if (!set) this.streams.set(id, (set = new Set()));
    set.add(s);
    send(this.view(c, me?.token));
    return () => {
      set.delete(s);
      if (!set.size) this.streams.delete(id);
    };
  }

  get streamCount(): number {
    let n = 0;
    for (const s of this.streams.values()) n += s.size;
    return n;
  }

  private broadcast(c: Circle): void {
    const set = this.streams.get(c.id);
    if (!set) return;
    const tokens = new Map(c.members.map((m) => [m.id, m.token]));
    for (const s of set) {
      // A removed member falls back to the lobby view.
      const tok = s.memberId ? tokens.get(s.memberId) : undefined;
      if (s.memberId && !tok) s.memberId = null;
      try {
        s.send(this.view(c, tok));
      } catch {
        // stream gone
      }
    }
  }

  async act(id: string, tok: unknown, op: CircleOp): Promise<void> {
    const c = this.find(id);
    const me = this.member(c, tok);
    const t = this.now();
    if (t - (this.lastOp.get(me.id) ?? -Infinity) < OP_GAP_MS) throw new CircleError(429, 'One at a time!');
    this.lastOp.set(me.id, t);
    if (this.lastOp.size > 20_000) this.lastOp.clear();
    const organiser = me.id === c.organiserId;
    const needOrganiser = () => {
      if (!organiser) throw new CircleError(403, 'Only the organiser can do that.');
    };
    const needUndrawn = () => {
      if (c.drawnAt) throw new CircleError(409, 'Names are already drawn.');
    };
    const isMember = (x: unknown) => typeof x === 'string' && c.members.some((m) => m.id === x);

    switch (op.op) {
      case 'wish-add': {
        if (me.wishes.length >= CIRCLE_WISH_MAX) throw new CircleError(409, `That is ${CIRCLE_WISH_MAX} wishes already. Remove one first.`);
        const { url, rest } = splitLink(String(op.text ?? '').slice(0, 800));
        let product: Product | undefined;
        if (url) {
          const site = new URL(url).hostname.replace(/^www\./, '');
          product = this.o.products ? await this.o.products(url).catch(() => ({ url, site })) : { url, site };
        }
        const text = cleanText(rest, 60) || cleanText(product?.title ?? '', 60) || (product ? `Something from ${product.site}` : '');
        if (text.length < 2) throw new CircleError(400, 'Write a little more.');
        if (me.wishes.some((w) => w.text === text && (w.product?.url ?? null) === (product?.url ?? null))) return;
        const words = [cleanText(rest, 60), product?.title].filter(Boolean).join(' / ').replace(/\b[\w-]+(\.[\w-]+)*\.(com|net|org|io|xyz|ru|ly|gg|me|co|uk|de|fr|shop|store)\b/gi, '').trim();
        if (words) {
          const verdict = await this.o.moderator.check(words, 'wish');
          if (!verdict.ok) throw new CircleError(422, verdict.reason ?? 'That wish did not pass the check.');
        }
        me.wishes.push({ id: token(6), text, ...(product ? { product } : {}), bought: false });
        break;
      }
      case 'wish-remove': {
        const i = me.wishes.findIndex((w) => w.id === op.id);
        if (i < 0) throw new CircleError(404, 'That wish is already gone.');
        me.wishes.splice(i, 1);
        break;
      }
      case 'bought': {
        const personId = c.assignments?.[me.id];
        const w = c.members.find((m) => m.id === personId)?.wishes.find((x) => x.id === op.id);
        if (!w) throw new CircleError(404, 'That wish is gone.');
        w.bought = !!op.bought;
        break;
      }
      case 'ask':
      case 'answer': {
        if (!c.assignments) throw new CircleError(409, 'Questions open after the draw.');
        if (this.isRevealed(c)) throw new CircleError(409, 'The reveal already happened. Say it in person!');
        const text = cleanText(String(op.text ?? ''), 200);
        if (text.length < 2) throw new CircleError(400, 'Write a little more.');
        if (t - (this.lastOp.get(`q:${me.id}`) ?? -Infinity) < ASK_GAP_MS) throw new CircleError(429, 'Slow down a little.');
        this.lastOp.set(`q:${me.id}`, t);
        // Asking goes to the person you drew. Answering goes back to your santa.
        const receiver = op.op === 'ask' ? c.assignments[me.id] : me.id;
        const thread = (c.threads[receiver] ??= []);
        // A retried request must not post the same message twice.
        const from = op.op === 'ask' ? 'santa' : 'person';
        if (thread.some((m) => m.from === from && m.text === text && t - Date.parse(m.at) < 120_000)) return;
        if (thread.length >= THREAD_MAX) throw new CircleError(409, 'That chat is full. Save something for the reveal!');
        const verdict = await this.o.moderator.check(text, 'guestbook');
        if (!verdict.ok) throw new CircleError(422, verdict.reason ?? 'That did not pass the check.');
        const msg: ThreadMsg = { id: token(6), from: op.op === 'ask' ? 'santa' : 'person', text, at: iso(t) };
        thread.push(msg);
        this.o.proof?.record('question', null);
        if (op.op === 'ask') {
          this.o.notify?.(`circle:${c.id}:${receiver}`, { title: 'Your secret santa asked you something', body: text, url: this.url(c) });
        } else {
          const santa = Object.entries(c.assignments).find(([, r]) => r === me.id)?.[0];
          if (santa) this.o.notify?.(`circle:${c.id}:${santa}`, { title: `${me.name} answered`, body: text, url: this.url(c) });
        }
        break;
      }
      case 'loves': {
        const loves = Array.isArray(op.loves) ? op.loves.map((l) => cleanText(String(l), 40)).filter(Boolean).slice(0, 5) : [];
        if (loves.length) {
          const verdict = await this.o.moderator.check(loves.join(' / '), 'guestbook');
          if (!verdict.ok) throw new CircleError(422, verdict.reason ?? 'That did not pass the check.');
        }
        me.loves = loves;
        break;
      }
      case 'exclude':
      case 'unexclude': {
        needOrganiser();
        needUndrawn();
        if (!isMember(op.a) || !isMember(op.b) || op.a === op.b) throw new CircleError(400, 'Pick two different people.');
        const same = (p: [string, string]) => (p[0] === op.a && p[1] === op.b) || (p[0] === op.b && p[1] === op.a);
        c.exclusions = c.exclusions.filter((p) => !same(p));
        if (op.op === 'exclude') c.exclusions.push([op.a, op.b]);
        break;
      }
      case 'kick': {
        needOrganiser();
        needUndrawn();
        if (op.id === c.organiserId) throw new CircleError(400, 'The organiser stays in.');
        c.members = c.members.filter((m) => m.id !== op.id);
        c.exclusions = c.exclusions.filter(([a, b]) => a !== op.id && b !== op.id);
        break;
      }
      case 'draw': {
        needOrganiser();
        needUndrawn();
        if (c.members.length < CIRCLE_MIN) throw new CircleError(409, `You need at least ${CIRCLE_MIN} people to draw names.`);
        const draw = drawNames(
          c.members.map((m) => m.id),
          c.exclusions,
        );
        if (!draw) throw new CircleError(409, 'Those rules leave nobody to draw. Remove a pair and try again.');
        c.assignments = draw;
        c.drawnAt = iso(t);
        this.o.proof?.count('circleDraws');
        this.o.proof?.record('draw', null, { n: c.members.length });
        for (const m of c.members) this.o.notify?.(`circle:${c.id}:${m.id}`, { title: `${c.name}: names are drawn`, body: 'Tap to see who you got. Keep it secret!', url: this.url(c) });
        break;
      }
      case 'reveal-at': {
        needOrganiser();
        if (this.isRevealed(c)) throw new CircleError(409, 'The reveal already happened.');
        c.revealAt = this.revealDate(op.at);
        break;
      }
      case 'reveal-now': {
        needOrganiser();
        if (!c.drawnAt) throw new CircleError(409, 'Draw names first.');
        if (this.isRevealed(c)) throw new CircleError(409, 'The reveal already happened.');
        c.revealAt = iso(t - 1);
        break;
      }
      default:
        throw new CircleError(400, 'Unknown action');
    }
    await this.save(c);
    if (this.isRevealed(c)) this.revealed(c);
  }

  private revealed(c: Circle): void {
    if (this.revealedSent.has(c.id)) return;
    this.revealedSent.add(c.id);
    this.o.proof?.record('circle-reveal', null, { n: c.members.length });
    for (const m of c.members) this.o.notify?.(`circle:${c.id}:${m.id}`, { title: `${c.name}: the reveal!`, body: 'Find out who had who.', url: this.url(c) });
  }

  /** Called every couple of seconds: fires reveals whose time has come. */
  tick(): void {
    for (const c of this.circles.values()) {
      if (!this.revealedSent.has(c.id) && this.isRevealed(c)) {
        this.revealed(c);
        this.broadcast(c);
      }
    }
  }

  /** Whether a token belongs to this member, for push subscriptions. */
  memberFor(id: string, tok: unknown): CircleMember | null {
    const c = this.circles.get(id);
    return (typeof tok === 'string' && c?.members.find((m) => m.token === tok)) || null;
  }
}
