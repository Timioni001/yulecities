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

// ---------------------------------------------------------------------------
// The console's page list. Makers hold an edit key, owners an owner token.
// Both live on this device; a manage link carries one to another device.

/** Handed from the console to the maker when you edit a wrapped page. */
export const EDIT_HANDOFF = 'yc:edit';

export interface MyPage {
  slug: string;
  key: string;
  added: string;
}

function readMine(): MyPage[] {
  try {
    const list = JSON.parse(read('yc:mine') ?? '[]') as MyPage[];
    return Array.isArray(list) ? list.filter((p) => p && typeof p.slug === 'string' && typeof p.key === 'string') : [];
  } catch {
    return [];
  }
}

/** Every page this device can manage, newest first. Owner tokens are folded in. */
export function myPages(): MyPage[] {
  const list = readMine();
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      const m = k?.match(/^yc:own:(.+)$/);
      const token = k ? read(k) : null;
      if (m && token && !list.some((p) => p.slug === m[1] && p.key === token)) list.push({ slug: m[1], key: token, added: '' });
    }
  } catch {
    // no storage
  }
  return list.sort((a, b) => b.added.localeCompare(a.added));
}

export function addMine(slug: string, key: string): void {
  const list = readMine().filter((p) => !(p.slug === slug && p.key === key));
  list.unshift({ slug, key, added: new Date().toISOString() });
  write('yc:mine', JSON.stringify(list.slice(0, 100)));
}

export function forgetMine(slug: string): void {
  write('yc:mine', JSON.stringify(readMine().filter((p) => p.slug !== slug)));
  try {
    localStorage.removeItem(`yc:own:${slug}`);
    localStorage.removeItem(`yc:gift:${slug}`);
  } catch {
    // fine
  }
}

/** A link that opens this page in someone's console. The key rides in the hash, so it never reaches a server log. */
export const manageLink = (slug: string, key: string) => `${window.location.origin}/console#manage=${slug}.${key}`;

/** Reads a pasted manage link, or "slug.key". */
export function parseManage(text: string): { slug: string; key: string } | null {
  const m = text.trim().match(/(?:manage=)?([a-z0-9-]{1,24})\.([A-Za-z0-9_-]{8,64})\s*$/);
  return m ? { slug: m[1], key: m[2] } : null;
}
