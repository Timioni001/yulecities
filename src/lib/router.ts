import { useEffect, useState } from 'react';

export type Route = { name: 'home' } | { name: 'room'; code: string; watch: boolean };

export function parseRoute(): Route {
  const m = location.pathname.match(/^\/r\/([A-Za-z]{5})\/?$/);
  if (m) return { name: 'room', code: m[1].toUpperCase(), watch: new URLSearchParams(location.search).has('watch') };
  return { name: 'home' };
}

const listeners = new Set<() => void>();

export function navigate(path: string, replace = false): void {
  if (replace) history.replaceState(null, '', path);
  else history.pushState(null, '', path);
  for (const l of listeners) l();
}

export function useRoute(): Route {
  const [route, setRoute] = useState(parseRoute);
  useEffect(() => {
    const fn = () => setRoute(parseRoute());
    listeners.add(fn);
    window.addEventListener('popstate', fn);
    return () => {
      listeners.delete(fn);
      window.removeEventListener('popstate', fn);
    };
  }, []);
  return route;
}

export function inviteUrl(code: string, watch = false): string {
  return `${location.origin}/r/${code}${watch ? '?watch=1' : ''}`;
}
