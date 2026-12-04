// Shared between the Netlify Server and the browser.
import type { Avatar, Hood, Stamp, Tune } from './hoods.ts';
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
export interface Wish {
  id: string;
  text: string;
  createdAt: string;
  claim: { clientId: string; name: string; avatar: Avatar; at: string } | null;
}

/** A wish as one visitor sees it. Who claimed it shows only after the reveal. */
export interface WishView {
  id: string;
  text: string;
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
  | { op: 'reveal'; at: string | null };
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

/** Server-sent events while a page builds. */
export type BuildEvent =
  | { type: 'block'; key: BlockKey; value: Blocks[BlockKey] }
  | { type: 'art'; palette: string; stamps: Stamp[] }
  | { type: 'done'; blocks: Blocks; palette: string; stamps: Stamp[]; source: 'ai' | 'template' }
  | { type: 'error'; message: string };
