// Chip in: friends split a big gift and pay the organiser directly with an
// app they already use. We never hold money. We only accept links on known
// payment services, so a pay button can never point somewhere unexpected.

export const CURRENCIES = ['USD', 'GBP', 'EUR', 'CAD', 'AUD', 'NZD', 'SEK', 'NOK', 'DKK', 'CHF'] as const;
export type Currency = (typeof CURRENCIES)[number];

export interface PayService {
  /** Shown on the button: "Pay with PayPal". */
  name: string;
  /** The tidy link we store, with the user's handle and nothing else. */
  link: string;
  /** Whether the app opens with the amount already filled in. */
  prefills: boolean;
}

interface Rule {
  name: string;
  hosts: string[];
  /** Pulls the handle out of the path. */
  handle: RegExp;
  make: (h: string) => string;
  amount?: (link: string, amount: number, cur: string) => string | null;
}

const H = '([A-Za-z0-9._-]{2,40})';

const RULES: Rule[] = [
  { name: 'PayPal', hosts: ['paypal.me', 'www.paypal.me', 'www.paypal.com', 'paypal.com'], handle: new RegExp(`^/(?:paypalme/)?${H}`), make: (h) => `https://paypal.me/${h}`, amount: (l, a, c) => `${l}/${a.toFixed(2)}${c}` },
  { name: 'Monzo', hosts: ['monzo.me'], handle: new RegExp(`^/${H}`), make: (h) => `https://monzo.me/${h}`, amount: (l, a, c) => (c === 'GBP' ? `${l}/${a.toFixed(2)}` : null) },
  { name: 'Cash App', hosts: ['cash.app'], handle: /^\/\$([A-Za-z0-9_-]{1,30})/, make: (h) => `https://cash.app/$${h}`, amount: (l, a, c) => (c === 'USD' ? `${l}/${a.toFixed(2)}` : null) },
  { name: 'Revolut', hosts: ['revolut.me'], handle: new RegExp(`^/${H}`), make: (h) => `https://revolut.me/${h}` },
  { name: 'Venmo', hosts: ['venmo.com', 'account.venmo.com'], handle: new RegExp(`^/(?:u/)?${H}`), make: (h) => `https://venmo.com/u/${h}` },
  { name: 'Wise', hosts: ['wise.com'], handle: new RegExp(`^/pay/me/${H}`), make: (h) => `https://wise.com/pay/me/${h}` },
  { name: 'Ko-fi', hosts: ['ko-fi.com'], handle: new RegExp(`^/${H}`), make: (h) => `https://ko-fi.com/${h}` },
  { name: 'Buy Me a Coffee', hosts: ['buymeacoffee.com', 'www.buymeacoffee.com'], handle: new RegExp(`^/${H}`), make: (h) => `https://buymeacoffee.com/${h}` },
];

export const PAY_NAMES = RULES.map((r) => r.name);

/** A payment link we accept, tidied, or null. */
export function payService(raw: string): PayService | null {
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(raw.trim()) ? raw.trim() : `https://${raw.trim()}`);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  if (u.username || u.password || u.port) return null;
  const rule = RULES.find((r) => r.hosts.includes(u.hostname.toLowerCase()));
  if (!rule) return null;
  const m = decodeURIComponent(u.pathname).match(rule.handle);
  if (!m) return null;
  return { name: rule.name, link: rule.make(m[1]), prefills: !!rule.amount };
}

/** The link to open for one person paying their share. */
export function payUrl(link: string, amount: number, currency: string): { url: string; prefilled: boolean } {
  const s = payService(link);
  if (!s) return { url: link, prefilled: false };
  const rule = RULES.find((r) => r.name === s.name)!;
  const withAmount = rule.amount?.(s.link, amount, currency) ?? null;
  return withAmount ? { url: withAmount, prefilled: true } : { url: s.link, prefilled: false };
}

export function money(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency, maximumFractionDigits: amount % 1 ? 2 : 0 }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
}

/** A guess at the currency from a shop price like "£24.50". */
export function currencyOf(price: string | undefined): Currency {
  if (!price) return 'USD';
  if (price.includes('£')) return 'GBP';
  if (price.includes('€')) return 'EUR';
  if (/CA\$/.test(price)) return 'CAD';
  if (/A\$/.test(price)) return 'AUD';
  const code = CURRENCIES.find((c) => price.includes(c));
  return code ?? 'USD';
}

/** The number in a shop price, or null. */
export function amountOf(price: string | undefined): number | null {
  const n = parseFloat((price ?? '').replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
}
