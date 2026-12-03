import type { DraftStyle } from './draft.ts';

export interface ElfProfile {
  name: string;
  avatar: string;
  style: DraftStyle;
  blurb: string;
}

export const ELVES: ElfProfile[] = [
  { name: 'Jingle', avatar: '🧝', style: { kind: 'tier', tier: 'wild' }, blurb: 'Loves a wild ride' },
  { name: 'Tinsel', avatar: '🧝‍♀️', style: { kind: 'tier', tier: 'calm' }, blurb: 'Plays it safe' },
  { name: 'Sprocket', avatar: '🧝‍♂️', style: { kind: 'sector', sector: 'Toys' }, blurb: 'Toys or nothing' },
  { name: 'Nutmeg', avatar: '🧝', style: { kind: 'sector', sector: 'Food' }, blurb: 'Follows the snacks' },
  { name: 'Bramble', avatar: '🧝‍♀️', style: { kind: 'spread' }, blurb: 'One of everything' },
  { name: 'Twinkle', avatar: '🧝‍♂️', style: { kind: 'best' }, blurb: 'Chases momentum' },
  { name: 'Clove', avatar: '🧝', style: { kind: 'sector', sector: 'Decor' }, blurb: 'Decks the halls' },
];

export const KRAMPUS_NAME = 'Krampus';
export const KRAMPUS_AVATAR = 'krampus';
