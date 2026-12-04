import { randomBytes } from 'node:crypto';

export function token(bytes = 12): string {
  return randomBytes(bytes).toString('base64url');
}

/** "Adaeze O." -> "adaeze-o". Letters, digits and single dashes only. */
export function slugify(name: string): string {
  const s = name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 20)
    .replace(/-+$/g, '');
  return s || 'friend';
}

/** Addresses nobody can claim: app routes and names that could mislead. */
export const RESERVED_SLUGS = new Set([
  'netlify', 'admin', 'api', 'app', 'about', 'console', 'make', 'ring', 'tour', 'help', 'support', 'login', 'www',
  'yulecities', 'official', 'staff', 'mod', 'moderator', 'santa', 'root', 'null', 'undefined', 'test',
]);

/** Turns what someone typed into an address, or explains why it cannot be one. */
export function checkSlug(raw: string): { slug: string; error?: string } {
  const slug = slugify(raw.replace(/^.*\/~/, '').replace(/^~/, ''));
  if (!/[a-z0-9]/i.test(raw)) return { slug: '', error: 'Use letters or numbers.' };
  if (slug.length < 3) return { slug, error: 'Use at least 3 letters.' };
  if (!isSlug(slug)) return { slug, error: 'Use letters, numbers and dashes.' };
  if (RESERVED_SLUGS.has(slug)) return { slug, error: 'That address is reserved.' };
  return { slug };
}

export function isSlug(s: string): boolean {
  return /^[a-z0-9](?:[a-z0-9-]{0,22}[a-z0-9])?$/.test(s);
}

/** mulberry32: small seeded RNG so templates are repeatable. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function pick<T>(rnd: () => number, list: readonly T[]): T {
  return list[Math.floor(rnd() * list.length)];
}

export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (ms <= 0) return resolve();
    const t = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(t);
      resolve();
    });
  });
}
