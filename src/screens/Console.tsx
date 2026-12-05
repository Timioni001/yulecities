// The builder console: every page this device made or unwrapped, with live
// stats, links, a QR gift card, edit while wrapped and delete.
import { Check, Copy, ExternalLink, Gift, KeyRound, Link2, Pencil, Plus, QrCode, Share2, Trash2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { HOOD_META } from '../../shared/hoods.ts';
import { OCCASION_META } from '../../shared/occasions.ts';
import type { ManageView } from '../../shared/types.ts';
import { Snowfall } from '../components/festive/Snowfall.tsx';
import { GiftCardSheet, type GiftCardInfo } from '../components/GiftCard.tsx';
import { Num } from '../components/Num.tsx';
import { FestiveHeading, Footer, TopBar } from '../components/Shell.tsx';
import { CalendarLink, NotifyButton } from '../components/NotifyButton.tsx';
import { Button } from '../components/ui/button.tsx';
import { Sheet } from '../components/ui/sheet.tsx';
import { api, ApiError } from '../lib/api.ts';
import { celebrate } from '../lib/confetti.ts';
import { copy } from '../lib/copy.ts';
import { addMine, EDIT_HANDOFF, forgetMine, manageLink, myPages, parseManage, type MyPage } from '../lib/identity.ts';
import { room } from '../lib/net.ts';
import { absolute, navigate, pageUrl } from '../lib/router.ts';
import { cn } from '../lib/utils.ts';
import { paletteStyle } from '../retro/palettes.ts';
import { StampArt } from '../retro/pixels.tsx';

const k = copy.console;
const REFRESH_MS = 8_000;

type Row = { mine: MyPage; view?: ManageView; error?: 'gone' | 'denied' | 'network' };

const fmtDate = (iso: string) => new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(k.copied);
  } catch {
    toast(text);
  }
}

export function Console() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [card, setCard] = useState<GiftCardInfo | null>(null);
  const [confirm, setConfirm] = useState<Row | null>(null);

  const load = useCallback(async () => {
    const mine = myPages();
    const out = await Promise.all(
      mine.map(async (m): Promise<Row> => {
        try {
          return { mine: m, view: await api.manage(m.slug, m.key) };
        } catch (err) {
          const status = err instanceof ApiError ? err.status : 0;
          return { mine: m, error: status === 404 ? 'gone' : status === 403 ? 'denied' : 'network' };
        }
      }),
    );
    // One row per page: prefer the maker's key, it can do more while wrapped.
    const bySlug = new Map<string, Row>();
    for (const r of out) {
      const have = bySlug.get(r.mine.slug);
      if (!have || (!have.view && r.view) || (r.view?.role === 'owner' && have.view?.role === 'maker' && !have.view.wrapped)) bySlug.set(r.mine.slug, r);
    }
    const rows = [...bySlug.values()];
    // Giver ping: the first time the console sees one of your gifts opened, celebrate it.
    for (const r of rows) {
      const v = r.view;
      if (!v || v.role !== 'maker' || v.wrapped) continue;
      const seen = `yc:seen-open:${v.slug}`;
      try {
        if (localStorage.getItem(seen)) continue;
        localStorage.setItem(seen, '1');
      } catch {
        continue;
      }
      toast.success(k.justOpened(v.name), { icon: '🎁', duration: 6000 });
      celebrate();
    }
    setRows(rows);
  }, []);

  useEffect(() => {
    room.enter(null);
    document.title = `${k.tag} · ${copy.brand}`;
    // A manage link puts its key in the hash. Take it, then tidy the address bar.
    const m = parseManage(decodeURIComponent(location.hash.slice(1)));
    if (m) {
      addMine(m.slug, m.key);
      history.replaceState(null, '', '/console');
      toast.success(k.imported);
    }
    void load();
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, REFRESH_MS);
    return () => {
      clearInterval(t);
      document.title = `${copy.brand} · Gift someone a homepage`;
    };
  }, [load]);

  const totals = useMemo(() => {
    const v = (rows ?? []).flatMap((r) => (r.view ? [r.view] : []));
    return { pages: v.length, hits: v.reduce((a, b) => a + b.hits, 0), signs: v.reduce((a, b) => a + b.guestbook, 0), live: v.reduce((a, b) => a + b.live, 0) };
  }, [rows]);

  const remove = async (r: Row) => {
    setConfirm(null);
    if (r.view) {
      try {
        await api.remove(r.mine.slug, r.mine.key);
        toast.success(k.deleted);
      } catch (err) {
        toast.error(err instanceof ApiError ? err.message : copy.errors.network);
        return;
      }
    }
    forgetMine(r.mine.slug);
    void load();
  };

  const edit = (r: Row) => {
    if (!r.view?.draft) return toast(k.lockedEdit);
    try {
      sessionStorage.setItem(EDIT_HANDOFF, JSON.stringify({ slug: r.mine.slug, key: r.mine.key, draft: r.view.draft }));
    } catch {
      // fine: the maker starts fresh
    }
    navigate('/make');
  };

  return (
    <div className="relative min-h-dvh overflow-hidden">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[420px]" aria-hidden="true">
        <Snowfall density={0.00005} className="opacity-50" />
      </div>
      <TopBar />
      <main className="relative mx-auto max-w-6xl px-5 pb-24 pt-10 sm:pt-14">
        <span className="tag">{k.tag}</span>
        <FestiveHeading as="h1" parts={k.title} className="mt-4 text-[44px] sm:text-[64px]" />
        <p className="mt-3 max-w-[56ch] text-[17px] text-ink-2">{k.lede}</p>

        <div className="mt-8 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {(
            [
              ['pages', totals.pages],
              ['hits', totals.hits],
              ['signs', totals.signs],
              ['live', totals.live],
            ] as const
          ).map(([key, n]) => (
            <div key={key} className="card rounded-[20px] px-4 py-4">
              <span className={cn('tag', key === 'live' && n > 0 && 'tag-live')}>{k.stats[key]}</span>
              <div className="mt-2 text-[32px] font-semibold leading-none tabular-nums">
                <Num value={n} />
              </div>
            </div>
          ))}
        </div>

        <div className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
          <section aria-label={k.tag} className="min-w-0">
            {rows === null ? (
              <div className="grid gap-3">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="card h-40 animate-pulse rounded-[24px]" />
                ))}
              </div>
            ) : rows.length === 0 ? (
              <Empty />
            ) : (
              <ul className="grid gap-3">
                <AnimatePresence initial={false}>
                  {rows.map((r) => (
                    <motion.li key={r.mine.slug} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }} transition={{ duration: 0.2 }}>
                      <PageRow
                        row={r}
                        onCard={(info) => setCard(info)}
                        onEdit={() => edit(r)}
                        onDelete={() => setConfirm(r)}
                        onForget={() => {
                          forgetMine(r.mine.slug);
                          void load();
                        }}
                      />
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            )}
          </section>

          <aside className="flex flex-col gap-4 lg:sticky lg:top-24 lg:self-start">
            <ImportBox onAdded={() => void load()} />
            <div className="card rounded-[24px] p-5">
              <span className="tag">{copy.nav.make}</span>
              <p className="mt-3 text-[15px] text-ink-2">{k.emptyLede}</p>
              <Button variant="primary" size="lg" className="mt-4 w-full" onClick={() => navigate('/make')}>
                <Gift />
                {copy.nav.make}
              </Button>
            </div>
          </aside>
        </div>
      </main>
      <Footer />

      <GiftCardSheet info={card} open={!!card} onOpenChange={(v) => !v && setCard(null)} />
      <Sheet open={!!confirm} onOpenChange={(v) => !v && setConfirm(null)} title={confirm?.view ? k.confirmTitle(confirm.view.name) : ''} description={k.confirmLede}>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button variant="primary" size="lg" className="flex-1" onClick={() => confirm && void remove(confirm)}>
            <Trash2 />
            {k.confirmYes}
          </Button>
          <Button size="lg" className="flex-1" onClick={() => setConfirm(null)}>
            {k.cancel}
          </Button>
        </div>
      </Sheet>
    </div>
  );
}

function Empty() {
  return (
    <div className="card flex flex-col items-start rounded-[26px] p-8">
      <StampArt stamp="gift" size={48} />
      <h2 className="h2 mt-4 text-[28px]">{k.emptyTitle}</h2>
      <p className="mt-2 text-[16px] text-ink-2">{k.emptyLede}</p>
      <Button variant="primary" size="lg" className="mt-6" onClick={() => navigate('/make')}>
        {copy.nav.make}
      </Button>
    </div>
  );
}

function ImportBox({ onAdded }: { onAdded: () => void }) {
  const [text, setText] = useState('');
  const submit = () => {
    const m = parseManage(text);
    if (!m) return toast.error(k.importBad);
    addMine(m.slug, m.key);
    setText('');
    toast.success(k.imported);
    onAdded();
  };
  return (
    <form
      className="card rounded-[24px] p-5"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <span className="tag">{k.importTitle}</span>
      <p className="mt-3 text-[15px] text-ink-2">{k.importLede}</p>
      <div className="mt-4 flex items-center gap-2 rounded-full border border-line bg-bg-2 p-1.5 pl-4 focus-within:border-line-2">
        <KeyRound className="size-4 shrink-0 text-ink-3" aria-hidden="true" />
        <input className="h-9 min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-3" value={text} onChange={(e) => setText(e.target.value)} placeholder={k.importPh} aria-label={k.importPh} autoComplete="off" spellCheck={false} />
        <Button size="sm" variant="secondary" type="submit" disabled={!text.trim()}>
          <Plus />
          {k.importAdd}
        </Button>
      </div>
    </form>
  );
}

function Action({ icon, label, onClick, tone, copies }: { icon: ReactNode; label: string; onClick: () => void; tone?: 'danger'; copies?: boolean }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        onClick();
        if (copies) {
          setDone(true);
          setTimeout(() => setDone(false), 1400);
        }
      }}
      className={cn(
        'inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium ring-1 ring-inset transition-[background-color,transform] active:scale-95 [&_svg]:size-3.5',
        tone === 'danger' ? 'text-[#ff8a8f] ring-[#ea3943]/30 hover:bg-[#ea3943]/10' : 'bg-bg-2 text-ink-2 ring-line hover:text-ink',
      )}
    >
      {done ? <Check /> : icon}
      {done ? k.copied : label}
    </button>
  );
}

function PageRow({ row, onCard, onEdit, onDelete, onForget }: { row: Row; onCard: (i: GiftCardInfo) => void; onEdit: () => void; onDelete: () => void; onForget: () => void }) {
  const { mine, view: v, error } = row;
  if (!v) {
    return (
      <div className="card flex items-center justify-between gap-3 rounded-[24px] p-4">
        <div className="min-w-0">
          <span className="block truncate font-mono text-[14px] text-ink">/~{mine.slug}</span>
          <span className="text-[13px] text-ink-3">{error === 'gone' ? k.gone : error === 'denied' ? k.noAccess : copy.errors.network}</span>
        </div>
        {error !== 'network' ? <Action icon={<X />} label={k.forget} onClick={onForget} /> : null}
      </div>
    );
  }
  const meta = HOOD_META[v.neighborhood];
  const om = OCCASION_META[v.occasion];
  const pub = absolute(pageUrl(v.slug));
  const gift = v.giftKey ? `${pub}?gift=${v.giftKey}` : null;
  const locked = v.wrapped && v.opensAt && Date.parse(v.opensAt) > Date.now();
  const status = v.wrapped ? (locked ? k.opensOn(fmtDate(v.opensAt!)) : k.wrapped) : k.opened(fmtDate(v.openedAt ?? v.createdAt));
  const share = async () => {
    const url = gift ?? pub;
    if (typeof navigator.share === 'function') await navigator.share({ title: `A homepage for ${v.name}`, url }).catch(() => {});
    else await copyText(url);
  };

  return (
    <article className="card flex flex-col gap-4 rounded-[26px] p-2 sm:flex-row">
      <a
        href={pageUrl(v.slug)}
        onClick={(e) => {
          e.preventDefault();
          navigate(pageUrl(v.slug));
        }}
        className={`y2k hood-${v.neighborhood} relative flex h-36 shrink-0 flex-col items-center justify-center gap-2 overflow-hidden rounded-[20px] px-4 text-center sm:h-auto sm:w-52`}
        style={{ ...paletteStyle(v.palette, v.neighborhood), minHeight: 0 }}
        aria-label={`${k.view} /~${v.slug}`}
      >
        <StampArt stamp={v.stamps[0] ?? meta.stamps[0]} size={38} className="y-stamp" />
        <span className="y-title line-clamp-2" style={{ fontSize: 18, margin: 0 }}>
          {v.wrapped ? `${v.name}'s page` : v.title}
        </span>
        {v.live > 0 ? <span className="tag tag-live absolute right-2.5 top-2.5 rounded-full bg-black/60 px-2 py-0.5 text-[11px] text-white">{copy.ringPage.here(v.live)}</span> : null}
      </a>

      <div className="flex min-w-0 flex-1 flex-col gap-3 px-2 pb-2 sm:py-2 sm:pr-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn('rounded-full px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.06em]', v.wrapped ? 'bg-holly/15 text-holly-3' : 'bg-pine/40 text-[#7fe0b0]')}>{status}</span>
          <span className="rounded-full bg-bg-2 px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.06em] text-ink-3 ring-1 ring-inset ring-line">{om.label}</span>
          <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-ink-3">{v.role === 'maker' ? k.made : k.owned}</span>
        </div>
        <div className="min-w-0">
          <h3 className="truncate text-[19px] font-semibold leading-tight">{v.name}</h3>
          <button type="button" onClick={() => void copyText(pub)} className="mt-0.5 flex max-w-full items-center gap-1.5 truncate font-mono text-[13px] text-ink-3 hover:text-ink">
            <Link2 className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {location.host}/~{v.slug}
            </span>
          </button>
        </div>
        <dl className="flex gap-5 text-[13px] text-ink-3">
          <div>
            <dt className="sr-only">{k.stats.hits}</dt>
            <dd>
              <span className="font-semibold tabular-nums text-ink">{v.hits.toLocaleString()}</span> {k.stats.hits.toLowerCase()}
            </dd>
          </div>
          <div>
            <dt className="sr-only">{k.stats.signs}</dt>
            <dd>
              <span className="font-semibold tabular-nums text-ink">{v.guestbook}</span> {k.stats.signs.toLowerCase()}
            </dd>
          </div>
          {v.wishes ? (
            <div>
              <dt className="sr-only">{copy.wish.title}</dt>
              <dd>
                <span className="font-semibold tabular-nums text-ink">
                  {v.wishesClaimed}/{v.wishes}
                </span>{' '}
                {k.wishes}
              </dd>
            </div>
          ) : null}
        </dl>
        <div className="flex flex-wrap gap-1.5">
          <Action icon={<ExternalLink />} label={k.view} onClick={() => navigate(pageUrl(v.slug))} />
          {gift ? <Action icon={<Gift />} label={k.giftLink} copies onClick={() => void copyText(gift)} /> : <Action icon={<Copy />} label={k.publicLink} copies onClick={() => void copyText(pub)} />}
          {gift ? <Action icon={<QrCode />} label={k.card} onClick={() => onCard({ slug: v.slug, name: v.name, from: v.from, palette: v.palette, occasion: v.occasion, url: gift })} /> : null}
          <Action icon={<Share2 />} label={k.share} onClick={() => void share()} />
          {v.canEdit ? <Action icon={<Pencil />} label={k.edit} onClick={onEdit} /> : null}
          <Action icon={<KeyRound />} label={k.manage} copies onClick={() => void copyText(manageLink(mine.slug, mine.key))} />
          {v.canDelete ? <Action icon={<Trash2 />} label={k.remove} onClick={onDelete} tone="danger" /> : <Action icon={<X />} label={k.forget} onClick={onForget} />}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <NotifyButton kind="page" id={v.slug} secret={mine.key} />
          {v.wrapped && v.opensAt ? <CalendarLink href={`/api/pages/${v.slug}/ics`} /> : null}
          <span className="text-[12px] text-ink-3">{v.role === 'maker' ? k.notifyMaker : k.notifyOwner}</span>
        </div>
      </div>
    </article>
  );
}
