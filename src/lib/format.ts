export function pct(price: number, base = 100): number {
  return (price / base - 1) * 100;
}

export function fmtPct(n: number, digits = 2): string {
  const s = Math.abs(n).toFixed(digits);
  return `${n > 0 ? '+' : n < 0 ? '−' : ''}${s}%`;
}

export function fmtPts(n: number): string {
  const r = Math.round(n);
  return `${r > 0 ? '+' : r < 0 ? '−' : ''}${Math.abs(r).toLocaleString('en-US')}`;
}

export function fmtClock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function toneClass(n: number): string {
  return n > 0 ? 'text-bull' : n < 0 ? 'text-bear' : 'text-muted';
}

export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export function secs(ms: number): number {
  return Math.max(0, Math.ceil(ms / 1000));
}

/** Server lines write tickers as cashtags. The UI shows them plain. */
export function plainTickers(text: string): string {
  return text.replace(/\$([A-Z]{4})\b/g, '$1');
}
