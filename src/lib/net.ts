// One WebSocket for the whole app. The server is the source of truth for
// who's here, hits and the guestbook; this store mirrors what it says.
import { create } from 'zustand';
import type { ClientMsg, GuestbookEntry, ServerMsg, Visitor, WishlistView, WishOp } from '../../shared/types.ts';
import { clientId, loadProfile, ownerToken, type Profile } from './identity.ts';

interface RoomState {
  status: 'connecting' | 'open' | 'closed';
  you: string | null;
  slug: string | null;
  visitors: Visitor[];
  hits: number;
  guestbook: GuestbookEntry[];
  surfers: number;
  live: Record<string, number>;
  profile: Profile;
  wishlist: WishlistView | null;
}

export const useRoom = create<RoomState>(() => ({
  status: 'connecting',
  you: null,
  slug: null,
  visitors: [],
  hits: 0,
  guestbook: [],
  surfers: 0,
  live: {},
  profile: loadProfile(),
  wishlist: null,
}));

type Ev = Extract<ServerMsg, { t: 'snowball' | 'sparkle' | 'unwrapped' | 'deleted' | 'signed' | 'wished' | 'revealed' }>;
const listeners = new Set<(m: Ev) => void>();
export function onRoomEvent(fn: (m: Ev) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

let ws: WebSocket | null = null;
let wanted: string | null = null;
let retry = 0;
let timer: ReturnType<typeof setTimeout> | null = null;

function send(m: ClientMsg): void {
  if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m));
}

function sendEnter(): void {
  const { profile } = useRoom.getState();
  send({ t: 'enter', slug: wanted, name: profile.name, avatar: profile.avatar, clientId: clientId(), ownerToken: wanted ? (ownerToken(wanted) ?? undefined) : undefined });
}

function handle(m: ServerMsg): void {
  switch (m.t) {
    case 'room':
      useRoom.setState({ you: m.you, slug: m.slug, visitors: m.visitors, hits: m.hits, guestbook: m.guestbook, surfers: m.surfers });
      // We asked for a page and the server says it is not there: it was deleted,
      // perhaps while this socket was reconnecting and missed the live notice.
      if (wanted && m.slug === null) for (const fn of listeners) fn({ t: 'deleted' });
      return;
    case 'wishlist':
      useRoom.setState({ wishlist: m.list });
      return;
    case 'presence':
      useRoom.setState((s) => {
        let v = s.visitors;
        if (m.left) v = v.filter((x) => x.id !== m.left);
        if (m.joined) v = [...v.filter((x) => x.id !== m.joined!.id), m.joined];
        return { visitors: v };
      });
      return;
    case 'hits':
      useRoom.setState({ hits: m.hits });
      return;
    case 'guestbook':
      useRoom.setState((s) => ({ guestbook: [m.entry, ...s.guestbook.filter((g) => g.id !== m.entry.id)].slice(0, 60) }));
      return;
    case 'ring':
      useRoom.setState({ surfers: m.surfers, live: m.live });
      return;
    case 'snowball':
    case 'sparkle':
    case 'unwrapped':
    case 'deleted':
    case 'signed':
    case 'wished':
    case 'revealed':
      for (const fn of listeners) fn(m);
      return;
  }
}

function connect(): void {
  if (ws) return;
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  const sock = new WebSocket(`${proto}://${location.host}/ws`);
  ws = sock;
  useRoom.setState({ status: 'connecting' });
  sock.onopen = () => {
    retry = 0;
    useRoom.setState({ status: 'open' });
    sendEnter();
  };
  sock.onmessage = (e) => {
    try {
      handle(JSON.parse(e.data as string) as ServerMsg);
    } catch {
      // ignore
    }
  };
  sock.onclose = () => {
    if (ws === sock) ws = null;
    useRoom.setState({ status: 'closed', visitors: [] });
    const wait = Math.min(8000, 400 * 2 ** retry++) + Math.random() * 300;
    if (timer) clearTimeout(timer);
    timer = setTimeout(connect, wait);
  };
}

export const room = {
  /** Enter a page's room, or null for the home page and maker. */
  enter(slug: string | null): void {
    wanted = slug;
    if (useRoom.getState().slug !== slug) useRoom.setState({ visitors: [], guestbook: [], hits: 0, slug: null, wishlist: null });
    if (!ws) connect();
    else sendEnter();
  },
  /** Re-sends who you are, e.g. after unwrapping or renaming. */
  refresh: sendEnter,
  sign: (text: string) => send({ t: 'sign', text }),
  snowball: (to: string) => send({ t: 'snowball', to }),
  sparkle: (x: number, y: number) => send({ t: 'sparkle', x, y }),
  wish: (op: WishOp) => send({ t: 'wish', ...op }),
  setProfile(p: Profile): void {
    useRoom.setState({ profile: p });
    sendEnter();
  },
};

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && !ws) connect();
});
