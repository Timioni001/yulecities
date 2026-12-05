import { ArrowLeft, ArrowRight, Check, Play, Shuffle } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { HOOD_META, HOODS, STAMPS } from '../../shared/hoods.ts';
import type { OpenView, RingEntry } from '../../shared/types.ts';
import { BrowserFrame, Scaled } from '../components/BrowserFrame.tsx';
import { Pines, Swirl } from '../components/festive/Pines.tsx';
import { Snowfall } from '../components/festive/Snowfall.tsx';
import { ChristmasTree } from '../components/festive/Tree.tsx';
import { RingCard } from '../components/RingCard.tsx';
import { RingMap } from '../components/RingMap.tsx';
import { FestiveHeading, Footer, TopBar } from '../components/Shell.tsx';
import { Button } from '../components/ui/button.tsx';
import { api } from '../lib/api.ts';
import { copy } from '../lib/copy.ts';
import { useReducedMotion } from '../lib/hooks.ts';
import { room, useRoom } from '../lib/net.ts';
import { useRing } from '../lib/ring.ts';
import { navigate, pageUrl } from '../lib/router.ts';
import { paletteStyle } from '../retro/palettes.ts';
import { AvatarArt, StampArt } from '../retro/pixels.tsx';
import { cn } from '../lib/utils.ts';
import { RetroPage } from '../retro/RetroPage.tsx';

const f = copy.festive;
const ease = [0.22, 1, 0.36, 1] as const;
const rise = (d = 0) => ({ initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.7, ease, delay: d } });
const reveal = { initial: { opacity: 0, y: 24 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-80px' }, transition: { duration: 0.7, ease } };

export function Home() {
  const ring = useRing();
  const live = useRoom((s) => s.live);
  const surfers = useRoom((s) => s.surfers);
  useEffect(() => room.enter(null), []);

  const open = useMemo(() => (ring ?? []).filter((r) => !r.wrapped), [ring]);
  const featured = useMemo(() => [...open].sort((a, b) => b.hits - a.hits).slice(0, 6), [open]);
  const fresh = useMemo(() => [...open].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 4), [open]);

  const surfRandom = () => {
    if (open.length) navigate(pageUrl(open[Math.floor(Math.random() * open.length)].slug));
  };

  return (
    <div className="min-h-dvh">
      <TopBar />
      <main>
        <Hero featured={featured} surfers={surfers} pages={ring?.length ?? 0} onSurf={surfRandom} />

        {/* Fresh on the ring */}
        <section className="relative">
          <Swirl className="absolute right-6 top-10 size-16 text-line" />
          <div className="mx-auto max-w-6xl px-5 py-20 lg:py-28">
            <motion.div {...reveal} className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
              <div>
                <FestiveHeading parts={f.freshTitle} className="text-[40px] sm:text-[56px]" />
                <p className="mt-3 max-w-[44ch] text-[17px] text-ink-2">{f.freshLede}</p>
              </div>
              <Button onClick={() => navigate('/ring')}>
                {f.seeAll}
                <ArrowRight />
              </Button>
            </motion.div>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {ring
                ? fresh.map((r, i) => (
                    <motion.div key={r.slug} {...reveal} transition={{ ...reveal.transition, delay: i * 0.06 }}>
                      <RingCard entry={r} live={live[r.slug] ?? 0} />
                    </motion.div>
                  ))
                : Array.from({ length: 4 }, (_, i) => <div key={i} className="h-[232px] animate-pulse rounded-[26px] bg-bg-2" />)}
            </div>
          </div>
        </section>

        {/* Gift circles */}
        <section className="px-3 sm:px-5">
          <motion.div {...reveal} className="holly-band relative mx-auto grid max-w-6xl items-center gap-10 overflow-hidden rounded-[36px] px-6 py-14 sm:px-12 lg:grid-cols-[1.1fr_1fr] lg:py-20">
            <div className="relative">
              <span className="tag text-white/75">{copy.home.circleTag}</span>
              <h2 className="h2 mt-4 text-[38px] text-white sm:text-[54px]">
                {copy.home.circleTitle[0]} <span className="script text-gold [font-size:1.08em]">{copy.home.circleTitle[1]}</span>
              </h2>
              <p className="mt-4 max-w-[42ch] text-[17px] text-white/85">{copy.home.circleLede}</p>
              <ul className="mt-6 flex flex-col gap-2 text-[15px] text-white/90">
                {copy.home.circlePoints.map((p) => (
                  <li key={p} className="flex gap-2.5">
                    <Check className="mt-0.5 size-4 shrink-0 text-gold" />
                    {p}
                  </li>
                ))}
              </ul>
              <Button variant="snow" size="lg" className="mt-8" onClick={() => navigate('/circle')}>
                {copy.home.circleCta}
                <ArrowRight />
              </Button>
            </div>
            <div className="relative mx-auto w-full max-w-[380px]" aria-hidden="true">
              <div className="card rotate-[-2deg] rounded-[26px] p-6 shadow-[0_30px_80px_-30px_rgb(0_0_0/0.8)]">
                <p className="text-[14px] text-ink-2">{copy.circle.gotTitle}</p>
                <div className="mt-2 flex items-center gap-3">
                  <div className="grid size-14 place-items-center rounded-[16px] bg-bg-2">
                    <AvatarArt avatar="owl" size={38} />
                  </div>
                  <span className="script text-[44px] leading-none text-gold">Maya</span>
                </div>
                <div className="mt-5 flex flex-col gap-2">
                  {copy.home.circleDemo.map((d, i) => (
                    <div key={d} className={cn('rounded-[16px] px-4 py-2.5 text-[14px]', i % 2 ? 'self-start bg-bg-2 ring-1 ring-inset ring-line' : 'self-end bg-holly text-white')}>
                      {d}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </section>

        {/* Neighborhoods */}
        <section className="border-t border-line">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 lg:grid-cols-[1fr_1.05fr] lg:py-28">
            <motion.div {...reveal}>
              <FestiveHeading parts={f.hoodTitle} className="text-[40px] sm:text-[56px]" />
              <p className="mt-4 max-w-[40ch] text-[17px] text-ink-2">{f.hoodLede}</p>
              <Button variant="primary" size="lg" className="mt-8" onClick={() => navigate('/make')}>
                {copy.nav.make}
                <ArrowRight />
              </Button>
            </motion.div>
            <motion.div {...reveal}>
              <StampCluster />
            </motion.div>
          </div>
          <div className="mx-auto grid max-w-6xl grid-cols-1 gap-3 px-5 pb-20 sm:grid-cols-2 lg:grid-cols-3 lg:pb-28">
            {HOODS.map((h, i) => {
              const m = HOOD_META[h];
              return (
                <motion.button
                  key={h}
                  {...reveal}
                  transition={{ ...reveal.transition, delay: (i % 3) * 0.06 }}
                  type="button"
                  onClick={() => navigate(`/make?hood=${h}`)}
                  className="group card flex items-stretch gap-4 overflow-hidden rounded-[26px] p-2 text-left transition-colors hover:border-line-2"
                >
                  <div className={`y2k hood-${h} flex w-24 shrink-0 items-center justify-center rounded-[18px]`} style={{ ...paletteStyle(m.palettes[0], h), minHeight: 96 }}>
                    <StampArt stamp={m.stamps[0]} size={44} className="transition-transform duration-300 ease-[var(--ease-out)] group-hover:scale-110" />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col justify-center py-2 pr-3">
                    <span className="font-display text-[19px] font-semibold tracking-[-0.02em]">{m.name}</span>
                    <span className="mt-1 text-[14px] leading-snug text-ink-2">{m.blurb}</span>
                  </div>
                  <ArrowRight className="mr-3 size-4 self-center text-ink-3 transition-transform group-hover:translate-x-0.5 group-hover:text-ink" />
                </motion.button>
              );
            })}
          </div>
        </section>

        {/* The ring map */}
        <section className="border-t border-line">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 lg:grid-cols-[1fr_1.1fr] lg:items-center lg:py-28">
            <motion.div {...reveal}>
              <span className="tag tag-live">{copy.home.mapTag}</span>
              <h2 className="h2 mt-4 text-[40px] sm:text-[56px]">{copy.home.mapTitle}</h2>
              <p className="mt-4 max-w-[36ch] text-[17px] text-ink-2">{copy.home.mapLede}</p>
              <ul className="mt-8 hidden flex-col divide-y divide-line border-y border-line lg:flex">
                {featured.slice(0, 5).map((r) => (
                  <li key={r.slug}>
                    <button type="button" onClick={() => navigate(pageUrl(r.slug))} className="group flex w-full items-center justify-between gap-4 py-3 text-left">
                      <span className="min-w-0">
                        <span className="block truncate text-[15px] text-ink">{r.title}</span>
                        <span className="font-mono text-[12px] text-ink-3">/~{r.slug}</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-2 font-mono text-[12px] text-ink-3">
                        {live[r.slug] ? <span className="tag tag-live text-ink-2">{live[r.slug]} here</span> : `${r.hits.toLocaleString('en-US')} hits`}
                        <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </motion.div>
            {ring ? <RingMap ring={ring} live={live} surfers={surfers} /> : <div className="mx-auto aspect-square w-full max-w-[460px] animate-pulse rounded-full bg-bg-2" />}
          </div>
        </section>

        {/* How it works */}
        <section className="border-t border-line">
          <div className="mx-auto max-w-6xl px-5 py-20 lg:py-28">
            <motion.div {...reveal}>
              <span className="tag">{copy.home.howTag}</span>
            </motion.div>
            <ol className="mt-8 grid gap-4 sm:grid-cols-3">
              {copy.home.steps.map((s, i) => (
                <motion.li key={s.t} {...reveal} transition={{ ...reveal.transition, delay: i * 0.08 }} className="card relative overflow-hidden rounded-[26px] p-7">
                  <span className="script text-[44px] leading-none text-holly-3">{i + 1}</span>
                  <h3 className="h2 mt-5 text-[26px]">{s.t}</h3>
                  <p className="mt-2 text-[15px] text-ink-2">{s.d}</p>
                  <Swirl className="absolute -right-3 -top-3 size-20 text-line/60" />
                </motion.li>
              ))}
            </ol>
          </div>
        </section>

        {/* Tour promo */}
        <section className="border-t border-line">
          <div className="mx-auto max-w-6xl px-5 py-20 lg:py-28">
            <motion.div {...reveal} className="grid items-center gap-10 lg:grid-cols-[1.1fr_1fr]">
              <TourPeek pages={featured} />
              <div>
                <FestiveHeading parts={f.tourTitle} className="text-[40px] sm:text-[56px]" />
                <p className="mt-4 max-w-[38ch] text-[17px] text-ink-2">{f.tourLede}</p>
                <Button size="lg" className="mt-8" onClick={() => navigate('/tour')}>
                  <Play />
                  {f.tourCta}
                </Button>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Join band */}
        <section className="px-3 pb-16 sm:px-5">
          <motion.div {...reveal} className="holly-band relative mx-auto max-w-6xl overflow-hidden rounded-[36px] px-6 py-14 text-center sm:px-12 sm:py-20">
            <Snowfall density={0.00008} />
            <Pines />
            <div className="relative">
              <h2 className="h2 mx-auto max-w-[18ch] text-[36px] text-white sm:text-[56px]">
                {f.joinTitle[0]} <span className="script text-gold [font-size:1.08em]">{f.joinTitle[1]}</span>
              </h2>
              <p className="mx-auto mt-4 max-w-[40ch] text-[17px] text-white/80">{f.joinLede}</p>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <Button variant="snow" size="lg" onClick={() => navigate('/make')}>
                  {copy.nav.make}
                  <ArrowRight />
                </Button>
                <Button variant="frost" size="lg" onClick={surfRandom} disabled={!open.length}>
                  <Shuffle />
                  {copy.home.surf}
                </Button>
              </div>
            </div>
          </motion.div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

// ---------------------------------------------------------------------------

function Hero({ featured, surfers, pages, onSurf }: { featured: RingEntry[]; surfers: number; pages: number; onSurf: () => void }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduced = useReducedMotion();
  const n = featured.length;
  const cur = n ? featured[i % n] : null;
  useEffect(() => {
    if (!n || paused || reduced) return;
    const id = setInterval(() => setI((x) => (x + 1) % n), 5000);
    return () => clearInterval(id);
  }, [n, paused, reduced]);
  const step = (d: number) => n && setI((x) => (x + d + n) % n);

  return (
    <section className="px-3 pt-3 sm:px-5 sm:pt-5">
      <div className="holly-band relative mx-auto max-w-6xl overflow-hidden rounded-[36px]" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
        <Pines className="h-40 sm:h-56" />
        <Snowfall />
        <Swirl className="absolute left-[46%] top-8 hidden size-14 text-white/10 lg:block" />

        <div className="relative grid items-center gap-2 px-6 pb-8 pt-10 sm:px-12 sm:pt-14 lg:min-h-[640px] xl:px-24 lg:grid-cols-[1.1fr_1fr] lg:pb-14">
          <div className="relative z-10">
            <motion.span {...rise()} className="tag text-white/75">
              {f.season}
            </motion.span>
            <motion.h1 {...rise(0.05)} className="mt-5">
              <span className="h2 block text-[34px] text-white sm:text-[48px]">{f.heroTop}</span>
              <span className="script -mt-1 block -rotate-3 pb-3 text-[76px] leading-[1.15] sm:pb-6 text-white drop-shadow-[0_6px_0_rgb(0_0_0/0.18)] sm:text-[124px] lg:text-[136px]">{f.heroScript}</span>
            </motion.h1>
            <motion.p {...rise(0.12)} className="mt-4 max-w-[36ch] text-[17px] leading-relaxed text-white/85 sm:text-[18px]">
              {f.heroLede}
            </motion.p>
            <motion.div {...rise(0.18)} className="mt-8 flex flex-wrap items-center gap-3">
              <Button variant="snow" size="lg" onClick={() => navigate('/make')}>
                {copy.nav.make}
                <ArrowRight />
              </Button>
              <Button variant="frost" size="lg" onClick={onSurf} disabled={!pages}>
                <Shuffle />
                {copy.home.surf}
              </Button>
            </motion.div>
            <motion.div {...rise(0.24)} className="mt-6 flex flex-wrap items-center gap-2 font-mono text-[12px] uppercase tracking-[0.06em] text-white/75">
              <span className="tag tag-live rounded-full bg-black/20 px-3 py-1.5 text-white/85">{surfers} surfing now</span>
              <span className="rounded-full bg-black/20 px-3 py-1.5">{pages} pages on the ring</span>
            </motion.div>
          </div>

          <motion.div {...rise(0.1)} className="relative mx-auto -mb-2 w-full max-w-[420px] lg:max-w-[480px]">
            <ChristmasTree className="relative w-full" />
            {/* Featured page chip, like a gift tag hanging off the tree */}
            <div className="absolute bottom-[18%] left-0 right-0 flex justify-center lg:-left-16 lg:right-auto lg:bottom-[30%]">
              <AnimatePresence mode="wait">
                {cur ? (
                  <motion.a
                    key={cur.slug}
                    href={pageUrl(cur.slug)}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(pageUrl(cur.slug));
                    }}
                    initial={{ opacity: 0, y: 10, rotate: -2 }}
                    animate={{ opacity: 1, y: 0, rotate: -2 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.35, ease }}
                    className="group flex max-w-[300px] items-center gap-3 rounded-full bg-white py-1.5 pl-1.5 pr-4 text-[#1a0d0d] shadow-[0_18px_40px_-14px_rgb(0_0_0/0.55)]"
                  >
                    <span className={`y2k hood-${cur.neighborhood} grid size-11 shrink-0 place-items-center rounded-full`} style={{ ...paletteStyle(cur.palette, cur.neighborhood), minHeight: 0 }}>
                      <StampArt stamp={HOOD_META[cur.neighborhood].stamps[0]} size={24} />
                    </span>
                    <span className="min-w-0 leading-tight">
                      <span className="block font-mono text-[10px] uppercase tracking-[0.08em] text-holly">{f.nowShowing}</span>
                      <span className="block truncate text-[14px] font-semibold">{cur.title}</span>
                    </span>
                    <ArrowRight className="size-4 shrink-0 text-holly transition-transform group-hover:translate-x-0.5" />
                  </motion.a>
                ) : null}
              </AnimatePresence>
            </div>
          </motion.div>
        </div>

        {/* Prev and next, like flipping through gifts under the tree */}
        {n > 1 ? (
          <>
            <button type="button" onClick={() => step(-1)} className="group absolute left-4 top-1/2 z-20 hidden -translate-y-1/2 items-center gap-2 text-[14px] text-white/80 hover:text-white xl:flex" aria-label="Previous page">
              <span className="grid size-11 place-items-center rounded-full ring-1 ring-white/50 transition-colors group-hover:bg-white/10">
                <ArrowLeft className="size-4" />
              </span>
            </button>
            <button type="button" onClick={() => step(1)} className="group absolute right-4 top-1/2 z-20 hidden -translate-y-1/2 items-center gap-2 text-[14px] text-white/80 hover:text-white xl:flex" aria-label="Next page">
              <span className="grid size-11 place-items-center rounded-full ring-1 ring-white/50 transition-colors group-hover:bg-white/10">
                <ArrowRight className="size-4" />
              </span>
            </button>
            <div className="absolute bottom-5 left-1/2 z-20 flex -translate-x-1/2 gap-1.5">
              {featured.map((p, k) => (
                <button key={p.slug} type="button" onClick={() => setI(k)} aria-label={`Show ${p.title}`} className={`h-1.5 rounded-full transition-all duration-300 ${k === i % n ? 'w-6 bg-white' : 'w-1.5 bg-white/45 hover:bg-white/70'}`} />
              ))}
            </div>
          </>
        ) : null}
      </div>
    </section>
  );
}

/** A big red gift card piled with pixel stamps that bob gently. */
function StampCluster() {
  const reduced = useReducedMotion();
  const spots = [
    { s: STAMPS[5], x: 50, y: 52, z: 120 },
    { s: STAMPS[4], x: 22, y: 34, z: 76 },
    { s: STAMPS[3], x: 78, y: 30, z: 80 },
    { s: STAMPS[6], x: 50, y: 16, z: 56 },
    { s: STAMPS[7], x: 20, y: 74, z: 64 },
    { s: STAMPS[0], x: 80, y: 74, z: 66 },
    { s: STAMPS[1], x: 36, y: 88, z: 46 },
    { s: STAMPS[2], x: 66, y: 90, z: 46 },
  ];
  return (
    <div className="holly-band relative mx-auto aspect-[1.05] w-full max-w-[520px] overflow-hidden rounded-[36px]">
      <Pines className="h-32" />
      <Snowfall density={0.00006} />
      {spots.map((p, i) => (
        <motion.div
          key={p.s}
          className="absolute -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${p.x}%`, top: `${p.y}%` }}
          animate={reduced ? undefined : { y: [0, -8, 0] }}
          transition={{ duration: 3 + (i % 3), repeat: Infinity, ease: 'easeInOut', delay: i * 0.3 }}
        >
          <StampArt stamp={p.s} size={p.z} className="drop-shadow-[0_10px_14px_rgb(0_0_0/0.35)]" />
        </motion.div>
      ))}
    </div>
  );
}

/** A peek at the tour: the top page in a browser window. */
function TourPeek({ pages }: { pages: RingEntry[] }) {
  const [page, setPage] = useState<OpenView | null>(null);
  const slug = pages[0]?.slug;
  useEffect(() => {
    if (!slug) return;
    let stop = false;
    api
      .page(slug)
      .then((r) => !stop && !r.page.wrapped && setPage(r.page))
      .catch(() => {});
    return () => {
      stop = true;
    };
  }, [slug]);
  return (
    <div
      role="link"
      tabIndex={0}
      onClick={() => navigate('/tour')}
      onKeyDown={(e) => e.key === 'Enter' && navigate('/tour')}
      className="group block w-full cursor-pointer text-left"
      aria-label={copy.festive.tourCta}
    >
      <BrowserFrame address={page ? `yulecities / ~${page.slug}` : 'yulecities / tour'} className="transition-transform duration-500 ease-[var(--ease-out)] group-hover:-rotate-[0.6deg]">
        {page ? (
          <Scaled height={340}>
            <RetroPage name={page.name} from={page.from} hood={page.neighborhood} palette={page.palette} design={page.design} stamps={page.stamps} tune={page.tune} blocks={page.blocks} hits={page.hits} mode="live" />
          </Scaled>
        ) : (
          <div className="h-[340px] animate-pulse bg-bg-2" />
        )}
        <div className="h-1 bg-bg-2">
          <div className="h-full w-1/3 bg-holly transition-all duration-700 group-hover:w-2/3" />
        </div>
      </BrowserFrame>
    </div>
  );
}
