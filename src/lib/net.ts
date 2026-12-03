import type { ClientMsg, JoinMode, ServerMsg } from '../../shared/types.ts';
import { clientId, loadProfile } from './identity.ts';
import { useGame } from './store.ts';

let ws: WebSocket | null = null;
let lastJoin: Extract<ClientMsg, { t: 'join' }> | null = null;
let wantOpen = false;
let retry = 0;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let pingTimer: ReturnType<typeof setInterval> | null = null;
const welcomeWaiters = new Set<(m: Extract<ServerMsg, { t: 'welcome' }> | null, err?: string) => void>();

function url(): string {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  return `${proto}://${location.host}/ws`;
}

function open(): void {
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = null;
  const store = useGame.getState();
  store.setStatus(retry === 0 ? 'connecting' : 'reconnecting');
  const sock = new WebSocket(url());
  ws = sock;
  sock.onopen = () => {
    retry = 0;
    useGame.getState().setStatus('open');
    if (lastJoin) sock.send(JSON.stringify(lastJoin));
    if (pingTimer) clearInterval(pingTimer);
    pingTimer = setInterval(() => send({ t: 'ping' }), 15_000);
  };
  sock.onmessage = (ev) => {
    let msg: ServerMsg;
    try {
      msg = JSON.parse(ev.data as string);
    } catch {
      return;
    }
    if (msg.t === 'welcome') {
      // From now on, reconnecting means rejoining this room.
      lastJoin = {
        t: 'join',
        mode: msg.role === 'spectator' ? 'watch' : 'join',
        code: msg.room.code,
        name: lastJoin?.name ?? loadProfile().name,
        avatar: lastJoin?.avatar ?? loadProfile().avatar,
        clientId: clientId(),
      };
      for (const w of welcomeWaiters) w(msg);
      welcomeWaiters.clear();
    }
    if (msg.t === 'error' && msg.code === 'not_found') {
      for (const w of welcomeWaiters) w(null, msg.message);
      welcomeWaiters.clear();
      wantOpen = false;
      lastJoin = null;
    }
    useGame.getState().receive(msg);
  };
  sock.onclose = () => {
    if (pingTimer) clearInterval(pingTimer);
    pingTimer = null;
    if (ws !== sock) return;
    ws = null;
    if (!wantOpen) {
      useGame.getState().setStatus('idle');
      return;
    }
    // 1012 = server restarting: come straight back. Otherwise back off.
    const delay = Math.min(8_000, 300 * 2 ** retry) + Math.random() * 300;
    retry += 1;
    useGame.getState().setStatus('reconnecting');
    retryTimer = setTimeout(open, delay);
  };
}

export function send(msg: ClientMsg): void {
  if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
}

/** Connects (or reuses the socket) and joins a room. Resolves on welcome. */
export function joinRoom(mode: JoinMode, code?: string): Promise<Extract<ServerMsg, { t: 'welcome' }>> {
  const profile = loadProfile();
  lastJoin = { t: 'join', mode, code, name: profile.name, avatar: profile.avatar, clientId: clientId() };
  wantOpen = true;
  const p = new Promise<Extract<ServerMsg, { t: 'welcome' }>>((resolve, reject) => {
    const timer = setTimeout(() => {
      welcomeWaiters.delete(waiter);
      reject(new Error('The server took too long to answer. Try again'));
    }, 12_000);
    const waiter = (m: Extract<ServerMsg, { t: 'welcome' }> | null, err?: string) => {
      clearTimeout(timer);
      if (m) resolve(m);
      else reject(new Error(err ?? 'Could not join'));
    };
    welcomeWaiters.add(waiter);
  });
  if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(lastJoin));
  else if (!ws || ws.readyState === WebSocket.CLOSED) {
    retry = 0;
    open();
  }
  return p;
}

export function leaveRoom(): void {
  send({ t: 'leave' });
  wantOpen = false;
  lastJoin = null;
  ws?.close();
  ws = null;
  useGame.getState().reset();
}
