// Real notifications on this device. The server keeps the subscription and
// pushes when something happens: a gift opened, names drawn, a question.
import { useState } from 'react';

export type PushKind = 'page' | 'circle';
type State = 'unsupported' | 'ios-install' | 'off' | 'on' | 'denied' | 'busy';

const storeKey = (kind: PushKind, id: string) => `yc:push:${kind}:${id}`;

function supported(): boolean {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

/** iPhones only allow push for sites added to the home screen. */
function iosNeedsInstall(): boolean {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
  return ios && !standalone;
}

function initial(kind: PushKind, id: string): State {
  if (typeof window === 'undefined') return 'unsupported';
  if (iosNeedsInstall()) return 'ios-install';
  if (!supported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  try {
    return localStorage.getItem(storeKey(kind, id)) === '1' && Notification.permission === 'granted' ? 'on' : 'off';
  } catch {
    return 'off';
  }
}

function toBytes(b64: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function subscription(): Promise<PushSubscription> {
  const reg = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;
  const existing = await reg.pushManager.getSubscription();
  if (existing) return existing;
  const { key } = (await (await fetch('/api/push/key')).json()) as { key: string };
  return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(key) });
}

export function usePush(kind: PushKind, id: string, key: string | null) {
  const [state, setState] = useState<State>(() => initial(kind, id));
  const toggle = async (): Promise<string | null> => {
    if (!key || state === 'busy' || state === 'unsupported' || state === 'ios-install') return null;
    const was = state;
    setState('busy');
    try {
      if (was !== 'on') {
        const perm = await Notification.requestPermission();
        if (perm !== 'granted') {
          setState(perm === 'denied' ? 'denied' : 'off');
          return null;
        }
      }
      const sub = await subscription();
      const res = await fetch(`/api/push/${was === 'on' ? 'unsubscribe' : 'subscribe'}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind, id, key, sub: sub.toJSON() }),
      });
      if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error ?? 'Could not turn alerts on.');
      try {
        localStorage.setItem(storeKey(kind, id), was === 'on' ? '0' : '1');
      } catch {
        // fine
      }
      setState(was === 'on' ? 'off' : 'on');
      return null;
    } catch (err) {
      setState(was);
      return err instanceof Error ? err.message : 'Could not turn alerts on.';
    }
  };
  return { state, toggle };
}
