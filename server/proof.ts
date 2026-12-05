// The server's own logbook, for the /proof page. Counters since this
// instance started, plus the last few things it decided. Events carry only
// what is already public on the ring: a page address and a coarse city.
// Never names of wish claimers, gift keys, briefs or IP addresses.

import type { ProofCounters, ProofEvent, ProofEventType } from '../shared/types.ts';

const EVENTS_MAX = 40;
/** The same event on the same page this soon is folded into one line. */
const MERGE_MS = 15_000;

export class Proof {
  readonly bootedAt: number;
  startedAt: number | null = null;
  lastHealthAt: number | null = null;
  readonly counters: ProofCounters = {
    httpRequests: 0,
    wsConnections: 0,
    wsMessages: 0,
    sseStreams: 0,
    sseEvents: 0,
    blobReads: 0,
    blobWrites: 0,
    healthChecks: 0,
    wishesClaimed: 0,
    guestbookSigns: 0,
    unwraps: 0,
    pushes: 0,
    circleDraws: 0,
    chipIns: 0,
  };
  private events: ProofEvent[] = [];
  private seq = 0;

  constructor(private now: () => number = Date.now) {
    this.bootedAt = now();
  }

  count(key: keyof ProofCounters, by = 1): void {
    this.counters[key] += by;
  }

  /** Called from Netlify Server's onStart hook, before traffic arrives. */
  markStarted(): void {
    this.startedAt = this.now();
  }

  /** Called from Netlify Server's onHealthCheck hook. */
  markHealth(): void {
    this.lastHealthAt = this.now();
    this.counters.healthChecks += 1;
  }

  record(type: ProofEventType, slug: string | null, extra: { n?: number; city?: string } = {}): void {
    const t = this.now();
    const i = this.events.findIndex((e) => e.type === type && e.slug === slug && t - Date.parse(e.at) < MERGE_MS);
    if (i >= 0) {
      const [last] = this.events.splice(i, 1);
      last.count += 1;
      last.at = new Date(t).toISOString();
      if (extra.n !== undefined) last.n = extra.n;
      if (extra.city) last.city = extra.city;
      this.events.unshift(last);
      return;
    }
    this.events.unshift({ id: ++this.seq, type, slug, at: new Date(t).toISOString(), count: 1, ...extra });
    if (this.events.length > EVENTS_MAX) this.events.length = EVENTS_MAX;
  }

  recent(): ProofEvent[] {
    return this.events.map((e) => ({ ...e }));
  }
}
