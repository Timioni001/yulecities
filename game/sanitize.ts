import { AVATARS, CHEERS, type ClientMsg, type JoinMode } from '../shared/types.ts';
import { TICKER_BY_SYMBOL } from '../shared/tickers.ts';

const MODES: JoinMode[] = ['playnow', 'create', 'join', 'watch'];

export function cleanName(raw: unknown): string {
  const s = typeof raw === 'string' ? raw : '';
  // Letters, numbers, spaces and a few symbols. No control characters.
  const cleaned = s
    .normalize('NFKC')
    .replace(/[^\p{L}\p{N}\p{Extended_Pictographic} ._'-]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  return [...cleaned].slice(0, 16).join('') || 'Player';
}

export function cleanCode(raw: unknown): string | null {
  const s = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  return /^[A-Z]{5}$/.test(s) ? s : null;
}

/** Parses and validates one message from a client. Returns null if invalid. */
export function parseClientMsg(raw: string): ClientMsg | null {
  if (raw.length > 2048) return null;
  let m: Record<string, unknown>;
  try {
    m = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!m || typeof m !== 'object') return null;
  switch (m.t) {
    case 'join': {
      if (!MODES.includes(m.mode as JoinMode)) return null;
      const clientId = typeof m.clientId === 'string' && /^[\w-]{8,64}$/.test(m.clientId) ? m.clientId : null;
      if (!clientId) return null;
      const avatar = (AVATARS as readonly string[]).includes(m.avatar as string) ? (m.avatar as string) : AVATARS[0];
      const code = cleanCode(m.code);
      return { t: 'join', mode: m.mode as JoinMode, code: code ?? undefined, name: cleanName(m.name), avatar, clientId };
    }
    case 'pick':
    case 'captain':
      return typeof m.ticker === 'string' && TICKER_BY_SYMBOL[m.ticker] ? { t: m.t, ticker: m.ticker } : null;
    case 'gift':
      return typeof m.to === 'string' && m.to.length < 64 ? { t: 'gift', to: m.to } : null;
    case 'cheer':
      return (CHEERS as readonly string[]).includes(m.emoji as string) ? { t: 'cheer', emoji: m.emoji as string } : null;
    case 'start':
    case 'rematch':
    case 'leave':
    case 'ping':
      return { t: m.t };
    default:
      return null;
  }
}
