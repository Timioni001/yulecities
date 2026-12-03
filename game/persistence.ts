// Room snapshots and the daily leaderboard live in Netlify Blobs. Locally
// (no Netlify context) everything falls back to memory, so `npm run dev`
// works with no setup.

export interface KV {
  readonly kind: 'netlify-blobs' | 'memory';
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown): Promise<void>;
  delete(key: string): Promise<void>;
}

export class MemoryKV implements KV {
  readonly kind = 'memory' as const;
  private data = new Map<string, string>();
  async get<T>(key: string): Promise<T | null> {
    const v = this.data.get(key);
    return v === undefined ? null : (JSON.parse(v) as T);
  }
  async set(key: string, value: unknown): Promise<void> {
    this.data.set(key, JSON.stringify(value));
  }
  async delete(key: string): Promise<void> {
    this.data.delete(key);
  }
}

type BlobStore = {
  get(key: string, opts: { type: 'json' }): Promise<unknown>;
  setJSON(key: string, value: unknown): Promise<unknown>;
  delete(key: string): Promise<void>;
};

class BlobsKV implements KV {
  readonly kind = 'netlify-blobs' as const;
  constructor(private store: BlobStore) {}
  async get<T>(key: string): Promise<T | null> {
    return ((await this.store.get(key, { type: 'json' })) as T | null) ?? null;
  }
  async set(key: string, value: unknown): Promise<void> {
    await this.store.setJSON(key, value);
  }
  async delete(key: string): Promise<void> {
    await this.store.delete(key);
  }
}

/** Uses Netlify Blobs when the runtime provides it, memory otherwise. */
export async function createKV(log: (m: string) => void): Promise<KV> {
  try {
    const { getStore } = await import('@netlify/blobs');
    const store = getStore('sleigh-street') as unknown as BlobStore;
    // A cheap read proves the store is reachable.
    await store.get('health', { type: 'json' });
    log('persistence: netlify blobs');
    return new BlobsKV(store);
  } catch (err) {
    log(`persistence: memory (${err instanceof Error ? err.message.split('\n')[0] : String(err)})`);
    return new MemoryKV();
  }
}
