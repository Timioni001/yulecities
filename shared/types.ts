// Shared between the Netlify Server and the browser.
import type { Avatar, Hood, Stamp, Tune } from './hoods.ts';
import type { Design } from './design.ts';
import type { Occasion } from './occasions.ts';

export interface Blocks {
  title: string;
  marquee: string;
  welcome: string;
  about: string[];
  top5: string[];
  coolLinks: { label: string; blurb: string }[];
  guestbookPrompt: string;
}
export type BlockKey = keyof Blocks;
export const BLOCK_ORDER: BlockKey[] = ['title', 'marquee', 'welcome', 'about', 'top5', 'coolLinks', 'guestbookPrompt'];

/** What the giver tells us about the person. */
export interface Brief {
  name: string;
  loves: string[];
  joke: string;
  relation: string;
  from: string;
  hood: Hood;
  occasion: Occasion;
}

/** Everything the giver decides before wrapping. */
export interface Draft {
  brief: Brief;
  blocks: Blocks;
  palette: string;
  stamps: Stamp[];
  tune: Tune;
  hiddenNote: string;
  opensAt: string | null;
  /** A custom address, picked by the giver. */
  slug?: string;
  /** The writer's design for this person. Used when palette is "custom". */
  design?: Design;
}

/** Stored page. giftKey, editKey and ownerToken never leave the server, except to the person they belong to. */
export interface Page {
  slug: string;
  name: string;
  from: string;
  neighborhood: Hood;
  occasion?: Occasion;
  /** The writer's brief, so the maker can edit the page while it is wrapped. */
  brief?: Brief;
  blocks: Blocks;
  design?: Design;
  stamps: Stamp[];
  palette: string;
  tune: Tune;
  hiddenNote: string;
  wrapped: boolean;
  opensAt: string | null;
  createdAt: string;
  openedAt: string | null;
  hits: number;
  ringIndex: number;
  giftKey: string;
  ownerToken: string | null;
  /** Lets the giver manage the page from the console. */
  editKey?: string;
  /** The recipient's wishlist. Claims stay secret until revealAt. */
  wishlist?: Wish[];
  revealAt?: string | null;
  pinned?: boolean;
  seeded?: number;
}

/** A wrapped page as strangers see it: no contents at all. */
export interface WrappedView {
  wrapped: true;
  slug: string;
  name: string;
  from: string;
  neighborhood: Hood;
  occasion?: Occasion;
  palette: string;
  opensAt: string | null;
  createdAt: string;
  hits: number;
}

export type OpenView = Omit<Page, 'giftKey' | 'ownerToken' | 'editKey' | 'hiddenNote' | 'wrapped' | 'brief' | 'seeded' | 'wishlist'> & { wrapped: false };

/** Stored wish. The claimer's device id never leaves the server. */
/** A real item from a shop page, read by the server from the link. */
export interface Product {
  url: string;
  site: string;
  title?: string;
  image?: string;
  price?: string;
}

/** A group gift: friends chip in and pay the organiser directly. */
export interface Pot {
  target: number;
  currency: string;
  payLink: string;
  organiser: { clientId: string; name: string; avatar: Avatar };
  pledges: { clientId: string; name: string; avatar: Avatar; amount: number; at: string }[];
}

export interface PotView {
  target: number;
  currency: string;
  raised: number;
  count: number;
  payLink: string;
  payName: string;
  /** You started it, so you are the one buying. */
  organiser: boolean;
  organiserName: string;
  mine: number | null;
}

export interface Wish {
  id: string;
  text: string;
  product?: Product;
  pot?: Pot;
  createdAt: string;
  claim: { clientId: string; name: string; avatar: Avatar; at: string } | null;
}

/** A wish as one visitor sees it. Who claimed it shows only after the reveal. */
export interface WishView {
  id: string;
  text: string;
  product?: Product;
  /** Never shown to the page owner. */
  pot?: PotView;
  /** Everyone who chipped in, after the reveal. */
  chippers?: { name: string; avatar: Avatar }[];
  claimed: boolean;
  mine: boolean;
  by?: { name: string; avatar: Avatar };
}

export interface WishlistView {
  wishes: WishView[];
  revealAt: string | null;
  revealed: boolean;
}

export type WishOp =
  | { op: 'add'; text: string }
  | { op: 'remove'; id: string }
  | { op: 'claim'; id: string }
  | { op: 'unclaim'; id: string }
  | { op: 'reveal'; at: string | null }
  | { op: 'group'; id: string; target: number; currency: string; payLink: string }
  | { op: 'chip'; id: string; amount: number }
  | { op: 'unchip'; id: string };
export type PageView = WrappedView | OpenView;

export interface RingEntry {
  slug: string;
  name: string;
  title: string;
  neighborhood: Hood;
  palette: string;
  wrapped: boolean;
  hits: number;
  createdAt: string;
  occasion?: Occasion;
}

/** What the console shows to the giver (role maker) or the recipient (role owner). */
export interface ManageView {
  role: 'maker' | 'owner';
  slug: string;
  name: string;
  from: string;
  occasion: Occasion;
  neighborhood: Hood;
  palette: string;
  stamps: Stamp[];
  title: string;
  wrapped: boolean;
  opensAt: string | null;
  createdAt: string;
  openedAt: string | null;
  hits: number;
  guestbook: number;
  live: number;
  wishes: number;
  wishesClaimed: number;
  /** Only for the maker, while the page is wrapped. */
  giftKey?: string;
  draft?: Draft;
  canEdit: boolean;
  canDelete: boolean;
}

export interface GuestbookEntry {
  id: string;
  slug: string;
  name: string;
  avatar: Avatar;
  text: string;
  city?: string;
  owner?: boolean;
  at: string;
}

export interface Visitor {
  id: string;
  name: string;
  avatar: Avatar;
  city?: string;
  owner: boolean;
}

// ---------------------------------------------------------------------------
// Socket messages

export type ClientMsg =
  | { t: 'enter'; slug: string | null; name: string; avatar: Avatar; clientId: string; ownerToken?: string }
  | { t: 'sign'; text: string }
  | { t: 'snowball'; to: string }
  | { t: 'sparkle'; x: number; y: number }
  | ({ t: 'wish' } & WishOp)
  | { t: 'ping' };

export type ServerMsg =
  | { t: 'room'; you: string; slug: string | null; visitors: Visitor[]; hits: number; guestbook: GuestbookEntry[]; surfers: number }
  | { t: 'presence'; joined?: Visitor; left?: string }
  | { t: 'hits'; hits: number }
  | { t: 'guestbook'; entry: GuestbookEntry }
  | { t: 'signed'; ok: boolean; reason?: string }
  | { t: 'snowball'; from: string; fromName: string; to: string }
  | { t: 'sparkle'; id: string; x: number; y: number }
  | { t: 'ring'; surfers: number; live: Record<string, number> }
  | { t: 'unwrapped' }
  | { t: 'deleted' }
  | { t: 'wishlist'; list: WishlistView }
  | { t: 'wished'; ok: boolean; reason?: string }
  | { t: 'revealed' }
  | { t: 'error'; message: string }
  | { t: 'pong' };

// ---------------------------------------------------------------------------
// The /proof page: what this Netlify Server instance has done since it started.

export type ProofEventType = 'join' | 'sign' | 'claim' | 'wish' | 'reveal' | 'unwrap' | 'wrap' | 'build' | 'snowball' | 'delete' | 'circle' | 'draw' | 'question' | 'circle-reveal' | 'chip' | 'push';

export interface ProofEvent {
  id: number;
  type: ProofEventType;
  /** A public page address, or null when the event has none. */
  slug: string | null;
  at: string;
  /** How many times this happened in a row (folded together). */
  count: number;
  /** Room size, when it matters (watchers at an unwrap). */
  n?: number;
  city?: string;
}

export interface ProofCounters {
  httpRequests: number;
  wsConnections: number;
  wsMessages: number;
  sseStreams: number;
  sseEvents: number;
  blobReads: number;
  blobWrites: number;
  healthChecks: number;
  wishesClaimed: number;
  guestbookSigns: number;
  unwraps: number;
  pushes: number;
  circleDraws: number;
  chipIns: number;
}

export interface ProofView {
  now: string;
  bootedAt: string;
  /** When Netlify Server's onStart hook ran, if it did. */
  startedAt: string | null;
  lastHealthAt: string | null;
  node: string;
  persistence: 'netlify-blobs' | 'memory';
  ai: boolean;
  pages: number;
  sockets: number;
  rooms: number;
  circles: number;
  circleStreams: number;
  counters: ProofCounters;
  events: ProofEvent[];
  /** What Netlify's request context said about this very request. */
  request: { region?: string; deployId?: string; deployContext?: string; published?: boolean; requestId?: string; siteName?: string; city?: string; country?: string };
}

/** Server-sent events while a page builds. */
export type BuildEvent =
  | { type: 'block'; key: BlockKey; value: Blocks[BlockKey] }
  | { type: 'art'; palette: string; stamps: Stamp[] }
  | { type: 'design'; design: Design }
  | { type: 'done'; blocks: Blocks; palette: string; stamps: Stamp[]; design: Design; source: 'ai' | 'template' }
  | { type: 'error'; message: string };
