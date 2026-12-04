import { Search, X } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { HOOD_META, HOODS, type Hood } from '../../shared/hoods.ts';
import { Snowfall } from '../components/festive/Snowfall.tsx';
import { RingCard } from '../components/RingCard.tsx';
import { FestiveHeading, Footer, TopBar } from '../components/Shell.tsx';
import { Button } from '../components/ui/button.tsx';
import { copy } from '../lib/copy.ts';
import { room, useRoom } from '../lib/net.ts';
import { useRing } from '../lib/ring.ts';
import { navigate } from '../lib/router.ts';
import { cn } from '../lib/utils.ts';

const r = copy.ringPage;
type Sort = 'live' | 'hits' | 'new';

export function Ring() {
  const ring = useRing();
  const live = useRoom((s) => s.live);
  const [q, setQ] = useState('');
  const [hood, setHood] = useState<Hood | null>(() => {
    const h = new URLSearchParams(location.search).get('hood') as Hood | null;
    return h && HOODS.includes(h) ? h : null;
  });
  const [sort, setSort] = useState<Sort>('live');
  useEffect(() => room.enter(null), []);
  useEffect(() => {
    history.replaceState(null, '', hood ? `/ring?hood=${hood}` : '/ring');
  }, [hood]);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const out = (ring ?? []).filter(
      (e) => (!hood || e.neighborhood === hood) && (!needle || `${e.name} ${e.title} ${e.slug}`.toLowerCase().includes(needle)),
    );
    const by = {
      live: (a: (typeof out)[0], b: (typeof out)[0]) => (live[b.slug] ?? 0) - (live[a.slug] ?? 0) || b.hits - a.hits,
      hits: (a: (typeof out)[0], b: (typeof out)[0]) => b.hits - a.hits,
      new: (a: (typeof out)[0], b: (typeof out)[0]) => b.createdAt.localeCompare(a.createdAt),
    }[sort];
    return [...out].sort(by);
  }, [ring, q, hood, sort, live]);

  return (
    <div className="min-h-dvh">
      <TopBar />
      <main>
        <section className="relative overflow-hidden border-b border-line">
          <Snowfall density={0.00005} className="opacity-60" />
          <div className="relative mx-auto max-w-6xl px-5 pb-10 pt-12 sm:pt-16">
            <span className="tag">{r.tag}</span>
            <FestiveHeading as="h1" parts={r.title} className="mt-4 text-[44px] sm:text-[64px]" />
            <p className="mt-3 max-w-[48ch] text-[17px] text-ink-2">{r.lede}</p>

            <div className="mt-8 flex flex-col gap-3 lg:flex-row lg:items-center">
              <label className="relative flex-1">
                <span className="sr-only">{r.search}</span>
                <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-ink-3" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder={r.search}
                  className="h-12 w-full rounded-full border border-line bg-bg-2 pl-11 pr-11 text-[16px] outline-none placeholder:text-ink-3 focus:border-line-2"
                />
                {q ? (
                  <button type="button" onClick={() => setQ('')} className="absolute right-3 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-ink-3 hover:bg-card hover:text-ink" aria-label="Clear search">
                    <X className="size-4" />
                  </button>
                ) : null}
              </label>
              <div className="flex rounded-full bg-bg-2 p-1 ring-1 ring-inset ring-line" role="radiogroup" aria-label="Sort">
                {(Object.keys(r.sort) as Sort[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={sort === k}
                    onClick={() => setSort(k)}
                    className={cn('h-10 flex-1 whitespace-nowrap rounded-full px-4 text-[14px] transition-colors', sort === k ? 'bg-ink text-bg' : 'text-ink-2 hover:text-ink')}
                  >
                    {r.sort[k]}
                  </button>
                ))}
              </div>
            </div>

            <div className="no-scrollbar -mx-5 mt-4 flex gap-2 overflow-x-auto px-5 pb-1">
              {[null, ...HOODS].map((h) => (
                <button
                  key={h ?? 'all'}
                  type="button"
                  onClick={() => setHood(h)}
                  aria-pressed={hood === h}
                  className={cn(
                    'h-10 shrink-0 rounded-full px-4 text-[14px] ring-1 ring-inset transition-colors',
                    hood === h ? 'bg-holly text-white ring-holly' : 'bg-bg-2 text-ink-2 ring-line hover:text-ink',
                  )}
                >
                  {h ? HOOD_META[h].name : r.all}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-10">
          <p className="mb-5 font-mono text-[12px] uppercase tracking-[0.06em] text-ink-3" aria-live="polite">
            {ring ? r.count(list.length) : copy.gift.loading}
          </p>
          {ring && list.length === 0 ? (
            <div className="card flex flex-col items-start gap-4 rounded-[26px] p-8">
              <p className="text-[17px] text-ink-2">{r.empty}</p>
              <Button variant="primary" onClick={() => navigate('/make')}>
                {copy.nav.make}
              </Button>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {ring
                ? list.map((e) => (
                    <motion.div key={e.slug} layout transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}>
                      <RingCard entry={e} live={live[e.slug] ?? 0} />
                    </motion.div>
                  ))
                : Array.from({ length: 8 }, (_, i) => <div key={i} className="h-[232px] animate-pulse rounded-[26px] bg-bg-2" />)}
            </div>
          )}
        </section>
      </main>
      <Footer />
    </div>
  );
}
