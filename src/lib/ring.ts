// The ring directory, fetched once and shared by every screen that needs it.
import { useEffect, useState } from 'react';
import type { RingEntry } from '../../shared/types.ts';
import { api } from './api.ts';
import { useRoom } from './net.ts';

let cache: { at: number; ring: RingEntry[] } | null = null;
let inflight: Promise<RingEntry[]> | null = null;

export function loadRing(force = false): Promise<RingEntry[]> {
  if (!force && cache && Date.now() - cache.at < 30_000) return Promise.resolve(cache.ring);
  inflight ??= api
    .ring()
    .then((r) => {
      cache = { at: Date.now(), ring: r.ring };
      const s = useRoom.getState();
      useRoom.setState({ live: { ...r.live, ...s.live }, surfers: Math.max(r.surfers, s.surfers) });
      return r.ring;
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

/** null while loading, [] if it failed. */
export function useRing(): RingEntry[] | null {
  const [ring, setRing] = useState<RingEntry[] | null>(cache?.ring ?? null);
  useEffect(() => {
    let stop = false;
    loadRing()
      .then((r) => !stop && setRing(r))
      .catch(() => !stop && setRing((x) => x ?? []));
    return () => {
      stop = true;
    };
  }, []);
  return ring;
}
