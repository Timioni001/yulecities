import { create } from 'zustand';
import type { Fx, RoomView, ServerMsg, TickPayload } from '../../shared/types.ts';
import { loadMuted, saveMuted } from './identity.ts';

export type ConnStatus = 'idle' | 'connecting' | 'open' | 'reconnecting';

export interface Toast {
  id: number;
  text: string;
  tone: 'error' | 'info';
}

interface GameState {
  status: ConnStatus;
  you: string | null;
  role: 'player' | 'spectator';
  room: RoomView | null;
  history: Record<string, number[]>;
  /** server clock minus local clock */
  offset: number;
  toasts: Toast[];
  muted: boolean;
  lastTickAt: number;
  setStatus: (s: ConnStatus) => void;
  receive: (m: ServerMsg) => void;
  toast: (text: string, tone?: Toast['tone']) => void;
  dismiss: (id: number) => void;
  toggleMute: () => void;
  reset: () => void;
}

type FxListener = (fx: Fx, now: number) => void;
const fxListeners = new Set<FxListener>();
export function onFx(fn: FxListener): () => void {
  fxListeners.add(fn);
  return () => fxListeners.delete(fn);
}

type TickListener = (tick: TickPayload, prev: RoomView | null) => void;
const tickListeners = new Set<TickListener>();
export function onTick(fn: TickListener): () => void {
  tickListeners.add(fn);
  return () => tickListeners.delete(fn);
}

let toastSeq = 0;

function applyTick(room: RoomView, tick: TickPayload): RoomView {
  return {
    ...room,
    liveTick: tick.tick,
    prices: tick.prices,
    players: room.players.map((p) => {
      const s = tick.scores[p.id];
      return s ? { ...p, score: s.score, pickScores: s.pickScores } : p;
    }),
  };
}

export const useGame = create<GameState>((set, get) => ({
  status: 'idle',
  you: null,
  role: 'player',
  room: null,
  history: {},
  offset: 0,
  toasts: [],
  muted: loadMuted(),
  lastTickAt: 0,

  setStatus: (status) => set({ status }),

  receive: (m) => {
    const sample = m.now - Date.now();
    const prevOffset = get().offset;
    const offset = get().room ? prevOffset * 0.8 + sample * 0.2 : sample;
    switch (m.t) {
      case 'welcome':
        set({ you: m.you, role: m.role, room: m.room, history: m.room.history, offset: sample });
        break;
      case 'state': {
        const prev = get().room;
        let history = get().history;
        const fresh = Object.keys(m.room.history).length > 0;
        if (fresh) history = m.room.history;
        else if (m.room.phase === 'live' && prev?.phase !== 'live') {
          history = Object.fromEntries(Object.keys(m.room.prices).map((s) => [s, [100]]));
        } else if (m.room.phase !== 'live' && m.room.phase !== 'results') history = {};
        // Keep tick-driven numbers if a state arrives between ticks.
        set({ room: m.room, history, offset });
        break;
      }
      case 'tick': {
        const prev = get().room;
        if (!prev) break;
        const history: Record<string, number[]> = { ...get().history };
        for (const [s, price] of Object.entries(m.tick.prices)) {
          const h = history[s] ? history[s].slice() : [100];
          h.push(price);
          history[s] = h;
        }
        set({ room: applyTick(prev, m.tick), history, offset, lastTickAt: Date.now() });
        for (const fn of tickListeners) fn(m.tick, prev);
        break;
      }
      case 'fx':
        for (const fn of fxListeners) fn(m.fx, m.now);
        break;
      case 'error':
        get().toast(m.message, 'error');
        break;
      case 'pong':
        set({ offset });
        break;
    }
  },

  toast: (text, tone = 'info') => {
    const id = ++toastSeq;
    set({ toasts: [...get().toasts.slice(-2), { id, text, tone }] });
    setTimeout(() => get().dismiss(id), 3800);
  },

  dismiss: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),

  toggleMute: () => {
    const muted = !get().muted;
    saveMuted(muted);
    set({ muted });
  },

  reset: () => set({ you: null, room: null, history: {}, role: 'player' }),
}));

/** Server time now, using the measured clock offset. */
export function serverNow(): number {
  return Date.now() + useGame.getState().offset;
}
