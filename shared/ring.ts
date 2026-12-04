import { HOODS } from './hoods.ts';
import type { RingEntry } from './types.ts';

/**
 * Ring order: pinned pages first, then each neighborhood in turn with its
 * pages by creation time. The ring loops, so next of the last is the first.
 */
export function orderRing<T extends Pick<RingEntry, 'neighborhood' | 'createdAt'> & { pinned?: boolean }>(pages: T[]): T[] {
  const pinned = pages.filter((p) => p.pinned).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const rest = pages.filter((p) => !p.pinned);
  const out = [...pinned];
  for (const h of HOODS) {
    out.push(...rest.filter((p) => p.neighborhood === h).sort((a, b) => a.createdAt.localeCompare(b.createdAt)));
  }
  return out;
}

export function neighbors(ring: { slug: string }[], slug: string): { prev: string | null; next: string | null } {
  if (ring.length === 0) return { prev: null, next: null };
  const i = ring.findIndex((p) => p.slug === slug);
  if (i < 0) return { prev: ring[ring.length - 1].slug, next: ring[0].slug };
  return { prev: ring[(i - 1 + ring.length) % ring.length].slug, next: ring[(i + 1) % ring.length].slug };
}

export function randomOther(ring: { slug: string }[], slug: string | null, rnd = Math.random): string | null {
  const pool = ring.filter((p) => p.slug !== slug);
  if (pool.length === 0) return null;
  return pool[Math.floor(rnd() * pool.length)].slug;
}
