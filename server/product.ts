// Shop links on wishlists. The server fetches the page once, reads the
// product name, picture, price and shop from its meta tags, and stores
// plain text. We never handle payments: the claimer buys on the shop's site.
//
// The fetch is guarded: http(s) only, public addresses only (checked at
// every redirect), a few seconds and a few hundred KB at most.

import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { cleanText } from '../shared/text.ts';
import type { Product } from '../shared/types.ts';

const TIMEOUT_MS = 4_000;
const MAX_BYTES = 600_000;
const MAX_REDIRECTS = 4;

/** The first http(s) link in a wish, and the words around it. */
export function splitLink(text: string): { url: string | null; rest: string } {
  const m = text.match(/https?:\/\/[^\s<>"']+/i);
  if (!m) return { url: null, rest: text.trim() };
  const url = m[0].replace(/[),.!?]+$/, '');
  const rest = text.replace(m[0], ' ').replace(/\s+/g, ' ').trim();
  return { url: safeUrl(url), rest };
}

/** A normalised http(s) URL, or null. No credentials, no odd ports. */
export function safeUrl(raw: string): string | null {
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    if (u.username || u.password) return null;
    if (u.port && u.port !== '80' && u.port !== '443') return null;
    if (u.href.length > 500) return null;
    return u.href;
  } catch {
    return null;
  }
}

/** The shop's name from its address: "www.etsy.com" becomes "etsy.com". */
export function siteOf(url: string): string {
  return new URL(url).hostname.replace(/^www\./, '');
}

/** True for loopback, private, link-local, CGNAT and other non-public addresses. */
export function privateAddress(ip: string): boolean {
  if (isIP(ip) === 6) {
    const a = ip.toLowerCase();
    if (a === '::' || a === '::1') return true;
    const v4 = a.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (v4) return privateAddress(v4[1]);
    return /^(fc|fd|fe8|fe9|fea|feb|ff)/.test(a) || a.startsWith('64:ff9b:') || a.startsWith('2001:db8');
  }
  const p = ip.split('.').map(Number);
  if (p.length !== 4 || p.some((n) => !(n >= 0 && n <= 255))) return true;
  const [a, b] = p;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  );
}

export type Resolver = (host: string) => Promise<string[]>;
const resolveAll: Resolver = async (host) => (await lookup(host, { all: true })).map((r) => r.address);

async function publicHost(url: string, resolve: Resolver): Promise<boolean> {
  const host = new URL(url).hostname.replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.internal') || host.endsWith('.local')) return false;
  const ips = isIP(host) ? [host] : await resolve(host).catch(() => []);
  return ips.length > 0 && ips.every((ip) => !privateAddress(ip));
}

/** Fetches a public page's HTML, following redirects by hand so each hop is checked. */
export async function fetchHtml(start: string, resolve: Resolver = resolveAll, f: typeof fetch = fetch): Promise<{ url: string; html: string } | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    let url = start;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      if (!(await publicHost(url, resolve))) return null;
      const res = await f(url, {
        redirect: 'manual',
        signal: ctrl.signal,
        headers: { accept: 'text/html,application/xhtml+xml', 'accept-language': 'en', 'user-agent': 'Mozilla/5.0 (compatible; YuleCitiesBot/1.0; wishlist link preview)' },
      });
      if (res.status >= 300 && res.status < 400) {
        const next = res.headers.get('location');
        const nextUrl = next ? safeUrl(new URL(next, url).href) : null;
        if (!nextUrl) return null;
        url = nextUrl;
        continue;
      }
      if (!res.ok || !(res.headers.get('content-type') ?? '').includes('html') || !res.body) return null;
      const reader = res.body.getReader();
      const chunks: Uint8Array[] = [];
      let size = 0;
      while (size < MAX_BYTES) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        size += value.byteLength;
      }
      void reader.cancel().catch(() => {});
      return { url, html: new TextDecoder().decode(Buffer.concat(chunks)) };
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };
function decode(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

function metaTags(html: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const attr = (n: string) => tag.match(new RegExp(`\\b${n}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i'));
    const key = attr('property') ?? attr('name') ?? attr('itemprop');
    const val = attr('content');
    if (!key || !val) continue;
    const k = (key[2] ?? key[3]).toLowerCase();
    if (!out.has(k)) out.set(k, decode(val[2] ?? val[3]));
  }
  return out;
}

type Json = Record<string, unknown>;
function findProduct(node: unknown): Json | null {
  if (Array.isArray(node)) {
    for (const n of node) {
      const hit = findProduct(n);
      if (hit) return hit;
    }
    return null;
  }
  if (!node || typeof node !== 'object') return null;
  const o = node as Json;
  const type = o['@type'];
  if (type === 'Product' || (Array.isArray(type) && type.includes('Product'))) return o;
  return findProduct(o['@graph']);
}

function first(v: unknown): unknown {
  return Array.isArray(v) ? v[0] : v;
}

/** "24.99" and "USD" become "$24.99". Unknown currencies keep their code. */
export function formatPrice(amount: unknown, currency: unknown): string | undefined {
  const n = typeof amount === 'number' ? amount : parseFloat(String(amount ?? '').replace(/[^0-9.]/g, ''));
  if (!Number.isFinite(n) || n <= 0 || n > 1e7) return undefined;
  const cur = typeof currency === 'string' && /^[A-Z]{3}$/i.test(currency) ? currency.toUpperCase() : null;
  if (!cur) return n.toFixed(2);
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency: cur }).format(n);
  } catch {
    return `${n.toFixed(2)} ${cur}`;
  }
}

/** Reads a shop page. Every field is optional; the url and site always stay. */
export function parseProduct(html: string, url: string): Product {
  const meta = metaTags(html);
  let ld: Json | null = null;
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      ld = findProduct(JSON.parse(m[1]));
    } catch {
      /* broken JSON-LD is common */
    }
    if (ld) break;
  }
  const offer = ld ? (first(ld.offers) as Json | undefined) : undefined;
  const ldImage = ld ? first(ld.image) : undefined;
  const titleTag = html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1];

  const rawTitle = cleanText(decode(String((ld?.name as string) ?? meta.get('og:title') ?? meta.get('twitter:title') ?? titleTag ?? '')), 90);
  // Shops that turn bots away still answer, with a page that says so. Those titles are no use.
  const title = /^(products?|shop|home|just a moment|access denied|attention required|robot|captcha|are you a (human|robot)|page not found|404|403|error|sign in|log in)\b/i.test(rawTitle) ? '' : rawTitle;
  const rawImage = (typeof ldImage === 'string' ? ldImage : (ldImage as Json | undefined)?.url) ?? meta.get('og:image') ?? meta.get('og:image:secure_url') ?? meta.get('twitter:image');
  let image: string | undefined;
  if (typeof rawImage === 'string') {
    try {
      const abs = safeUrl(new URL(rawImage, url).href);
      if (abs && abs !== url && new URL(abs).protocol === 'https:') image = abs;
    } catch {
      /* ignore */
    }
  }
  const price =
    formatPrice(offer?.price ?? offer?.lowPrice, offer?.priceCurrency) ??
    formatPrice(meta.get('product:price:amount') ?? meta.get('og:price:amount'), meta.get('product:price:currency') ?? meta.get('og:price:currency'));
  const site = cleanText(meta.get('og:site_name') ?? '', 40) || siteOf(url);

  return { url, site, ...(title ? { title } : {}), ...(image ? { image } : {}), ...(price ? { price } : {}) };
}

export type ProductLookup = (url: string) => Promise<Product>;

/** Looks a link up. On any failure the wish still gets a plain link to the shop. */
export const lookupProduct: ProductLookup = async (url) => {
  const page = await fetchHtml(url);
  if (!page) return { url, site: siteOf(url) };
  return parseProduct(page.html, url);
};
