import { ArrowRight, Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { HOOD_META } from '../../shared/hoods.ts';
import type { OpenView } from '../../shared/types.ts';
import { TopBar } from '../components/Shell.tsx';
import { Button } from '../components/ui/button.tsx';
import { api } from '../lib/api.ts';
import { copy } from '../lib/copy.ts';
import { room } from '../lib/net.ts';
import { useRing } from '../lib/ring.ts';
import { navigate, pageUrl } from '../lib/router.ts';
import { RetroPage } from '../retro/RetroPage.tsx';

const t = copy.tour;
const DWELL = 9000;

export function Tour() {
  const ring = useRing();
  const stops = useMemo(() => (ring ?? []).filter((r) => !r.wrapped), [ring]);
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [pages, setPages] = useState<Record<string, OpenView>>({});
  const [elapsed, setElapsed] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => room.enter(null), []);

  const n = stops.length;
  const cur = n ? stops[i % n] : null;

  // Load the current stop and the next one.
  useEffect(() => {
    for (const s of [stops[i % n], stops[(i + 1) % n]]) {
      if (!s || pages[s.slug]) continue;
      api
        .page(s.slug)
        .then((r) => !r.page.wrapped && setPages((p) => ({ ...p, [s.slug]: r.page as OpenView })))
        .catch(() => {});
    }
  }, [i, n, stops, pages]);

  // Advance, and slowly scroll each page so it feels like surfing.
  useEffect(() => {
    setElapsed(0);
    scroller.current?.scrollTo({ top: 0 });
  }, [i]);
  useEffect(() => {
    if (!playing || !n || !cur || !pages[cur.slug]) return;
    const started = Date.now() - elapsed;
    const id = setInterval(() => {
      const e = Date.now() - started;
      setElapsed(e);
      const el = scroller.current;
      if (el && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const max = el.scrollHeight - el.clientHeight;
        el.scrollTop = Math.max(0, Math.min(max, (max * (e - 1500)) / (DWELL - 2500)));
      }
      if (e >= DWELL) setI((x) => (x + 1) % n);
    }, 50);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, n, cur?.slug, !!(cur && pages[cur.slug])]);

  const page = cur ? pages[cur.slug] : undefined;
  const go = (d: number) => n && setI((x) => (x + d + n) % n);

  return (
    <div className="flex h-dvh flex-col">
      <TopBar />
      <div className="border-b border-line bg-bg">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-5 py-3">
          <div className="min-w-0 flex-1">
            <span className="tag">
              {t.tag}
              {n ? ` · ${t.of((i % n) + 1, n)}` : ''}
            </span>
            <AnimatePresence mode="wait">
              <motion.p key={cur?.slug ?? 'x'} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }} className="mt-1 truncate text-[16px] font-medium">
                {cur ? `${cur.title}` : t.loading}
                {cur ? <span className="ml-2 font-mono text-[12px] text-ink-3">{HOOD_META[cur.neighborhood].name}</span> : null}
              </motion.p>
            </AnimatePresence>
          </div>
          <div className="flex items-center gap-1.5">
            <Button size="icon" onClick={() => go(-1)} aria-label={t.prev} disabled={n < 2}>
              <SkipBack />
            </Button>
            <Button size="icon" onClick={() => setPlaying((p) => !p)} aria-label={playing ? t.pause : t.play}>
              {playing ? <Pause /> : <Play />}
            </Button>
            <Button size="icon" onClick={() => go(1)} aria-label={t.next} disabled={n < 2}>
              <SkipForward />
            </Button>
            <Button size="sm" variant="primary" className="ml-1.5" onClick={() => cur && navigate(pageUrl(cur.slug))} disabled={!cur}>
              <span className="hidden sm:inline">{t.visit}</span>
              <ArrowRight />
            </Button>
          </div>
        </div>
        <div className="h-0.5 bg-bg-2">
          <div className="h-full bg-holly transition-[width] duration-100 ease-linear" style={{ width: `${Math.min(100, (elapsed / DWELL) * 100)}%` }} />
        </div>
      </div>
      <div ref={scroller} className="relative min-h-0 flex-1 overflow-y-auto">
        {ring && n === 0 ? (
          <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-5 py-20 text-center">
            <p className="text-[17px] text-ink-2">{t.empty}</p>
            <Button variant="primary" onClick={() => navigate('/make')}>
              {copy.nav.make}
            </Button>
          </div>
        ) : (
          <AnimatePresence mode="wait">
            {page ? (
              <motion.div key={page.slug} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }} className="min-h-full">
                <RetroPage name={page.name} from={page.from} hood={page.neighborhood} palette={page.palette} design={page.design} stamps={page.stamps} tune={page.tune} blocks={page.blocks} hits={page.hits} updatedAt={page.openedAt ?? page.createdAt} mode="live" className="min-h-full" />
              </motion.div>
            ) : (
              <motion.div key="loading" className="grid h-full place-items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <span className="tag tag-live">{t.loading}</span>
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}
