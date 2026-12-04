// Who you are while surfing: a pixel sprite and a name, plus the owner
// tokens of pages you have unwrapped. Stored on this device only.
import { AVATARS, type Avatar } from '../../shared/hoods.ts';
import { AVATAR_LABEL } from '../retro/pixels.tsx';

const ADJ = ['Frosty', 'Jolly', 'Sparkly', 'Cozy', 'Merry', 'Snowy', 'Tinsel', 'Twinkly', 'Peppermint', 'Toasty'];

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
    // private mode: we just forget
  }
}

function randomId(): string {
  const b = new Uint8Array(12);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}

/** One id per device, so refreshing does not count as a new hit. */
export function clientId(): string {
  let id = read('yc:client');
  if (!id) {
    id = randomId();
    write('yc:client', id);
  }
  return id;
}

export function suggestName(avatar: Avatar): string {
  return `${ADJ[Math.floor(Math.random() * ADJ.length)]} ${AVATAR_LABEL[avatar]}`.slice(0, 20);
}

export interface Profile {
  name: string;
  avatar: Avatar;
}

export function loadProfile(): Profile {
  const saved = read('yc:avatar') as Avatar | null;
  const avatar = saved && AVATARS.includes(saved) ? saved : AVATARS[Math.floor(Math.random() * AVATARS.length)];
  const name = read('yc:name') || suggestName(avatar);
  if (!saved) {
    write('yc:avatar', avatar);
    write('yc:name', name);
  }
  return { name, avatar };
}

export function saveProfile(p: Profile): void {
  write('yc:name', p.name);
  write('yc:avatar', p.avatar);
}

export const ownerToken = (slug: string) => read(`yc:own:${slug}`);
export const saveOwnerToken = (slug: string, token: string) => write(`yc:own:${slug}`, token);

/** Gift links you made, so the maker can find them again. */
export function rememberGift(slug: string, key: string): void {
  write(`yc:gift:${slug}`, key);
}
