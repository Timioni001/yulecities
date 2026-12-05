// Web Push: real notifications on real phones, with no third party. The
// server makes its own VAPID keys once and keeps them in Netlify Blobs.
// Subscriptions are stored per topic: a gift's maker, a page's owner, or
// one member of a gift circle.

import webpush from 'web-push';
import type { KV } from './kv.ts';
import type { Proof } from './proof.ts';

export interface PushSub {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

const MAX_PER_TOPIC = 5;
const SUBJECT = 'https://yulecities.netlify.app';

/** Only real push services. Anything else could make us call an internal address. */
const PUSH_HOSTS = [/\.googleapis\.com$/, /\.push\.apple\.com$/, /\.mozilla\.com$/, /\.mozaws\.net$/, /\.notify\.windows\.com$/, /\.windows\.com$/];

export function validSub(raw: unknown): PushSub | null {
  const s = raw as PushSub | null;
  if (!s || typeof s.endpoint !== 'string' || !s.keys || typeof s.keys.p256dh !== 'string' || typeof s.keys.auth !== 'string') return null;
  if (s.endpoint.length > 1000 || s.keys.p256dh.length > 200 || s.keys.auth.length > 100) return null;
  try {
    const u = new URL(s.endpoint);
    if (u.protocol !== 'https:' || !PUSH_HOSTS.some((r) => r.test(u.hostname))) return null;
  } catch {
    return null;
  }
  return { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } };
}

export type Sender = (sub: PushSub, payload: string) => Promise<{ gone: boolean }>;

export class Push {
  publicKey = '';
  private send: Sender | null = null;

  constructor(
    private kv: KV,
    private log: (m: string) => void = () => {},
    private proof?: Proof,
  ) {}

  async init(env: Record<string, string | undefined>, sender?: Sender): Promise<void> {
    let keys = env.YULE_VAPID_PUBLIC && env.YULE_VAPID_PRIVATE ? { publicKey: env.YULE_VAPID_PUBLIC, privateKey: env.YULE_VAPID_PRIVATE } : await this.kv.get<{ publicKey: string; privateKey: string }>('vapid');
    if (!keys) {
      keys = webpush.generateVAPIDKeys();
      await this.kv.set('vapid', keys);
      this.log('push: made new VAPID keys');
    }
    this.publicKey = keys.publicKey;
    const details = { subject: SUBJECT, publicKey: keys.publicKey, privateKey: keys.privateKey };
    this.send =
      sender ??
      (async (sub, payload) => {
        try {
          await webpush.sendNotification(sub, payload, { vapidDetails: details, TTL: 60 * 60 * 24, timeout: 5_000 });
          return { gone: false };
        } catch (err) {
          const code = (err as { statusCode?: number }).statusCode;
          return { gone: code === 404 || code === 410 };
        }
      });
  }

  async subscribe(topic: string, sub: PushSub): Promise<void> {
    const list = ((await this.kv.get<PushSub[]>(`push/${topic}`)) ?? []).filter((s) => s.endpoint !== sub.endpoint);
    list.unshift(sub);
    await this.kv.set(`push/${topic}`, list.slice(0, MAX_PER_TOPIC));
  }

  async unsubscribe(topic: string, endpoint: string): Promise<void> {
    const list = (await this.kv.get<PushSub[]>(`push/${topic}`)) ?? [];
    await this.kv.set(
      `push/${topic}`,
      list.filter((s) => s.endpoint !== endpoint),
    );
  }

  /** Fire and forget. Dead subscriptions are dropped. */
  notify = (topic: string, note: { title: string; body: string; url: string }): void => {
    void this.deliver(topic, note).catch((err) => this.log(`push: ${String(err)}`));
  };

  async deliver(topic: string, note: { title: string; body: string; url: string }): Promise<number> {
    if (!this.send) return 0;
    const list = (await this.kv.get<PushSub[]>(`push/${topic}`)) ?? [];
    if (!list.length) return 0;
    const payload = JSON.stringify({ title: note.title.slice(0, 80), body: note.body.slice(0, 160), url: note.url, tag: topic });
    const results = await Promise.all(list.map((s) => this.send!(s, payload)));
    const alive = list.filter((_, i) => !results[i].gone);
    if (alive.length !== list.length) await this.kv.set(`push/${topic}`, alive);
    const sent = alive.length;
    this.proof?.count('pushes', sent);
    return sent;
  }
}
