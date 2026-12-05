// The HTTP side of the server. Builds stream over server-sent events.
import type { Tune } from '../../shared/hoods.ts';
import type { Design } from '../../shared/design.ts';
import type { CircleOp, CircleView } from '../../shared/circle.ts';
import type { Avatar } from '../../shared/hoods.ts';
import type { BlockKey, Blocks, Brief, BuildEvent, Draft, ManageView, PageView, RingEntry } from '../../shared/types.ts';
import { copy } from './copy.ts';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, { ...init, headers: { 'content-type': 'application/json', ...init?.headers } });
  } catch (err) {
    if (init?.signal?.aborted) throw err;
    throw new ApiError(0, copy.errors.network);
  }
  const body = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new ApiError(res.status, body.error ?? copy.errors.network);
  return body;
}

const post = <T,>(path: string, body: unknown) => call<T>(path, { method: 'POST', body: JSON.stringify(body) });

export interface PageResponse {
  page: PageView;
  owner: boolean;
  hiddenNote?: string;
  ring: { prev: string | null; next: string | null; size: number; index: number };
}

export const api = {
  ring: () => call<{ ring: RingEntry[]; surfers: number; live: Record<string, number> }>('/api/ring'),
  page: (slug: string, token?: string | null) => call<PageResponse>(`/api/pages/${slug}${token ? `?token=${encodeURIComponent(token)}` : ''}`),
  regen: (brief: Brief, key: BlockKey, blocks: Blocks) => post<{ value: Blocks[BlockKey] }>('/api/regen', { brief, key, blocks }),
  regenDesign: (brief: Brief, blocks: Blocks) => post<{ value: Design }>('/api/regen', { brief, key: 'design', blocks }),
  wrap: (draft: Draft) => post<{ slug: string; giftKey: string; editKey: string }>('/api/pages', draft),
  slug: (name: string, signal?: AbortSignal) => call<{ slug: string; available: boolean; reason?: string }>(`/api/slug?name=${encodeURIComponent(name)}`, { signal }),
  manage: (slug: string, key: string) => call<ManageView>(`/api/manage/${slug}?key=${encodeURIComponent(key)}`),
  saveEdit: (slug: string, key: string, draft: Draft) => call<ManageView>(`/api/manage/${slug}`, { method: 'PUT', body: JSON.stringify({ key, draft }) }),
  remove: (slug: string, key: string) => call<{ ok: true }>(`/api/manage/${slug}?key=${encodeURIComponent(key)}`, { method: 'DELETE' }),
  open: (slug: string, key: string) => post<{ ownerToken: string; hiddenNote: string; page: PageView }>(`/api/pages/${slug}/open`, { key }),
  tune: (slug: string, token: string, tune: Tune) => post<{ tune: Tune }>(`/api/pages/${slug}/tune`, { token, tune }),

  /** Streams a build. Calls onEvent for every block as it arrives. */
  async build(brief: Brief, onEvent: (e: BuildEvent) => void, signal: AbortSignal): Promise<void> {
    let res: Response;
    try {
      res = await fetch('/api/build', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(brief), signal });
    } catch (err) {
      if (signal.aborted) return;
      void err;
      throw new ApiError(0, copy.errors.network);
    }
    if (!res.ok || !res.body) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      throw new ApiError(res.status, body.error ?? copy.errors.network);
    }
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    let buf = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += value;
      let i: number;
      while ((i = buf.indexOf('\n\n')) >= 0) {
        const chunk = buf.slice(0, i);
        buf = buf.slice(i + 2);
        for (const line of chunk.split('\n')) {
          if (!line.startsWith('data: ')) continue;
          try {
            onEvent(JSON.parse(line.slice(6)) as BuildEvent);
          } catch {
            // skip a broken line
          }
        }
      }
    }
  },
};

// --- Gift circles ----------------------------------------------------------

export const circleApi = {
  create: (body: { name: string; budget: string; revealAt: string | null; you: { name: string; avatar: Avatar; loves: string[] } }) => post<{ id: string; token: string }>('/api/circles', body),
  get: (id: string, token?: string | null) => call<CircleView>(`/api/circles/${id}${token ? `?token=${encodeURIComponent(token)}` : ''}`),
  join: (id: string, body: { name: string; avatar: Avatar; loves: string[] }) => post<{ token: string }>(`/api/circles/${id}/join`, body),
  act: (id: string, token: string, op: CircleOp) => post<CircleView>(`/api/circles/${id}/act`, { token, ...op }),
};
