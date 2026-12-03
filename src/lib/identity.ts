import { AVATARS } from '../../shared/types.ts';

const ADJ = ['Frosty', 'Jolly', 'Sparkly', 'Cozy', 'Merry', 'Snowy', 'Tinsel', 'Twinkly', 'Peppermint', 'Gingery'];
const NOUN: Record<string, string> = {
  '⛄': 'Snowman',
  '🦌': 'Reindeer',
  '🐧': 'Penguin',
  '🎅': 'Santa',
  '🧦': 'Stocking',
  '🍪': 'Cookie',
  '🎄': 'Fir',
  '🔔': 'Bell',
  '🦊': 'Fox',
  '🐻‍❄️': 'Polar Bear',
  '🕯️': 'Candle',
  '🍭': 'Lolly',
};

function randomId(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // private mode: fine, we just forget
  }
}

export function clientId(): string {
  // Session storage keeps two tabs on one device as two different players.
  let id: string | null = null;
  try {
    id = sessionStorage.getItem('ss:clientId');
  } catch {
    // storage blocked: fall through to a fresh id
  }
  if (!id) {
    id = randomId();
    try {
      sessionStorage.setItem('ss:clientId', id);
    } catch {
      // ignore
    }
  }
  return id;
}

export function suggestName(avatar: string): string {
  const adj = ADJ[Math.floor(Math.random() * ADJ.length)];
  return `${adj} ${NOUN[avatar] ?? 'Elf'}`.slice(0, 16);
}

export function loadProfile(): { name: string; avatar: string } {
  const avatar = read('ss:avatar') ?? AVATARS[Math.floor(Math.random() * AVATARS.length)];
  const name = read('ss:name') ?? suggestName(avatar);
  return { name, avatar };
}

export function saveProfile(name: string, avatar: string): void {
  write('ss:name', name);
  write('ss:avatar', avatar);
}

export function loadMuted(): boolean {
  return read('ss:muted') === '1';
}

export function saveMuted(muted: boolean): void {
  write('ss:muted', muted ? '1' : '0');
}
