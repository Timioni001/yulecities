// One room: lobby -> draft -> captain -> live -> results. The server owns
// all of it. Clients send intents (pick, captain, gift); the room decides.
//
// Time: everything inside the room runs on "room time" = wall clock minus
// `offset`. When a room is restored from a snapshot after a restart, the
// offset absorbs the downtime so timers resume where they stopped.

import { SYMBOLS, TICKER_BY_SYMBOL } from '../shared/tickers.ts';
import type {
  Fx,
  FeedItem,
  GiftKind,
  GiftFlight,
  EventKind,
  MarketEventView,
  PlayerKind,
  PlayerView,
  ResultsView,
  RoomView,
  ServerMsg,
  StandingView,
  TickPayload,
  Timings,
  Tone,
} from '../shared/types.ts';
import { ELVES, KRAMPUS_AVATAR, KRAMPUS_NAME } from './bots.ts';
import { FEED_LIMIT, KICKOFF_PRICE, MAX_SEATS, MIN_SEATS, ROUNDS } from './config.ts';
import { available, capFor, chooseCaptain, choosePick, snakeSeat, type DraftStyle } from './draft.ts';
import { EVENTS, EVENT_ORDER } from './events.ts';
import { drawGift, fruitcakeRoast, GIFTS } from './gifts.ts';
import {
  AI_MIN_GAP_MS,
  AI_TIMEOUT_MS,
  rulesDecision,
  type KrampusBrain,
  type KrampusContext,
  type KrampusDecision,
} from './krampus.ts';
import { kickoffPrices, preMarketChange, preMarketHistory, shockPrices, stepPrices, type MarketModifier } from './market.ts';
import { Rng } from './rng.ts';
import { applyCoalHit, scoreTick, totalScore, type ScoreEffect } from './scoring.ts';

export interface HeldGift {
  id: string;
  kind: GiftKind;
  dealtAt: number;
  expiresAt: number;
  /** Bots plan when to send. */
  sendAt: number | null;
}

export interface PlayerState {
  id: string;
  clientId: string | null;
  name: string;
  avatar: string;
  kind: PlayerKind;
  style: DraftStyle | null;
  connected: boolean;
  picks: string[];
  captain: string | null;
  captainSwitched: boolean;
  pickPoints: Record<string, number>;
  effects: ScoreEffect[];
  gift: HeldGift | null;
  giftsSent: number;
  giftsReceived: number;
}

interface Flight {
  id: string;
  from: string;
  to: string;
  kind: GiftKind;
  sentAt: number;
  unwrapAt: number;
  auto: boolean;
  unwrapped: boolean;
  ticker: string | null;
  text: string | null;
}

interface ActiveEvent {
  id: string;
  kind: EventKind;
  startTick: number;
  untilTick: number;
}

interface DraftState {
  order: string[];
  pickIndex: number;
  pickEndsAt: number;
  botActAt: number;
  owners: Record<string, string[]>;
  cap: number;
  log: { playerId: string; ticker: string; auto: boolean }[];
  krampus: { pickIndex: number; decision: KrampusDecision | null } | null;
}

interface LiveState {
  startedAt: number;
  tick: number;
  nextTickAt: number;
  modifiers: MarketModifier[];
  events: ActiveEvent[];
  eventQueue: EventKind[];
  lastEvent: EventKind | null;
}

export interface RoomSnapshot {
  version: 1;
  savedRoomTime: number;
  data: Omit<RoomData, never>;
}

interface RoomData {
  code: string;
  seed: number;
  match: number;
  playNow: boolean;
  phase: RoomView['phase'];
  hostId: string | null;
  players: PlayerState[];
  phaseEndsAt: number | null;
  marketRng: number;
  gameRng: number;
  prices: Record<string, number>;
  preHistory: Record<string, number[]>;
  history: Record<string, number[]>;
  draft: DraftState | null;
  live: LiveState | null;
  flights: Flight[];
  feed: FeedItem[];
  feedSeq: number;
  results: ResultsView | null;
  krampusTaunt: { text: string; at: number } | null;
  lastAiAt: number;
  createdAt: number;
  lastActivityAt: number;
  timings: Timings;
}

export interface RoomDeps {
  clock: () => number;
  brain: KrampusBrain | null;
  onResults?: (room: Room) => void;
  log?: (msg: string) => void;
}

let idCounter = 0;
function uid(prefix: string): string {
  idCounter = (idCounter + 1) % 1_000_000;
  return `${prefix}_${Date.now().toString(36)}${idCounter.toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
}

const GAME_RNG_SALT = 0x9e3779b9;

export class Room {
  d: RoomData;
  /** Wall clock minus room time. */
  offset = 0;
  spectators = 0;
  dirty = true;
  outbox: ServerMsg[] = [];
  private marketRng: Rng;
  private gameRng: Rng;
  private aiInFlight = false;
  private deps: RoomDeps;

  constructor(opts: { code: string; seed: number; playNow: boolean; timings: Timings }, deps: RoomDeps) {
    this.deps = deps;
    const now = deps.clock();
    this.marketRng = new Rng(opts.seed);
    this.gameRng = new Rng(opts.seed ^ GAME_RNG_SALT);
    this.d = {
      code: opts.code,
      seed: opts.seed,
      match: 1,
      playNow: opts.playNow,
      phase: 'lobby',
      hostId: null,
      players: [],
      phaseEndsAt: now + (opts.playNow ? opts.timings.playNowLobbyMs : opts.timings.lobbyMs),
      marketRng: 0,
      gameRng: 0,
      prices: kickoffPrices(),
      preHistory: {},
      history: {},
      draft: null,
      live: null,
      flights: [],
      feed: [],
      feedSeq: 0,
      results: null,
      krampusTaunt: null,
      lastAiAt: -Infinity,
      createdAt: now,
      lastActivityAt: now,
      timings: opts.timings,
    };
    this.d.preHistory = preMarketHistory(this.marketRng);
    this.addKrampus();
    // Play now: you, two elves and Krampus.
    if (opts.playNow) this.fillElves(MIN_SEATS - 2);
  }

  // -------------------------------------------------------------------------
  // Snapshots

  toSnapshot(): RoomSnapshot {
    this.d.marketRng = this.marketRng.state;
    this.d.gameRng = this.gameRng.state;
    return { version: 1, savedRoomTime: this.t(), data: structuredClone(this.d) };
  }

  static restore(snap: RoomSnapshot, deps: RoomDeps): Room {
    const d = snap.data;
    const room = new Room({ code: d.code, seed: d.seed, playNow: d.playNow, timings: d.timings }, deps);
    room.d = structuredClone(d);
    room.d.lastAiAt = Number.isFinite(room.d.lastAiAt) ? room.d.lastAiAt : -Infinity;
    room.marketRng = new Rng(d.marketRng);
    room.gameRng = new Rng(d.gameRng);
    room.offset = deps.clock() - snap.savedRoomTime;
    for (const p of room.d.players) if (p.kind === 'human') p.connected = false;
    room.dirty = true;
    return room;
  }

  // -------------------------------------------------------------------------
  // Basics

  get code(): string {
    return this.d.code;
  }

  get phase(): RoomView['phase'] {
    return this.d.phase;
  }

  t(): number {
    return this.deps.clock() - this.offset;
  }

  private wall(t: number): number;
  private wall(t: number | null): number | null;
  private wall(t: number | null): number | null {
    return t === null ? null : t + this.offset;
  }

  player(id: string): PlayerState | undefined {
    return this.d.players.find((p) => p.id === id);
  }

  humans(): PlayerState[] {
    return this.d.players.filter((p) => p.kind === 'human');
  }

  connectedHumans(): PlayerState[] {
    return this.humans().filter((p) => p.connected);
  }

  lastActivityAt(): number {
    return this.d.lastActivityAt + this.offset;
  }

  private touch(): void {
    this.d.lastActivityAt = this.t();
  }

  private send(msg: ServerMsg): void {
    this.outbox.push(msg);
  }

  private fx(fx: Fx): void {
    this.send({ t: 'fx', now: 0, fx });
  }

  private feed(type: FeedItem['type'], text: string, tone: Tone, actor?: string): void {
    this.d.feedSeq += 1;
    this.d.feed.push({ id: this.d.feedSeq, at: this.wall(this.t()), type, text, tone, actor });
    if (this.d.feed.length > FEED_LIMIT) this.d.feed.splice(0, this.d.feed.length - FEED_LIMIT);
    this.dirty = true;
  }

  private newPlayer(kind: PlayerKind, name: string, avatar: string, style: DraftStyle | null, clientId: string | null): PlayerState {
    return {
      id: uid(kind === 'human' ? 'p' : kind === 'elf' ? 'e' : 'k'),
      clientId,
      name,
      avatar,
      kind,
      style,
      connected: kind !== 'human',
      picks: [],
      captain: null,
      captainSwitched: false,
      pickPoints: {},
      effects: [],
      gift: null,
      giftsSent: 0,
      giftsReceived: 0,
    };
  }

  private addKrampus(): void {
    this.d.players.push(this.newPlayer('krampus', KRAMPUS_NAME, KRAMPUS_AVATAR, { kind: 'krampus' }, null));
  }

  private fillElves(count: number): void {
    const used = new Set(this.d.players.map((p) => p.name));
    const pool = this.gameRng.shuffle(ELVES).filter((e) => !used.has(e.name));
    for (let i = 0; i < count && pool[i]; i++) {
      const e = pool[i];
      this.d.players.push(this.newPlayer('elf', e.name, e.avatar, e.style, null));
    }
    this.dirty = true;
  }

  // -------------------------------------------------------------------------
  // Membership

  /** Seats a human, or reconnects one by client id. Returns null if the room is full or already playing. */
  join(clientId: string, name: string, avatar: string): PlayerState | null {
    this.touch();
    const existing = this.d.players.find((p) => p.clientId === clientId);
    if (existing) {
      existing.connected = true;
      if (this.d.phase === 'lobby') {
        existing.name = name;
        existing.avatar = avatar;
      }
      if (!this.d.hostId || !this.player(this.d.hostId)?.connected) this.d.hostId = existing.id;
      this.dirty = true;
      return existing;
    }
    if (this.d.phase !== 'lobby') return null;
    const seated = this.d.players.length;
    if (seated >= MAX_SEATS) {
      // Swap out an elf so a real human can play.
      const elfIdx = this.d.players.findIndex((p) => p.kind === 'elf');
      if (elfIdx === -1) return null;
      this.d.players.splice(elfIdx, 1);
    }
    const p = this.newPlayer('human', name, avatar, null, clientId);
    p.connected = true;
    this.d.players.push(p);
    if (!this.d.hostId || !this.player(this.d.hostId)?.connected) this.d.hostId = p.id;
    this.feed('join', `${name} joined the room`, 'neutral', p.id);
    this.dirty = true;
    return p;
  }

  setConnected(playerId: string, connected: boolean): void {
    const p = this.player(playerId);
    if (!p || p.kind !== 'human') return;
    p.connected = connected;
    if (!connected && this.d.hostId === playerId) {
      const next = this.connectedHumans()[0];
      if (next) this.d.hostId = next.id;
    }
    if (!connected && this.d.phase === 'lobby' && !this.d.playNow) {
      // Free the seat in the lobby. During a match the seat stays and the
      // server plays it with auto-picks until they come back.
      this.d.players = this.d.players.filter((x) => x.id !== playerId);
      if (this.d.hostId === playerId) this.d.hostId = this.connectedHumans()[0]?.id ?? null;
    }
    this.dirty = true;
  }

  // -------------------------------------------------------------------------
  // Intents

  start(playerId: string): string | null {
    if (this.d.phase !== 'lobby') return 'The match has already started';
    if (this.d.hostId !== playerId) return 'Only the host can start';
    this.startDraft();
    return null;
  }

  pick(playerId: string, ticker: string): string | null {
    const dr = this.d.draft;
    if (this.d.phase !== 'draft' || !dr) return 'Not drafting right now';
    if (this.turnPlayerId() !== playerId) return 'Not your turn';
    if (!available(dr.owners, dr.cap, playerId).includes(ticker)) return 'That stock is gone';
    this.touch();
    this.applyPick(playerId, ticker, false);
    return null;
  }

  setCaptain(playerId: string, ticker: string): string | null {
    const p = this.player(playerId);
    if (!p) return 'Not in this room';
    if (!p.picks.includes(ticker)) return 'Captain must be one of your picks';
    this.touch();
    if (this.d.phase === 'captain') {
      p.captain = ticker;
      this.dirty = true;
      return null;
    }
    if (this.d.phase === 'live') {
      if (p.captainSwitched) return 'You already used your captain switch';
      if (p.captain === ticker) return 'That stock already wears the armband';
      p.captain = ticker;
      p.captainSwitched = true;
      this.feed('captain', `${p.name} moved the armband to $${ticker}`, 'gold', p.id);
      this.dirty = true;
      return null;
    }
    return 'Captains are chosen after the draft';
  }

  sendGift(playerId: string, to: string, auto = false): string | null {
    const from = this.player(playerId);
    const target = this.player(to);
    if (this.d.phase !== 'live' || !this.d.live) return 'Gifts only move during the live market';
    if (!from?.gift) return 'You have no gift to give';
    if (!target || target.id === from.id) return 'Pick a rival';
    if (this.d.live.tick >= this.d.timings.liveTicks - 4) return 'The gift shop is closed';
    this.touch();
    const now = this.t();
    const flight: Flight = {
      id: from.gift.id,
      from: from.id,
      to: target.id,
      kind: from.gift.kind,
      sentAt: now,
      unwrapAt: now + this.d.timings.unwrapMs,
      auto,
      unwrapped: false,
      ticker: null,
      text: null,
    };
    from.gift = null;
    from.giftsSent += 1;
    this.d.flights.push(flight);
    this.fx({ kind: 'gift_sent', flight: this.flightView(flight) });
    this.feed('gift', auto ? `${from.name}'s gift slipped to ${target.name}` : `${from.name} sent ${target.name} a mystery gift`, 'neutral', from.id);
    this.dirty = true;
    return null;
  }

  cheer(name: string, emoji: string): void {
    this.fx({ kind: 'cheer', emoji, name });
  }

  rematch(playerId: string): string | null {
    if (this.d.phase !== 'results') return 'The match is still running';
    if (!this.player(playerId)) return 'Not in this room';
    this.touch();
    const seed = (this.marketRng.state ^ Date.now()) >>> 0;
    this.d.seed = seed;
    this.marketRng = new Rng(seed);
    this.gameRng = new Rng(seed ^ GAME_RNG_SALT);
    this.d.match += 1;
    this.d.phase = 'lobby';
    this.d.phaseEndsAt = this.t() + this.d.timings.rematchLobbyMs;
    this.d.players = this.d.players.filter((p) => p.kind !== 'human' || p.connected);
    for (const p of this.d.players) {
      p.picks = [];
      p.captain = null;
      p.captainSwitched = false;
      p.pickPoints = {};
      p.effects = [];
      p.gift = null;
      p.giftsSent = 0;
      p.giftsReceived = 0;
    }
    if (!this.player(this.d.hostId ?? '')) this.d.hostId = this.connectedHumans()[0]?.id ?? null;
    this.d.prices = kickoffPrices();
    this.d.preHistory = preMarketHistory(this.marketRng);
    this.d.history = {};
    this.d.draft = null;
    this.d.live = null;
    this.d.flights = [];
    this.d.results = null;
    this.feed('system', `Rematch! Match ${this.d.match} starts soon`, 'gold');
    this.dirty = true;
    return null;
  }

  // -------------------------------------------------------------------------
  // Draft

  private startDraft(): void {
    const seatsWanted = Math.max(MIN_SEATS, this.d.players.length);
    if (this.d.players.length < seatsWanted) this.fillElves(seatsWanted - this.d.players.length);
    const order = this.gameRng.shuffle(this.d.players.map((p) => p.id));
    const now = this.t();
    this.d.phase = 'draft';
    this.d.phaseEndsAt = null;
    this.d.draft = {
      order,
      pickIndex: 0,
      pickEndsAt: now + this.d.timings.pickMs,
      botActAt: now,
      owners: {},
      cap: capFor(order.length),
      log: [],
      krampus: null,
    };
    this.feed('system', `Draft is on. ${ROUNDS} rounds, snake order`, 'gold');
    this.beginTurn();
  }

  turnPlayerId(): string | null {
    const dr = this.d.draft;
    if (!dr || dr.pickIndex >= dr.order.length * ROUNDS) return null;
    return dr.order[snakeSeat(dr.pickIndex, dr.order.length)];
  }

  private beginTurn(): void {
    const dr = this.d.draft!;
    const now = this.t();
    dr.pickEndsAt = now + this.d.timings.pickMs;
    const pid = this.turnPlayerId();
    const p = pid ? this.player(pid) : undefined;
    const { botPickMinMs, botPickMaxMs } = this.d.timings;
    dr.botActAt = now + this.gameRng.range(botPickMinMs, botPickMaxMs);
    dr.krampus = null;
    if (p?.kind === 'krampus') {
      dr.krampus = { pickIndex: dr.pickIndex, decision: null };
      this.askKrampus('draft');
    }
    this.dirty = true;
  }

  private applyPick(playerId: string, ticker: string, auto: boolean): void {
    const dr = this.d.draft!;
    const p = this.player(playerId)!;
    p.picks.push(ticker);
    p.pickPoints[ticker] = 0;
    (dr.owners[ticker] ??= []).push(playerId);
    dr.log.push({ playerId, ticker, auto });
    this.fx({ kind: 'pick', playerId, ticker, auto });
    if (p.kind === 'human') {
      this.feed('pick', `${p.name} drafted $${ticker}${auto ? ' (auto)' : ''}`, 'neutral', p.id);
    }
    dr.pickIndex += 1;
    if (dr.pickIndex >= dr.order.length * ROUNDS) {
      this.startCaptain();
    } else {
      this.beginTurn();
    }
  }

  private autoPickFor(p: PlayerState, useStyle: boolean): string {
    const dr = this.d.draft!;
    const opts = available(dr.owners, dr.cap, p.id);
    return choosePick(opts, this.d.preHistory, p.picks, useStyle && p.style ? p.style : { kind: 'best' }, useStyle ? this.gameRng : null);
  }

  private updateDraft(now: number): void {
    const dr = this.d.draft;
    if (!dr) return;
    const pid = this.turnPlayerId();
    if (!pid) return;
    const p = this.player(pid)!;
    if (p.kind === 'elf' && now >= dr.botActAt) {
      this.applyPick(p.id, this.autoPickFor(p, true), false);
      return;
    }
    if (p.kind === 'krampus' && now >= dr.botActAt) {
      const k = dr.krampus;
      const waitedLongEnough = now >= dr.botActAt + AI_TIMEOUT_MS || !this.aiInFlight;
      if (k?.decision || waitedLongEnough) {
        const opts = available(dr.owners, dr.cap, p.id);
        let choice = k?.decision?.pick;
        let taunt = k?.decision?.taunt;
        if (!choice || !opts.includes(choice)) {
          const fb = rulesDecision(this.krampusContext('draft'), this.gameRng);
          choice = fb.pick && opts.includes(fb.pick) ? fb.pick : this.autoPickFor(p, true);
          taunt = fb.pick === choice ? fb.taunt : `$${choice} belongs to Krampus now.`;
        }
        this.applyPick(p.id, choice, false);
        this.krampusSays(taunt ?? `$${choice} belongs to Krampus now.`);
        return;
      }
    }
    const away = p.kind === 'human' && !p.connected && now >= dr.botActAt;
    if (now >= dr.pickEndsAt || away) {
      this.applyPick(p.id, this.autoPickFor(p, false), true);
    }
  }

  // -------------------------------------------------------------------------
  // Captain

  private startCaptain(): void {
    this.d.phase = 'captain';
    this.d.phaseEndsAt = this.t() + this.d.timings.captainMs;
    for (const p of this.d.players) {
      if (p.kind !== 'human') p.captain = chooseCaptain(p.picks, this.d.preHistory);
    }
    this.feed('system', 'Pick a captain. The antler armband doubles its score', 'gold');
    this.dirty = true;
  }

  private updateCaptain(now: number): void {
    const humansReady = this.humans().every((p) => p.captain || !p.connected);
    const end = this.d.phaseEndsAt ?? now;
    if (humansReady && this.humans().some((p) => p.connected) && end - now > 1_500) {
      // Everyone chose: skip the rest of the countdown.
      this.d.phaseEndsAt = now + 1_500;
      this.dirty = true;
    }
    if (now >= (this.d.phaseEndsAt ?? now)) {
      for (const p of this.d.players) {
        if (!p.captain) p.captain = chooseCaptain(p.picks, this.d.preHistory);
      }
      this.startLive();
    }
  }

  // -------------------------------------------------------------------------
  // Live market

  private startLive(): void {
    const now = this.t();
    this.d.phase = 'live';
    this.d.phaseEndsAt = now + this.d.timings.liveTicks * this.d.timings.tickMs;
    this.d.prices = kickoffPrices();
    this.d.history = Object.fromEntries(SYMBOLS.map((s) => [s, [KICKOFF_PRICE]]));
    const queue = this.marketRng.shuffle(EVENT_ORDER);
    this.d.live = {
      startedAt: now,
      tick: 0,
      nextTickAt: now + this.d.timings.tickMs,
      modifiers: [],
      events: [],
      eventQueue: queue,
      lastEvent: null,
    };
    for (const p of this.d.players) {
      p.pickPoints = Object.fromEntries(p.picks.map((t) => [t, 0]));
    }
    this.feed('system', 'Opening bell! Every stock starts at 100.00', 'gold');
    this.krampusSays('Ring the bell. Let the suffering begin.');
    this.dirty = true;
  }

  private tickTime(tick: number): number {
    return this.d.live!.startedAt + tick * this.d.timings.tickMs;
  }

  private doTick(): void {
    const live = this.d.live!;
    const tm = this.d.timings;
    live.tick += 1;
    const tick = live.tick;

    const eventIdx = tm.eventTicks.indexOf(tick);
    if (eventIdx !== -1) this.fireEvent(live.eventQueue[eventIdx % live.eventQueue.length], tick);

    const prev = { ...this.d.prices };
    stepPrices(this.d.prices, this.marketRng, live.modifiers, tick);
    for (const s of SYMBOLS) this.d.history[s].push(this.d.prices[s]);

    for (const p of this.d.players) scoreTick(p, prev, this.d.prices, tick, this.gameRng);

    // Drop finished effects and modifiers.
    live.modifiers = live.modifiers.filter((m) => m.untilTick >= tick);
    const before = live.events.length;
    live.events = live.events.filter((e) => e.untilTick >= tick);
    if (live.events.length !== before) this.dirty = true;
    for (const p of this.d.players) {
      const n = p.effects.length;
      p.effects = p.effects.filter((e) => e.untilTick >= tick);
      if (p.effects.length !== n) this.dirty = true;
    }

    if (tm.giftDealTicks.includes(tick)) this.dealGifts();
    // Krampus loop: every 10s it reads the room. It speaks every other
    // loop, or right away when a market event is running.
    if (tick % tm.krampusLoopTicks === 0 && tick < tm.liveTicks) {
      const speak = (tick / tm.krampusLoopTicks) % 2 === 0 || live.events.length > 0;
      if (speak) this.askKrampus('live');
    }

    this.send({ t: 'tick', now: 0, tick: this.tickPayload() });

    if (tick >= tm.liveTicks) this.endMatch();
  }

  private fireEvent(kind: EventKind, tick: number): void {
    const live = this.d.live!;
    const def = EVENTS[kind];
    if (def.shock) shockPrices(this.d.prices, this.marketRng, def.shock[0], def.shock[1]);
    if (def.modifier) live.modifiers.push({ ...def.modifier, untilTick: tick + def.ticks - 1 });
    const ev: ActiveEvent = { id: uid('ev'), kind, startTick: tick, untilTick: tick + def.ticks - 1 };
    live.events.push(ev);
    live.lastEvent = kind;
    this.fx({ kind: 'event', event: this.eventView(ev) });
    this.feed('event', `${def.emoji} ${def.title}: ${def.blurb}`, kind === 'crash' || kind === 'strike' ? 'bad' : 'gold');
    this.dirty = true;
  }

  private dealGifts(): void {
    const now = this.t();
    const ids: string[] = [];
    for (const p of this.d.players) {
      if (p.gift) continue;
      const kind = drawGift(this.gameRng);
      const sendAt =
        p.kind === 'krampus'
          ? now + this.gameRng.range(1_500, 3_500)
          : p.kind === 'elf'
            ? now + this.gameRng.range(3_000, 9_000)
            : null;
      p.gift = { id: uid('g'), kind, dealtAt: now, expiresAt: now + this.d.timings.giftHoldMs, sendAt };
      ids.push(p.id);
    }
    this.fx({ kind: 'deal', playerIds: ids });
    this.feed('gift', 'The sack opens. Everyone got a sealed gift to give away', 'gold');
    this.dirty = true;
  }

  /** Current standings, best first. */
  standings(): PlayerState[] {
    return this.d.players.slice().sort((a, b) => totalScore(b) - totalScore(a));
  }

  private giftTargetFor(p: PlayerState): string {
    const rivals = this.standings().filter((x) => x.id !== p.id);
    if (p.kind === 'krampus') return rivals[0].id; // always the leader
    if (p.kind === 'elf' && this.gameRng.next() < 0.5) return rivals[0].id;
    return this.gameRng.pick(rivals).id;
  }

  private updateGifts(now: number): void {
    for (const p of this.d.players) {
      const g = p.gift;
      if (!g) continue;
      if (g.sendAt !== null && now >= g.sendAt) {
        const to = this.giftTargetFor(p);
        const err = this.sendGift(p.id, to);
        if (err) p.gift = null;
        else if (p.kind === 'krampus') this.krampusSays(`A little something for you, ${this.player(to)!.name}.`);
      } else if (now >= g.expiresAt) {
        if (this.sendGift(p.id, this.giftTargetFor(p), true)) p.gift = null;
      }
    }
    for (const f of this.d.flights) {
      if (!f.unwrapped && now >= f.unwrapAt) this.unwrap(f);
    }
    // Keep only recent flights in the view.
    const before = this.d.flights.length;
    this.d.flights = this.d.flights.filter((f) => !f.unwrapped || now - f.unwrapAt < 6_000);
    if (before !== this.d.flights.length) this.dirty = true;
  }

  private unwrap(f: Flight): void {
    const live = this.d.live!;
    const to = this.player(f.to)!;
    const from = this.player(f.from)!;
    const def = GIFTS[f.kind];
    const tick = live.tick;
    f.unwrapped = true;
    to.giftsReceived += 1;
    let ticker: string | null = null;
    if (f.kind === 'coal' || f.kind === 'rush') ticker = this.gameRng.pick(to.picks);
    if (f.kind === 'coal' && ticker) applyCoalHit(to, ticker, tick);
    if (def.ticks > 0) {
      // Effects start on the next tick.
      to.effects.push({ kind: f.kind, ticker, fromTick: tick + 1, untilTick: tick + def.ticks });
    }
    f.ticker = ticker;
    f.text =
      f.kind === 'fruitcake'
        ? fruitcakeRoast(this.gameRng, from.name)
        : def.line.replace('{pick}', ticker ? `$${ticker}` : 'A pick').replace('{to}', to.name);
    this.fx({ kind: 'unwrap', flight: this.flightView(f) });
    const tone: Tone = def.backfire ? 'good' : f.kind === 'fruitcake' ? 'neutral' : 'bad';
    this.feed('gift', `${def.emoji} ${to.name} unwrapped ${def.name}. ${f.text}`, tone, to.id);
    if (from.kind === 'krampus' && def.backfire) this.krampusSays('A golden star?! Who packed my sack?');
    if (to.kind === 'krampus' && !def.backfire && f.kind !== 'fruitcake') this.krampusSays(`${from.name} dares to gift Krampus? Noted.`);
    this.dirty = true;
  }

  private endMatch(): void {
    const now = this.t();
    this.d.phase = 'results';
    this.d.phaseEndsAt = null;
    for (const p of this.d.players) p.gift = null;
    this.d.flights = [];
    const ranked = this.standings();
    const standings: StandingView[] = ranked.map((p, i) => {
      const picks = p.picks.map((t) => ({
        ticker: t,
        pct: (this.d.prices[t] / KICKOFF_PRICE - 1) * 100,
        points: Math.round(p.pickPoints[t] ?? 0),
      }));
      const sorted = picks.slice().sort((a, b) => b.points - a.points);
      return {
        playerId: p.id,
        rank: i + 1,
        score: Math.round(totalScore(p)),
        best: sorted[0] ?? null,
        worst: sorted[sorted.length - 1] ?? null,
      };
    });
    this.d.results = { endedAt: this.wall(now), standings };
    const winner = ranked[0];
    this.fx({ kind: 'final_bell' });
    this.feed('system', `Final bell! ${winner.name} wins with ${Math.round(totalScore(winner))} pts`, 'gold', winner.id);
    this.krampusSays(winner.kind === 'krampus' ? 'Krampus wins. As foretold in the old songs.' : `Fine, ${winner.name}. Enjoy it. I will be back.`);
    this.dirty = true;
    this.deps.onResults?.(this);
  }

  // -------------------------------------------------------------------------
  // The Krampus agent: read the room, decide, act.

  krampusContext(phase: 'draft' | 'live'): KrampusContext {
    const k = this.d.players.find((p) => p.kind === 'krampus')!;
    const ctx: KrampusContext = {
      phase,
      squad: k.picks,
      leaderboard: this.standings().map((p) => ({
        name: p.name.slice(0, 16),
        score: Math.round(totalScore(p)),
        isKrampus: p.kind === 'krampus',
      })),
    };
    if (phase === 'draft' && this.d.draft) {
      ctx.available = available(this.d.draft.owners, this.d.draft.cap, k.id).map((s) => {
        const t = TICKER_BY_SYMBOL[s];
        return {
          symbol: s,
          name: t.name,
          sector: t.sector,
          tier: t.tier,
          preMarketPct: Math.round(preMarketChange(this.d.preHistory[s]) * 1000) / 10,
        };
      });
    }
    if (phase === 'live' && this.d.live) {
      ctx.secondsLeft = Math.max(0, this.d.timings.liveTicks - this.d.live.tick);
      ctx.lastEvent = this.d.live.events.length ? this.d.live.lastEvent : null;
    }
    return ctx;
  }

  private askKrampus(phase: 'draft' | 'live'): void {
    const ctx = this.krampusContext(phase);
    const now = this.t();
    const brain = this.deps.brain;
    const pickIndex = this.d.draft?.pickIndex ?? -1;
    const apply = (dec: KrampusDecision) => {
      if (phase === 'draft') {
        const k = this.d.draft?.krampus;
        if (this.d.phase === 'draft' && k && k.pickIndex === pickIndex) k.decision = dec;
      } else if (this.d.phase === 'live') {
        this.krampusSays(dec.taunt);
      }
    };
    if (!brain || this.aiInFlight || now - this.d.lastAiAt < AI_MIN_GAP_MS) {
      apply(rulesDecision(ctx, this.gameRng));
      return;
    }
    this.d.lastAiAt = now;
    this.aiInFlight = true;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), AI_TIMEOUT_MS);
    brain
      .decide(ctx, ctrl.signal)
      .then(apply)
      .catch((err: unknown) => {
        this.deps.log?.(`krampus fallback: ${err instanceof Error ? err.message : String(err)}`);
        apply(rulesDecision(ctx, this.gameRng));
      })
      .finally(() => {
        clearTimeout(timer);
        this.aiInFlight = false;
      });
  }

  private krampusSays(text: string): void {
    const k = this.d.players.find((p) => p.kind === 'krampus');
    this.d.krampusTaunt = { text, at: this.wall(this.t()) };
    this.fx({ kind: 'taunt', text });
    this.feed('taunt', text, 'krampus', k?.id);
  }

  // -------------------------------------------------------------------------
  // Clock

  update(): void {
    const now = this.t();
    switch (this.d.phase) {
      case 'lobby':
        if (this.d.phaseEndsAt !== null && now >= this.d.phaseEndsAt) {
          if (this.connectedHumans().length > 0) this.startDraft();
          else this.d.phaseEndsAt = now + this.d.timings.lobbyMs;
        }
        break;
      case 'draft':
        this.updateDraft(now);
        break;
      case 'captain':
        this.updateCaptain(now);
        break;
      case 'live': {
        const live = this.d.live!;
        let steps = 0;
        while (this.d.phase === 'live' && now >= live.nextTickAt && steps < 5) {
          this.doTick();
          live.nextTickAt += this.d.timings.tickMs;
          steps += 1;
        }
        if (this.d.phase === 'live') this.updateGifts(now);
        break;
      }
      case 'results':
        break;
    }
  }

  // -------------------------------------------------------------------------
  // Views

  private flightView(f: Flight): GiftFlight {
    return {
      id: f.id,
      from: f.from,
      to: f.to,
      sentAt: this.wall(f.sentAt),
      unwrapAt: this.wall(f.unwrapAt),
      auto: f.auto,
      kind: f.unwrapped ? f.kind : null,
      ticker: f.unwrapped ? f.ticker : null,
      text: f.unwrapped ? f.text : null,
    };
  }

  private eventView(e: ActiveEvent): MarketEventView {
    const def = EVENTS[e.kind];
    return {
      id: e.id,
      kind: e.kind,
      title: def.title,
      blurb: def.blurb,
      startedAt: this.wall(this.tickTime(e.startTick)),
      endsAt: this.wall(this.tickTime(e.untilTick)),
    };
  }

  private playerView(p: PlayerState): PlayerView {
    const live = this.d.live;
    return {
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      kind: p.kind,
      isHost: p.id === this.d.hostId,
      connected: p.connected,
      picks: p.picks,
      captain: p.captain,
      captainSwitched: p.captainSwitched,
      score: Math.round(totalScore(p)),
      pickScores: Object.fromEntries(p.picks.map((t) => [t, Math.round(p.pickPoints[t] ?? 0)])),
      gift: p.gift ? { id: p.gift.id, expiresAt: this.wall(p.gift.expiresAt) } : null,
      effects: live
        ? p.effects
            .filter((e) => e.untilTick >= live.tick)
            .map((e) => ({ kind: e.kind, ticker: e.ticker, endsAt: this.wall(this.tickTime(e.untilTick)) }))
        : [],
      giftsSent: p.giftsSent,
      giftsReceived: p.giftsReceived,
    };
  }

  tickPayload(): TickPayload {
    return {
      tick: this.d.live?.tick ?? 0,
      prices: this.d.prices,
      scores: Object.fromEntries(
        this.d.players.map((p) => [
          p.id,
          {
            score: Math.round(totalScore(p)),
            pickScores: Object.fromEntries(p.picks.map((t) => [t, Math.round(p.pickPoints[t] ?? 0)])),
          },
        ]),
      ),
    };
  }

  /** `full` includes the live price history, sent on join and reconnect only. */
  view(full = false): RoomView {
    const d = this.d;
    const live = d.live;
    const dr = d.draft;
    const tm = d.timings;
    const nextEventTick = live ? tm.eventTicks.find((t) => t > live.tick) : undefined;
    const nextGiftTick = live ? tm.giftDealTicks.find((t) => t > live.tick) : undefined;
    return {
      code: d.code,
      match: d.match,
      seed: d.seed,
      phase: d.phase,
      playNow: d.playNow,
      maxSeats: MAX_SEATS,
      minSeats: MIN_SEATS,
      hostId: d.hostId,
      players: d.players.map((p) => this.playerView(p)),
      spectators: this.spectators,
      phaseEndsAt: this.wall(d.phaseEndsAt),
      liveStartedAt: live ? this.wall(live.startedAt) : null,
      liveTick: live?.tick ?? 0,
      prices: d.prices,
      preHistory: d.preHistory,
      history: full ? d.history : {},
      draft: dr
        ? {
            order: dr.order,
            pickIndex: dr.pickIndex,
            totalPicks: dr.order.length * ROUNDS,
            turnPlayerId: this.turnPlayerId(),
            pickEndsAt: this.wall(dr.pickEndsAt),
            owners: dr.owners,
            cap: dr.cap,
            log: dr.log,
          }
        : null,
      events: live ? live.events.map((e) => this.eventView(e)) : [],
      nextEventAt: live && nextEventTick !== undefined ? this.wall(this.tickTime(nextEventTick)) : null,
      nextGiftAt: live && nextGiftTick !== undefined ? this.wall(this.tickTime(nextGiftTick)) : null,
      flights: d.flights.map((f) => this.flightView(f)),
      feed: d.feed,
      results: d.results,
      timings: tm,
      krampusTaunt: d.krampusTaunt,
    };
  }

  /** Takes queued messages, stamping wall-clock time. */
  drain(): ServerMsg[] {
    const now = this.deps.clock();
    const out = this.outbox.map((m) => ({ ...m, now }));
    this.outbox = [];
    return out;
  }
}
