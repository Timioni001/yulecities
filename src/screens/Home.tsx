import { ArrowRight, Shuffle } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { HOOD_META, HOODS } from '../../shared/hoods.ts';
import type { OpenView, RingEntry } from '../../shared/types.ts';
import { BrowserFrame, Scaled } from '../components/BrowserFrame.tsx';
import { RingMap } from '../components/RingMap.tsx';
import { Footer, SurferPill, TopBar } from '../components/Shell.tsx';
import { Button } from '../components/ui/button.tsx';
import { api } from '../lib/api.ts';
import { copy } from '../lib/copy.ts';
import { room, useRoom } from '../lib/net.ts';
import { navigate, pageUrl } from '../lib/router.ts';
import { paletteStyle } from '../retro/palettes.ts';
import { StampArt } from '../retro/pixels.tsx';
import { RetroPage } from '../retro/RetroPage.tsx';

const ease = [0.22, 1, 0.36, 1] as const;
const rise = (d = 0) => ({ initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.6, ease, delay: d } });

export function Home() {
  const [ring, setRing] = useState<RingEntry[] | null>(null);
  const [hero, setHero] = useState<OpenView | null>(null);
  const live = useRoom((s) => s.live);
  const surfers = useRoom((s) => s.surfers);

  useEffect(() => {
    room.enter(null);
    let stop = false;
    api
      .ring()
      .then((r) => {
        if (stop) return;
        setRing(r.ring);
        useRoom.setState({ live: r.live, surfers: Math.max(r.surfers, useRoom.getState().surfers) });
      })
      .catch(() => setRing([]));
    api
      .page('netlify')
      .then((r) => !stop && !r.page.wrapped && setHero(r.page))
      .catch(() => {});
    return () => {
      stop = true;
    };
  }, []);

  const surfRandom = () => {
    const open = (ring ?? []).filter((r) => !r.wrapped);
    if (open.length) navigate(pageUrl(open[Math.floor(Math.random() * open.length)].slug));
  };

  return (
    <div className="min-h-dvh">
      <TopBar
        right={
          <>
            <SurferPill />
            <Button size="sm" variant="light" onClick={() => navigate('/make')}>
              {copy.home.cta}
            </Button>
          </>
        }
      />

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute inset-0 opacity-[0.35] [background-image:radial-gradient(var(--line)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" aria-hidden="true" />
          <div className="relative mx-auto grid max-w-6xl gap-10 px-5 pb-16 pt-10 sm:pt-16 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:gap-14 lg:pb-24">
            <div>
              <motion.span {...rise()} className="tag">
                {copy.home.tag}
              </motion.span>
              <motion.h1 {...rise(0.05)} className="mega mt-5 text-[52px] sm:text-[76px] lg:text-[88px]">
                Gift someone a <span className="text-accent">homepage.</span>
              </motion.h1>
              <motion.p {...rise(0.12)} className="mt-6 max-w-[34ch] text-[18px] leading-relaxed text-ink-2 sm:text-[19px]">
                {copy.home.lede}
              </motion.p>
              <motion.div {...rise(0.18)} className="mt-8 flex flex-wrap items-center gap-3">
                <Button variant="primary" size="lg" onClick={() => navigate('/make')}>
                  {copy.home.cta}
                  <ArrowRight />
                </Button>
                <Button size="lg" onClick={surfRandom} disabled={!ring?.length}>
                  <Shuffle />
                  {copy.home.surf}
                </Button>
              </motion.div>
            </div>

            <motion.div {...rise(0.15)}>
              <BrowserFrame address="yulecities / ~netlify" className="rotate-[0.6deg] transition-transform duration-500 ease-[var(--ease-out)] hover:rotate-0">
                <a
                  href={pageUrl('netlify')}
                  className="block w-full text-left"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(pageUrl('netlify'));
                  }}
                  aria-label="Visit the 25 Million Builders page"
                >
                  {hero ? (
                    <Scaled height={420}>
                      <RetroPage
                        name={hero.name}
                        from={hero.from}
                        hood={hero.neighborhood}
                        palette={hero.palette}
                        stamps={hero.stamps}
                        tune={hero.tune}
                        blocks={hero.blocks}
                        hits={hero.hits}
                        mode="live"
                      />
                    </Scaled>
                  ) : (
                    <div className="h-[420px] animate-pulse bg-bg-2" />
                  )}
                </a>
              </BrowserFrame>
            </motion.div>
          </div>
        </section>

        {/* The ring map */}
        <section className="border-t border-line">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 lg:grid-cols-[1fr_1.1fr] lg:items-center lg:py-24">
            <div>
              <span className="tag tag-live">{copy.home.mapTag}</span>
              <h2 className="h2 mt-4 text-[38px] sm:text-[52px]">{copy.home.mapTitle}</h2>
              <p className="mt-4 max-w-[36ch] text-[17px] text-ink-2">{copy.home.mapLede}</p>
              <ul className="mt-8 hidden flex-col divide-y divide-line border-y border-line lg:flex">
                {(ring ?? []).slice(0, 5).map((r) => (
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
            </div>
            {ring ? <RingMap ring={ring} live={live} surfers={surfers} /> : <div className="mx-auto aspect-square w-full max-w-[460px] animate-pulse rounded-full bg-bg-2" />}
          </div>
        </section>

        {/* How it works */}
        <section className="border-t border-line">
          <div className="mx-auto max-w-6xl px-5 py-16 lg:py-24">
            <span className="tag">{copy.home.howTag}</span>
            <ol className="mt-8 grid gap-4 sm:grid-cols-3">
              {copy.home.steps.map((s, i) => (
                <li key={s.t} className="card rounded-[26px] p-6">
                  <span className="font-mono text-[13px] text-accent">0{i + 1}</span>
                  <h3 className="h2 mt-6 text-[26px]">{s.t}</h3>
                  <p className="mt-2 text-[15px] text-ink-2">{s.d}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Neighborhoods */}
        <section className="border-t border-line">
          <div className="mx-auto max-w-6xl px-5 py-16 lg:py-24">
            <span className="tag">{copy.home.hoodsTag}</span>
            <h2 className="h2 mt-4 max-w-[18ch] text-[38px] sm:text-[52px]">{copy.home.hoodsTitle}</h2>
            <div className="mt-10 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {HOODS.map((h) => {
                const m = HOOD_META[h];
                return (
                  <button
                    key={h}
                    type="button"
                    onClick={() => navigate(`/make?hood=${h}`)}
                    className="group card flex items-stretch gap-4 overflow-hidden rounded-[26px] p-2 text-left transition-colors hover:border-line-2"
                  >
                    <div className={`y2k hood-${h} flex w-24 shrink-0 items-center justify-center rounded-[18px]`} style={{ ...paletteStyle(m.palettes[0], h), minHeight: 96 }}>
                      <StampArt stamp={m.stamps[0]} size={44} className="transition-transform duration-300 ease-[var(--ease-out)] group-hover:scale-110" />
                    </div>
                    <div className="flex min-w-0 flex-col justify-center py-2 pr-3">
                      <span className="font-display text-[19px] font-semibold tracking-[-0.02em]">{m.name}</span>
                      <span className="mt-1 text-[14px] leading-snug text-ink-2">{m.blurb}</span>
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="mt-12 flex flex-col items-start gap-4 rounded-[36px] border border-line bg-bg-2 p-8 sm:flex-row sm:items-center sm:justify-between sm:p-10">
              <div>
                <h3 className="h2 text-[30px] sm:text-[38px]">Someone you love deserves a homepage.</h3>
                <p className="mt-2 text-[15px] text-ink-2">{copy.home.footer}</p>
              </div>
              <Button variant="primary" size="lg" onClick={() => navigate('/make')}>
                {copy.home.cta}
                <ArrowRight />
              </Button>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
