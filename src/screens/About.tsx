import { ArrowRight, Plus, ShieldCheck } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect } from 'react';
import { Pines, Swirl } from '../components/festive/Pines.tsx';
import { Snowfall } from '../components/festive/Snowfall.tsx';
import { FestiveHeading, Footer, TopBar } from '../components/Shell.tsx';
import { Button } from '../components/ui/button.tsx';
import { copy } from '../lib/copy.ts';
import { room } from '../lib/net.ts';
import { navigate } from '../lib/router.ts';
import { AvatarArt, StampArt } from '../retro/pixels.tsx';

const a = copy.about;
const reveal = { initial: { opacity: 0, y: 20 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-60px' }, transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] as const } };
const LIVE_ART = [<StampArt key="a" stamp="star" size={34} />, <AvatarArt key="b" avatar="penguin" size={34} />, <StampArt key="c" stamp="gift" size={34} />, <StampArt key="d" stamp="snowman" size={34} />];

export function About() {
  useEffect(() => room.enter(null), []);
  return (
    <div className="min-h-dvh">
      <TopBar />
      <main>
        <section className="px-3 pt-3 sm:px-5 sm:pt-5">
          <div className="holly-band relative mx-auto max-w-6xl overflow-hidden rounded-[36px] px-6 pb-24 pt-14 sm:px-12 sm:pb-32 sm:pt-20">
            <Snowfall />
            <Pines className="h-32 sm:h-44" />
            <div className="relative max-w-2xl">
              <span className="tag text-white/75">{a.tag}</span>
              <h1 className="h2 mt-4 text-[44px] text-white sm:text-[68px]">
                {a.title[0]} <span className="script text-gold [font-size:1.08em]">{a.title[1]}</span>
              </h1>
              <p className="mt-5 max-w-[44ch] text-[18px] text-white/85">{a.lede}</p>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-20">
          <motion.h2 {...reveal} className="h2 text-[36px] sm:text-[48px]">
            {a.stepsTitle}
          </motion.h2>
          <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {a.steps.map((s, i) => (
              <motion.li key={s.t} {...reveal} transition={{ ...reveal.transition, delay: (i % 3) * 0.07 }} className="card relative overflow-hidden rounded-[26px] p-7">
                <span className="script text-[40px] leading-none text-holly-3">{i + 1}</span>
                <h3 className="h2 mt-4 text-[24px]">{s.t}</h3>
                <p className="mt-2 text-[15px] text-ink-2">{s.d}</p>
                <Swirl className="absolute -right-4 -top-4 size-20 text-line/60" />
              </motion.li>
            ))}
          </ol>
        </section>

        <section className="border-t border-line">
          <div className="mx-auto max-w-6xl px-5 py-20">
            <span className="tag tag-live">Live</span>
            <motion.h2 {...reveal} className="h2 mt-4 text-[36px] sm:text-[48px]">
              {a.liveTitle}
            </motion.h2>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {a.live.map((l, i) => (
                <motion.div key={l.t} {...reveal} transition={{ ...reveal.transition, delay: i * 0.06 }} className="card rounded-[26px] p-6">
                  <div className="grid size-14 place-items-center rounded-[16px] bg-bg-2">{LIVE_ART[i]}</div>
                  <h3 className="mt-5 text-[18px] font-semibold">{l.t}</h3>
                  <p className="mt-1.5 text-[15px] text-ink-2">{l.d}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        <section className="border-t border-line">
          <div className="mx-auto grid max-w-6xl gap-12 px-5 py-20 lg:grid-cols-2">
            <motion.div {...reveal}>
              <FestiveHeading parts={['Safe by', 'design']} className="text-[36px] sm:text-[48px]" />
              <ul className="mt-8 flex flex-col gap-4">
                {a.safe.map((s) => (
                  <li key={s} className="flex gap-3 text-[16px] text-ink-2">
                    <ShieldCheck className="mt-0.5 size-5 shrink-0 text-gold" />
                    {s}
                  </li>
                ))}
              </ul>
            </motion.div>
            <motion.div {...reveal}>
              <h2 className="h2 text-[36px] sm:text-[48px]">{a.faqTitle}</h2>
              <div className="mt-8 divide-y divide-line border-y border-line">
                {a.faq.map((f) => (
                  <details key={f.q} className="group py-4 [&_summary::-webkit-details-marker]:hidden">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[17px] font-medium">
                      {f.q}
                      <Plus className="size-5 shrink-0 text-ink-3 transition-transform duration-200 group-open:rotate-45" />
                    </summary>
                    <p className="mt-3 text-[15px] text-ink-2">{f.a}</p>
                  </details>
                ))}
              </div>
            </motion.div>
          </div>
        </section>

        <section className="px-3 pb-16 sm:px-5">
          <div className="holly-band relative mx-auto max-w-6xl overflow-hidden rounded-[36px] px-6 py-14 text-center sm:py-16">
            <Snowfall density={0.00008} />
            <Pines />
            <div className="relative">
              <h2 className="h2 text-[34px] text-white sm:text-[48px]">
                Ready to wrap a <span className="script text-gold">homepage</span>?
              </h2>
              <Button variant="snow" size="lg" className="mt-8" onClick={() => navigate('/make')}>
                {a.cta}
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
