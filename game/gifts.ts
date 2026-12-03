import type { GiftKind } from '../shared/types.ts';
import type { Rng } from './rng.ts';

export interface GiftDef {
  kind: GiftKind;
  name: string;
  emoji: string;
  weight: number;
  /** Live ticks the effect lasts. 0 = instant or nothing. */
  ticks: number;
  /** One line shown on unwrap. {to} is the receiver, {pick} the hit stock. */
  line: string;
  /** Good for the receiver (it backfired on the sender). */
  backfire: boolean;
}

export const GIFTS: Record<GiftKind, GiftDef> = {
  coal: {
    kind: 'coal',
    name: 'Lump of Coal',
    emoji: '🪨',
    weight: 35,
    ticks: 20,
    line: '{pick} drops 4% and freezes for 20s',
    backfire: false,
  },
  globe: {
    kind: 'globe',
    name: 'Snow Globe',
    emoji: '🔮',
    weight: 25,
    ticks: 15,
    line: 'Whole squad snowed in. No gains for 15s',
    backfire: false,
  },
  star: {
    kind: 'star',
    name: 'Golden Star',
    emoji: '🌟',
    weight: 20,
    ticks: 20,
    line: 'Backfire! Captain scores x3 for 20s',
    backfire: true,
  },
  rush: {
    kind: 'rush',
    name: 'Reindeer Rush',
    emoji: '🦌',
    weight: 15,
    ticks: 20,
    line: '{pick} goes wild for 20s',
    backfire: false,
  },
  fruitcake: {
    kind: 'fruitcake',
    name: 'Fruitcake',
    emoji: '🍰',
    weight: 5,
    ticks: 0,
    line: 'Nothing happens. Nobody wants fruitcake',
    backfire: false,
  },
};

export const GIFT_ORDER: GiftKind[] = ['coal', 'globe', 'star', 'rush', 'fruitcake'];

export function drawGift(rng: Rng): GiftKind {
  return rng.weighted(GIFT_ORDER.map((k) => ({ item: k, weight: GIFTS[k].weight })));
}

/** Coal knocks this many points off a pick (before the captain multiplier). */
export const COAL_POINTS = 400;
/** Reindeer Rush: private noise per tick, in points. About +-3% over 20s. */
export const RUSH_POINTS_PER_TICK = 70;

const FRUITCAKE_ROASTS = [
  '{from} regifted a fruitcake. Bold. Wrong, but bold.',
  '{from} wrapped a fruitcake. The elves are embarrassed.',
  'A fruitcake from {from}. Even Krampus feels sorry for them.',
  '{from} sent fruitcake. Nobody has ever eaten one.',
];

export function fruitcakeRoast(rng: Rng, from: string): string {
  return rng.pick(FRUITCAKE_ROASTS).replace('{from}', from);
}
