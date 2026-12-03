// Shared between the Netlify Server and the browser. The server is the only
// place that computes prices and scores; clients only render these views.

export type Phase = 'lobby' | 'draft' | 'captain' | 'live' | 'results';
export type PlayerKind = 'human' | 'elf' | 'krampus';
export type GiftKind = 'coal' | 'globe' | 'star' | 'rush' | 'fruitcake';
export type EventKind = 'rally' | 'crash' | 'strike' | 'cocoa' | 'frenzy' | 'silent';
export type Tone = 'good' | 'bad' | 'neutral' | 'krampus' | 'gold';

export interface Timings {
  /** Lobby auto-start for created rooms. */
  lobbyMs: number;
  /** Lobby countdown for Play now rooms. */
  playNowLobbyMs: number;
  /** Lobby countdown after a rematch. */
  rematchLobbyMs: number;
  pickMs: number;
  captainMs: number;
  tickMs: number;
  liveTicks: number;
  eventTicks: number[];
  giftDealTicks: number[];
  giftHoldMs: number;
  unwrapMs: number;
  botPickMinMs: number;
  botPickMaxMs: number;
  krampusLoopTicks: number;
}

export interface PlayerEffectView {
  kind: GiftKind;
  ticker: string | null;
  endsAt: number;
}

export interface PlayerView {
  id: string;
  name: string;
  avatar: string;
  kind: PlayerKind;
  isHost: boolean;
  connected: boolean;
  picks: string[];
  captain: string | null;
  captainSwitched: boolean;
  score: number;
  pickScores: Record<string, number>;
  /** Holding a sealed gift. Nobody, not even the holder, sees what is inside. */
  gift: { id: string; expiresAt: number } | null;
  effects: PlayerEffectView[];
  giftsSent: number;
  giftsReceived: number;
}

export interface MarketEventView {
  id: string;
  kind: EventKind;
  title: string;
  blurb: string;
  startedAt: number;
  endsAt: number;
}

export interface GiftFlight {
  id: string;
  from: string;
  to: string;
  sentAt: number;
  unwrapAt: number;
  auto: boolean;
  /** Only filled in once the gift has been unwrapped. */
  kind: GiftKind | null;
  ticker: string | null;
  text: string | null;
}

export interface FeedItem {
  id: number;
  at: number;
  type: 'event' | 'gift' | 'taunt' | 'pick' | 'join' | 'system' | 'captain' | 'cheer';
  text: string;
  tone: Tone;
  actor?: string;
}

export interface DraftView {
  order: string[];
  pickIndex: number;
  totalPicks: number;
  turnPlayerId: string | null;
  pickEndsAt: number;
  owners: Record<string, string[]>;
  cap: number;
  log: { playerId: string; ticker: string; auto: boolean }[];
}

export interface PickResult {
  ticker: string;
  pct: number;
  points: number;
}

export interface StandingView {
  playerId: string;
  rank: number;
  score: number;
  best: PickResult | null;
  worst: PickResult | null;
}

export interface ResultsView {
  endedAt: number;
  standings: StandingView[];
}

export interface RoomView {
  code: string;
  match: number;
  seed: number;
  phase: Phase;
  playNow: boolean;
  maxSeats: number;
  minSeats: number;
  hostId: string | null;
  players: PlayerView[];
  spectators: number;
  phaseEndsAt: number | null;
  liveStartedAt: number | null;
  liveTick: number;
  prices: Record<string, number>;
  /** Pre-market walk shown on the draft board. Ends at 100. */
  preHistory: Record<string, number[]>;
  /** One point per live tick, starting at 100. */
  history: Record<string, number[]>;
  draft: DraftView | null;
  events: MarketEventView[];
  nextEventAt: number | null;
  nextGiftAt: number | null;
  flights: GiftFlight[];
  feed: FeedItem[];
  results: ResultsView | null;
  timings: Timings;
  krampusTaunt: { text: string; at: number } | null;
}

export interface DailyEntry {
  name: string;
  avatar: string;
  score: number;
  code: string;
  at: number;
}

// ---------------------------------------------------------------------------
// Messages

export type JoinMode = 'playnow' | 'create' | 'join' | 'watch';

export type ClientMsg =
  | { t: 'join'; mode: JoinMode; code?: string; name: string; avatar: string; clientId: string }
  | { t: 'start' }
  | { t: 'pick'; ticker: string }
  | { t: 'captain'; ticker: string }
  | { t: 'gift'; to: string }
  | { t: 'cheer'; emoji: string }
  | { t: 'rematch' }
  | { t: 'leave' }
  | { t: 'ping' };

export type Fx =
  | { kind: 'pick'; playerId: string; ticker: string; auto: boolean }
  | { kind: 'gift_sent'; flight: GiftFlight }
  | { kind: 'unwrap'; flight: GiftFlight }
  | { kind: 'event'; event: MarketEventView }
  | { kind: 'cheer'; emoji: string; name: string }
  | { kind: 'taunt'; text: string }
  | { kind: 'deal'; playerIds: string[] }
  | { kind: 'final_bell' };

export interface TickPayload {
  tick: number;
  prices: Record<string, number>;
  scores: Record<string, { score: number; pickScores: Record<string, number> }>;
}

export type ServerMsg =
  | { t: 'welcome'; now: number; you: string | null; role: 'player' | 'spectator'; room: RoomView }
  | { t: 'state'; now: number; room: RoomView }
  | { t: 'tick'; now: number; tick: TickPayload }
  | { t: 'fx'; now: number; fx: Fx }
  | { t: 'error'; now: number; message: string; code?: 'not_found' | 'full' | 'bad_request' }
  | { t: 'pong'; now: number };

export const CHEERS = ['🎉', '🔥', '🦌', '❄️', '🎁', '😱', '👏', '🚀'] as const;

export const AVATARS = ['⛄', '🦌', '🐧', '🎅', '🧦', '🍪', '🎄', '🔔', '🦊', '🐻‍❄️', '🕯️', '🍭'] as const;
