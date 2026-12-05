// A tiny path router: /, /make and /~slug. Gift links add ?gift=KEY.
import { useSyncExternalStore } from 'react';

export type Route =
  | { name: 'home' }
  | { name: 'make' }
  | { name: 'ring' }
  | { name: 'tour' }
  | { name: 'about' }
  | { name: 'console' }
  | { name: 'proof' }
  | { name: 'page'; slug: string; gift: string | null }
  | { name: 'circle'; id: string | null };

const STATIC = ['make', 'ring', 'tour', 'about', 'console', 'proof'] as const;

function parse(): Route {
  const { pathname, search } = window.location;
  const m = decodeURIComponent(pathname).match(/^\/~([a-z0-9-]{1,24})\/?$/);
  if (m) return { name: 'page', slug: m[1], gift: new URLSearchParams(search).get('gift') };
  const c = pathname.match(/^\/circle(?:\/([A-Za-z0-9_-]{6,12}))?\/?$/);
  if (c) return { name: 'circle', id: c[1] ?? null };
  const top = pathname.replace(/\/$/, '').slice(1) as (typeof STATIC)[number];
  if (STATIC.includes(top)) return { name: top };
  return { name: 'home' };
}

let current = parse();
const listeners = new Set<() => void>();
const emit = () => {
  current = parse();
  for (const fn of listeners) fn();
};
window.addEventListener('popstate', emit);

export function navigate(to: string, opts: { replace?: boolean } = {}): void {
  if (opts.replace) history.replaceState(null, '', to);
  else history.pushState(null, '', to);
  emit();
  window.scrollTo({ top: 0 });
}

export function useRoute(): Route {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => current,
  );
}

export const pageUrl = (slug: string) => `/~${slug}`;
export const absolute = (path: string) => `${window.location.origin}${path}`;
