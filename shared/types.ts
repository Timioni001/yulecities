// Shared between the Netlify Server and the browser.
import type { Avatar, Hood, Stamp, Tune } from './hoods.ts';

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
}

/** Stored page. giftKey and ownerToken never leave the server. */
export interface Page {
  slug: string;
  name: string;
  from: string;
  neighborhood: Hood;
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
  pinned?: boolean;
}

/** A wrapped page as strangers see it: no contents at all. */
export interface WrappedView {
  wrapped: true;
  slug: string;
  name: string;
  from: string;
  neighborhood: Hood;
  palette: string;
  opensAt: string | null;
  createdAt: string;
  hits: number;
}

export type OpenView = Omit<Page, 'giftKey' | 'ownerToken' | 'hiddenNote' | 'wrapped'> & { wrapped: false };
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
  | { t: 'error'; message: string }
  | { t: 'pong' };

/** Server-sent events while a page builds. */
export type BuildEvent =
  | { type: 'block'; key: BlockKey; value: Blocks[BlockKey] }
  | { type: 'art'; palette: string; stamps: Stamp[] }
  | { type: 'done'; blocks: Blocks; palette: string; stamps: Stamp[]; source: 'ai' | 'template' }
  | { type: 'error'; message: string };
