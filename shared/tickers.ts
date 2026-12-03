// The 24 fictional holiday stocks. Fictional companies only: no real
// tickers, no real prices, nothing that reads as investment advice.

export type Sector = 'Toys' | 'Food' | 'Travel' | 'Decor';
export type VolTier = 'calm' | 'normal' | 'wild';

export interface Ticker {
  symbol: string;
  name: string;
  sector: Sector;
  tier: VolTier;
  color: string;
  emoji: string;
}

export const SECTORS: Sector[] = ['Toys', 'Food', 'Travel', 'Decor'];

export const SECTOR_META: Record<Sector, { color: string; emoji: string }> = {
  Toys: { color: '#ff5d6c', emoji: '🧸' },
  Food: { color: '#f4a340', emoji: '🍪' },
  Travel: { color: '#5cc8ff', emoji: '🛷' },
  Decor: { color: '#7ee08a', emoji: '🎄' },
};

/** Per-tick volatility (as a fraction) for each tier. */
export const TIER_VOL: Record<VolTier, number> = {
  calm: 0.0015,
  normal: 0.003,
  wild: 0.006,
};

export const TICKERS: Ticker[] = [
  // Toys
  { symbol: 'ELFW', name: 'Elf Works', sector: 'Toys', tier: 'normal', color: '#ff6b7a', emoji: '🔨' },
  { symbol: 'TEDY', name: 'Teddy Co', sector: 'Toys', tier: 'calm', color: '#e8a07a', emoji: '🧸' },
  { symbol: 'DRUM', name: 'Little Drummer', sector: 'Toys', tier: 'wild', color: '#ff4f5e', emoji: '🥁' },
  { symbol: 'KITE', name: 'Kite & Co', sector: 'Toys', tier: 'wild', color: '#ff8fa0', emoji: '🪁' },
  { symbol: 'BLKS', name: 'Block Party', sector: 'Toys', tier: 'normal', color: '#ff7f50', emoji: '🧱' },
  { symbol: 'YOYO', name: 'Yo-Yo Labs', sector: 'Toys', tier: 'calm', color: '#f26d85', emoji: '🪀' },
  // Food
  { symbol: 'COCO', name: 'Cocoa Mills', sector: 'Food', tier: 'normal', color: '#c98b55', emoji: '☕' },
  { symbol: 'NOGG', name: 'Eggnog Inc', sector: 'Food', tier: 'calm', color: '#f7d58b', emoji: '🥛' },
  { symbol: 'GING', name: 'Gingerbread Hut', sector: 'Food', tier: 'normal', color: '#d9894a', emoji: '🍪' },
  { symbol: 'CNDY', name: 'Candy Cane Corp', sector: 'Food', tier: 'wild', color: '#ff5470', emoji: '🍬' },
  { symbol: 'PUDN', name: 'Plum Pudding', sector: 'Food', tier: 'calm', color: '#a56cc1', emoji: '🍮' },
  { symbol: 'JOLR', name: 'Jollof Royale', sector: 'Food', tier: 'wild', color: '#ff7a1a', emoji: '🍛' },
  // Travel
  { symbol: 'SLEI', name: 'Sleigh Logistics', sector: 'Travel', tier: 'normal', color: '#4fb8ff', emoji: '🛷' },
  { symbol: 'REIN', name: 'Reindeer Air', sector: 'Travel', tier: 'wild', color: '#7aa7ff', emoji: '🦌' },
  { symbol: 'CHIM', name: 'Chimney Express', sector: 'Travel', tier: 'normal', color: '#8fb3c9', emoji: '🏠' },
  { symbol: 'POLE', name: 'North Pole Rail', sector: 'Travel', tier: 'calm', color: '#9ad7ff', emoji: '🚂' },
  { symbol: 'SNOW', name: 'Snowmobile Co', sector: 'Travel', tier: 'wild', color: '#b5e6ff', emoji: '🏂' },
  { symbol: 'SKAT', name: 'Skate Rink', sector: 'Travel', tier: 'calm', color: '#6fd3e8', emoji: '⛸️' },
  // Decor
  { symbol: 'TINS', name: 'Tinsel Works', sector: 'Decor', tier: 'wild', color: '#c0f26b', emoji: '✨' },
  { symbol: 'LITE', name: 'Fairy Lights', sector: 'Decor', tier: 'normal', color: '#ffe066', emoji: '💡' },
  { symbol: 'WRTH', name: 'Wreath & Co', sector: 'Decor', tier: 'calm', color: '#5fd38d', emoji: '🌿' },
  { symbol: 'MIST', name: 'Mistletoe Ltd', sector: 'Decor', tier: 'normal', color: '#8ee6a8', emoji: '🌱' },
  { symbol: 'STAR', name: 'Tree Star', sector: 'Decor', tier: 'wild', color: '#ffd23f', emoji: '⭐' },
  { symbol: 'GLBE', name: 'Snow Globe Co', sector: 'Decor', tier: 'calm', color: '#a8e0ff', emoji: '🔮' },
];

export const TICKER_BY_SYMBOL: Record<string, Ticker> = Object.fromEntries(
  TICKERS.map((t) => [t.symbol, t]),
);

export const SYMBOLS = TICKERS.map((t) => t.symbol);
