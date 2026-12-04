// The six holiday neighborhoods, the art library and the tunes. Shared by the
// server (the model may only pick names from these lists) and the client
// (which owns the actual art).

export const HOODS = ['fireplace', 'snowfield', 'tinsel', 'gingerbread', 'workshop', 'aurora'] as const;
export type Hood = (typeof HOODS)[number];

export interface HoodMeta {
  id: Hood;
  name: string;
  vibe: string;
  blurb: string;
  /** Palette names the model can pick from. The client maps them to colours. */
  palettes: readonly string[];
  stamps: readonly Stamp[];
  tune: Tune;
}

export const STAMPS = ['cat', 'wreath', 'football', 'snowman', 'tree', 'gift', 'star', 'cocoa'] as const;
export type Stamp = (typeof STAMPS)[number];

export const TUNES = ['jingle-pop', 'snowfall', 'workshop', 'aurora'] as const;
export type Tune = (typeof TUNES)[number];

export const TUNE_NAMES: Record<Tune, string> = {
  'jingle-pop': 'Jingle Pop',
  snowfall: 'Snowfall Waltz',
  workshop: 'Workshop Shuffle',
  aurora: 'Aurora Drift',
};

export const AVATARS = ['penguin', 'elf', 'deer', 'cat', 'robot', 'owl', 'ginger', 'bear'] as const;
export type Avatar = (typeof AVATARS)[number];

export const HOOD_META: Record<Hood, HoodMeta> = {
  fireplace: {
    id: 'fireplace',
    name: 'Fireplace',
    vibe: 'cozy',
    blurb: 'Warm socks, crackling logs, a mug that never empties.',
    palettes: ['ember', 'cocoa', 'hearth'],
    stamps: ['cocoa', 'cat', 'wreath'],
    tune: 'snowfall',
  },
  snowfield: {
    id: 'snowfield',
    name: 'Snowfield',
    vibe: 'calm',
    blurb: 'Quiet mornings, blue shadows, footprints in fresh snow.',
    palettes: ['frost', 'glacier', 'dusk'],
    stamps: ['snowman', 'tree', 'star'],
    tune: 'snowfall',
  },
  tinsel: {
    id: 'tinsel',
    name: 'Tinsel Strip',
    vibe: 'loud and glittery',
    blurb: 'Every light on, every song louder, glitter everywhere.',
    palettes: ['disco', 'neon', 'candy'],
    stamps: ['star', 'gift', 'football'],
    tune: 'jingle-pop',
  },
  gingerbread: {
    id: 'gingerbread',
    name: 'Gingerbread Lane',
    vibe: 'food',
    blurb: 'Fresh bakes, second helpings and the good jollof.',
    palettes: ['icing', 'caramel', 'peppermint'],
    stamps: ['cocoa', 'gift', 'cat'],
    tune: 'jingle-pop',
  },
  workshop: {
    id: 'workshop',
    name: 'Workshop',
    vibe: 'makers and nerds',
    blurb: 'Soldering irons, side projects and 3am ideas.',
    palettes: ['terminal', 'blueprint', 'solder'],
    stamps: ['football', 'tree', 'gift'],
    tune: 'workshop',
  },
  aurora: {
    id: 'aurora',
    name: 'Northern Lights',
    vibe: 'dreamy',
    blurb: 'Soft colours across a slow sky. Big wishes allowed.',
    palettes: ['borealis', 'violet', 'midnight'],
    stamps: ['star', 'snowman', 'wreath'],
    tune: 'aurora',
  },
};

export const ALL_PALETTES = HOODS.flatMap((h) => HOOD_META[h].palettes);
