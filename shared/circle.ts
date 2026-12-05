// Gift circles: a group draws names in secret, each person keeps a
// wishlist for whoever drew them, and everyone finds out who had who at
// the reveal. The server holds the draw and the secrets.
import type { Avatar } from './hoods.ts';
import type { Product } from './types.ts';

export const CIRCLE_MIN = 3;
export const CIRCLE_MAX = 40;
export const CIRCLE_WISH_MAX = 10;
export const THREAD_MAX = 40;

export interface CircleWish {
  id: string;
  text: string;
  product?: Product;
  /** Set by the person's secret santa. The person never sees it. */
  bought: boolean;
}

export interface CircleMember {
  id: string;
  token: string;
  name: string;
  avatar: Avatar;
  loves: string[];
  wishes: CircleWish[];
  joinedAt: string;
}

export interface ThreadMsg {
  id: string;
  /** "santa" wrote it to their person, or "person" answered their santa. */
  from: 'santa' | 'person';
  text: string;
  at: string;
}

export interface Circle {
  id: string;
  name: string;
  budget: string;
  organiserId: string;
  members: CircleMember[];
  /** Pairs of member ids who must not draw each other. */
  exclusions: [string, string][];
  /** giver id to receiver id. Never leaves the server before the reveal. */
  assignments: Record<string, string> | null;
  drawnAt: string | null;
  revealAt: string | null;
  /** Threads keyed by the receiver's id: their santa and them. */
  threads: Record<string, ThreadMsg[]>;
  createdAt: string;
}

export interface CircleMemberView {
  id: string;
  name: string;
  avatar: Avatar;
  wishes: number;
}

export interface CircleView {
  id: string;
  name: string;
  budget: string;
  createdAt: string;
  drawnAt: string | null;
  revealAt: string | null;
  revealed: boolean;
  members: CircleMemberView[];
  exclusions: [string, string][];
  organiser: { id: string; name: string };
  /** Only when you hold a member token. */
  you?: { id: string; name: string; avatar: Avatar; organiser: boolean; loves: string[]; wishes: Omit<CircleWish, 'bought'>[] };
  /** The person you drew, after the draw. */
  person?: { id: string; name: string; avatar: Avatar; loves: string[]; wishes: CircleWish[] };
  /** You and your person (you are the santa). */
  toPerson?: ThreadMsg[];
  /** You and your secret santa (you never see their name). */
  toSanta?: ThreadMsg[];
  /** Everyone's pairs, after the reveal. */
  pairs?: { giver: { name: string; avatar: Avatar }; receiver: { name: string; avatar: Avatar } }[];
}

export type CircleOp =
  | { op: 'wish-add'; text: string }
  | { op: 'wish-remove'; id: string }
  | { op: 'bought'; id: string; bought: boolean }
  | { op: 'ask'; text: string }
  | { op: 'answer'; text: string }
  | { op: 'loves'; loves: string[] }
  | { op: 'exclude'; a: string; b: string }
  | { op: 'unexclude'; a: string; b: string }
  | { op: 'kick'; id: string }
  | { op: 'draw' }
  | { op: 'reveal-at'; at: string | null }
  | { op: 'reveal-now' };
