// Pages, guestbooks and hit counts. Every page is cached in memory (there
// are a few thousand at most) and written to Netlify Blobs straight away.
// Hit counts are batched for one second, then written.

import { HOOD_META } from '../shared/hoods.ts';
import { orderRing } from '../shared/ring.ts';
import type { Draft, GuestbookEntry, OpenView, Page, PageView, RingEntry } from '../shared/types.ts';
import type { KV } from './kv.ts';
import { slugify, token } from './util.ts';

const GUESTBOOK_MAX = 200;
const HIT_FLUSH_MS = 1_000;

export class Store {
  private pages = new Map<string, Page>();
  private books = new Map<string, GuestbookEntry[]>();
  private dirtyHits = new Set<string>();
  private hitTimer: ReturnType<typeof setTimeout> | null = null;
  private ringCache: RingEntry[] | null = null;

  constructor(
    readonly kv: KV,
    private log: (m: string) => void = () => {},
  ) {}

  async load(): Promise<void> {
    const index = (await this.kv.get<string[]>('index')) ?? [];
    const pages = await Promise.all(index.map((slug) => this.kv.get<Page>(`page/${slug}`)));
    for (const p of pages) if (p) this.pages.set(p.slug, p);
    this.log(`store: ${this.pages.size} pages`);
  }

  get size(): number {
    return this.pages.size;
  }

  get(slug: string): Page | undefined {
    return this.pages.get(slug);
  }

  all(): Page[] {
    return [...this.pages.values()];
  }

  /** True when nobody lives at that address. */
  free(slug: string): boolean {
    return !this.pages.has(slug);
  }

  private uniqueSlug(name: string): string {
    const base = slugify(name);
    if (!this.pages.has(base)) return base;
    for (let i = 2; i < 10_000; i++) {
      const s = `${base.slice(0, 17)}-${i}`;
      if (!this.pages.has(s)) return s;
    }
    return `${base.slice(0, 12)}-${token(4).toLowerCase().replace(/[^a-z0-9]/g, '')}`;
  }

  async create(draft: Draft, extra: Partial<Page> = {}): Promise<Page> {
    const now = new Date().toISOString();
    const wanted = extra.slug ?? draft.slug;
    const slug = wanted && this.free(wanted) ? wanted : this.uniqueSlug(wanted ?? draft.brief.name);
    const page: Page = {
      slug,
      name: draft.brief.name,
      from: draft.brief.from,
      neighborhood: draft.brief.hood,
      occasion: draft.brief.occasion,
      brief: draft.brief,
      blocks: draft.blocks,
      design: draft.design,
      stamps: draft.stamps,
      palette: draft.palette,
      tune: draft.tune,
      hiddenNote: draft.hiddenNote,
      wrapped: true,
      opensAt: draft.opensAt,
      createdAt: now,
      openedAt: null,
      hits: 0,
      ringIndex: 0,
      giftKey: token(),
      ownerToken: null,
      editKey: token(),
      ...extra,
    };
    page.slug = slug;
    this.pages.set(page.slug, page);
    this.ringCache = null;
    await this.kv.set(`page/${page.slug}`, page);
    await this.kv.set('index', [...this.pages.keys()]);
    return page;
  }

  async save(page: Page): Promise<void> {
    this.pages.set(page.slug, page);
    this.ringCache = null;
    await this.kv.set(`page/${page.slug}`, page);
  }

  /** Replaces a wrapped page's contents. The address and keys stay. */
  async update(page: Page, draft: Draft): Promise<Page> {
    Object.assign(page, {
      name: draft.brief.name,
      from: draft.brief.from,
      neighborhood: draft.brief.hood,
      occasion: draft.brief.occasion,
      brief: draft.brief,
      blocks: draft.blocks,
      design: draft.design,
      stamps: draft.stamps,
      palette: draft.palette,
      tune: draft.tune,
      hiddenNote: draft.hiddenNote,
      opensAt: draft.opensAt,
    } satisfies Partial<Page>);
    await this.save(page);
    return page;
  }

  /** Removes a page and its guestbook for good. */
  async remove(slug: string): Promise<boolean> {
    if (!this.pages.delete(slug)) return false;
    this.books.delete(slug);
    this.dirtyHits.delete(slug);
    this.ringCache = null;
    await Promise.all([this.kv.delete(`page/${slug}`), this.kv.delete(`guestbook/${slug}`)]);
    await this.kv.set('index', [...this.pages.keys()]);
    return true;
  }

  /** Who holds this key: the giver (editKey), the recipient (ownerToken) or nobody. */
  role(slug: string, key: string | undefined): 'maker' | 'owner' | null {
    const p = this.pages.get(slug);
    if (!p || !key) return null;
    if (p.ownerToken && p.ownerToken === key) return 'owner';
    if (p.editKey && p.editKey === key) return 'maker';
    return null;
  }

  /** Recipient opens the gift with its key. Returns null on a wrong key. */
  async open(slug: string, key: string): Promise<Page | null> {
    const page = this.pages.get(slug);
    if (!page || page.giftKey !== key) return null;
    if (page.wrapped) {
      page.wrapped = false;
      page.openedAt = new Date().toISOString();
      page.ownerToken = token();
      await this.save(page);
    }
    return page;
  }

  isOwner(slug: string, ownerToken: string | undefined): boolean {
    const p = this.pages.get(slug);
    return !!p && !!p.ownerToken && !!ownerToken && p.ownerToken === ownerToken;
  }

  view(page: Page): PageView {
    if (page.wrapped) {
      return {
        wrapped: true,
        slug: page.slug,
        name: page.name,
        from: page.from,
        neighborhood: page.neighborhood,
        occasion: page.occasion,
        palette: publicPalette(page),
        opensAt: page.opensAt,
        createdAt: page.createdAt,
        hits: page.hits,
      };
    }
    const { giftKey: _k, ownerToken: _o, editKey: _e, hiddenNote: _n, wrapped: _w, brief: _b, seeded: _s, wishlist: _wl, ...rest } = page;
    return { ...rest, wrapped: false } satisfies OpenView;
  }

  ring(): RingEntry[] {
    if (!this.ringCache) {
      this.ringCache = orderRing(this.all()).map((p) => ({
        slug: p.slug,
        name: p.name,
        title: p.wrapped ? 'Under Construction' : p.blocks.title,
        neighborhood: p.neighborhood,
        palette: publicPalette(p),
        wrapped: p.wrapped,
        hits: p.hits,
        createdAt: p.createdAt,
        occasion: p.occasion,
      }));
    }
    // Hits change often; read them live.
    return this.ringCache.map((r) => ({ ...r, hits: this.pages.get(r.slug)?.hits ?? r.hits }));
  }

  addHit(slug: string): number {
    const p = this.pages.get(slug);
    if (!p) return 0;
    p.hits += 1;
    this.dirtyHits.add(slug);
    if (!this.hitTimer) this.hitTimer = setTimeout(() => void this.flushHits(), HIT_FLUSH_MS);
    return p.hits;
  }

  async flushHits(): Promise<void> {
    if (this.hitTimer) clearTimeout(this.hitTimer);
    this.hitTimer = null;
    const slugs = [...this.dirtyHits];
    this.dirtyHits.clear();
    await Promise.all(
      slugs.map((s) => {
        const p = this.pages.get(s);
        return p ? this.kv.set(`page/${s}`, p) : Promise.resolve();
      }),
    );
  }

  async guestbook(slug: string): Promise<GuestbookEntry[]> {
    let book = this.books.get(slug);
    if (!book) {
      book = (await this.kv.get<GuestbookEntry[]>(`guestbook/${slug}`)) ?? [];
      this.books.set(slug, book);
    }
    return book;
  }

  async sign(entry: GuestbookEntry): Promise<void> {
    const book = await this.guestbook(entry.slug);
    book.unshift(entry);
    if (book.length > GUESTBOOK_MAX) book.length = GUESTBOOK_MAX;
    await this.kv.set(`guestbook/${entry.slug}`, book);
  }
}

/** A designed page has no named palette, so boxes and ring cards use its neighborhood's. */
function publicPalette(p: Page): string {
  return p.palette === 'custom' ? HOOD_META[p.neighborhood].palettes[0] : p.palette;
}
