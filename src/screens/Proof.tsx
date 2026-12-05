// Live proof: what the Netlify Server instance behind YuleCities is doing
// right now. Every number comes from GET /api/proof, polled every 2 seconds.
import { ArrowRight, ArrowUpRight, Globe2, Radio } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import type { ProofEvent, ProofView } from '../../shared/types.ts';
import { Num } from '../components/Num.tsx';
import { Snowfall } from '../components/festive/Snowfall.tsx';
import { FestiveHeading, Footer, TopBar } from '../components/Shell.tsx';
import { Button } from '../components/ui/button.tsx';
import { copy } from '../lib/copy.ts';
import { useNow } from '../lib/hooks.ts';
import { room } from '../lib/net.ts';
import { navigate, pageUrl } from '../lib/router.ts';
import { cn } from '../lib/utils.ts';

const k = copy.proof;
const POLL_MS = 2_000;

function useProof(): { data: ProofView | null; error: boolean } {
  const [data, setData] = useState<ProofView | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let alive = true;
    const tick = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const res = await fetch('/api/proof', { cache: 'no-store' });
        if (!res.ok) throw new Error(String(res.status));
        const v = (await res.json()) as ProofView;
        if (alive) {
          setData(v);
          setError(false);
        }
      } catch {
        if (alive) setError(true);
      }
    };
    void tick();
    const t = setInterval(() => void tick(), POLL_MS);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);
  return { data, error };
}

function uptime(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m ${String(sec).padStart(2, '0')}s`;
}

function eventText(e: ProofEvent): string {
  const s = e.slug ?? '';
  switch (e.type) {
    case 'join':
      return k.events.join(s, e.n, e.city);
    case 'unwrap':
      return k.events.unwrap(s, e.n);
    case 'build':
      return k.events.build();
    case 'delete':
      return k.events.delete();
    case 'circle':
    case 'question':
    case 'push':
      return k.events[e.type]();
    case 'draw':
    case 'circle-reveal':
      return k.events[e.type](s, e.n);
    default:
      return k.events[e.type](s);
  }
}

export function Proof() {
  const { data, error } = useProof();
  const now = useNow(1000);
  useEffect(() => {
    // Join as a surfer, so this tab counts in the live socket total.
    room.enter(null);
    document.title = `${k.tag} · ${copy.brand}`;
    return () => {
      document.title = `${copy.brand} · Gift someone a homepage`;
    };
  }, []);

  // Uptime ticks between polls, from the server's own clock offset.
  const skew = data ? Date.parse(data.now) - now : 0;
  const up = data ? now + skew - Date.parse(data.startedAt ?? data.bootedAt) : 0;
  const req = data?.request ?? {};
  const local = !req.deployId;

  return (
    <div className="relative min-h-dvh overflow-hidden">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[460px]" aria-hidden="true">
        <Snowfall density={0.00004} className="opacity-50" />
      </div>
      <TopBar />
      <main className="relative mx-auto max-w-6xl px-5 pb-24 pt-10 sm:pt-14">
        <span className={cn('tag', data && !error && 'tag-live')}>{k.tag}</span>
        <FestiveHeading as="h1" parts={k.title} className="mt-4 text-[44px] sm:text-[64px]" />
        <p className="mt-3 max-w-[60ch] text-[17px] text-ink-2">{k.lede}</p>

        {error && !data ? <p className="mt-6 text-[15px] text-[#ff8a8f]">{copy.errors.network}</p> : null}

        {/* This request */}
        <section className="card mt-8 overflow-hidden rounded-[26px]">
          <div className="flex flex-col gap-1 border-b border-line px-5 py-4 sm:flex-row sm:items-baseline sm:justify-between">
            <h2 className="text-[17px] font-semibold">{k.requestTitle}</h2>
            <span className="font-mono text-[12px] text-ink-3">{k.requestLede}</span>
          </div>
          <dl className="grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
            <Fact label={k.region} value={local ? k.local : req.region ? `${req.region}${k.regions[req.region] ? ` · ${k.regions[req.region]}` : ''}` : '...'} />
            <Fact label={k.deploy} value={local ? k.local : `${req.deployContext ?? ''} · ${req.deployId?.slice(0, 7) ?? ''}`} />
            <Fact label={k.requestId} value={local ? k.local : (req.requestId?.slice(0, 12) ?? '...')} />
            <Fact
              label={k.you}
              value={req.city ? `${req.city}${req.country ? `, ${req.country}` : ''}` : local ? k.local : k.unknownPlace}
              icon={<Globe2 className="size-4 text-gold" aria-hidden="true" />}
            />
          </dl>
        </section>

        {/* Live numbers */}
        <section className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-3">
          <Stat label={k.stats.sockets} value={data?.sockets} live />
          <Stat label={k.stats.rooms} value={data?.rooms} live />
          <Stat label={k.stats.pages} value={data?.pages} />
          <Stat label={k.stats.uptime} text={data ? uptime(up) : undefined} />
          <Stat label={k.stats.blobs} value={data ? data.counters.blobReads + data.counters.blobWrites : undefined} sub={k.sinceBoot} />
          <Stat label={k.stats.health} value={data?.counters.healthChecks} sub={data?.lastHealthAt ? k.ago(Math.round((now + skew - Date.parse(data.lastHealthAt)) / 1000)) : k.sinceBoot} />
        </section>

        <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          {/* Primitives */}
          <section className="min-w-0">
            <h2 className="h2 text-[28px] sm:text-[34px]">{k.primitivesTitle}</h2>
            <ul className="mt-5 flex flex-col gap-2">
              {k.primitives.map((p) => (
                <li key={p.name} className="card flex flex-col gap-3 rounded-[22px] p-4 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <h3 className="text-[16px] font-semibold">{p.name}</h3>
                    <p className="mt-1 text-[14px] leading-snug text-ink-2">{p.what}</p>
                  </div>
                  <div className="flex shrink-0 items-center justify-between gap-4 sm:flex-col sm:items-end sm:gap-1.5">
                    <span className="text-right">
                      <span className="block text-[22px] font-semibold leading-none tabular-nums">{data ? <Num value={data.counters[p.stat]} /> : '...'}</span>
                      <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-ink-3">{p.unit}</span>
                    </span>
                    <a href={`${k.repo}/blob/main/${p.file}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-full bg-bg-2 px-2.5 py-1 font-mono text-[11px] text-ink-2 ring-1 ring-inset ring-line hover:text-ink">
                      {p.file}
                      <ArrowUpRight className="size-3" aria-hidden="true" />
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {/* Live feed */}
          <section className="order-first min-w-0 lg:order-none lg:sticky lg:top-24 lg:self-start">
            <div className="flex items-center gap-2">
              <Radio className="size-5 text-holly-3" aria-hidden="true" />
              <h2 className="h2 text-[28px] sm:text-[34px]">{k.feedTitle}</h2>
            </div>
            <p className="mt-2 text-[14px] text-ink-3">{k.feedLede}</p>
            <div className="card mt-4 rounded-[24px] p-2">
              {data && data.events.length === 0 ? <p className="p-4 text-[15px] text-ink-2">{k.feedEmpty}</p> : null}
              <ul className="flex flex-col" aria-live="polite">
                <AnimatePresence initial={false}>
                  {(data?.events ?? []).slice(0, 14).map((e) => (
                    <motion.li
                      key={e.id}
                      layout
                      initial={{ opacity: 0, y: -8, backgroundColor: 'rgba(196,22,28,0.18)' }}
                      animate={{ opacity: 1, y: 0, backgroundColor: 'rgba(196,22,28,0)' }}
                      transition={{ duration: 0.5 }}
                      className="flex items-start gap-3 rounded-[16px] px-3 py-2.5"
                    >
                      <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', e.type === 'claim' || e.type === 'reveal' ? 'bg-gold' : e.type === 'unwrap' || e.type === 'wrap' ? 'bg-holly-3' : 'bg-ink-3')} aria-hidden="true" />
                      <span className="min-w-0 flex-1 text-[14px] leading-snug">
                        {e.slug ? (
                          <a
                            href={pageUrl(e.slug)}
                            onClick={(ev) => {
                              ev.preventDefault();
                              navigate(pageUrl(e.slug!));
                            }}
                            className="hover:underline"
                          >
                            {eventText(e)}
                          </a>
                        ) : (
                          eventText(e)
                        )}
                        <span className="text-ink-3">{k.times(e.count)}</span>
                      </span>
                      <span className="shrink-0 font-mono text-[11px] text-ink-3">{k.ago(Math.max(0, Math.round((now + skew - Date.parse(e.at)) / 1000)))}</span>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            </div>
          </section>
        </div>

        {/* Flow */}
        <section className="mt-14">
          <h2 className="h2 text-[28px] sm:text-[34px]">{k.flowTitle}</h2>
          <ol className="mt-5 grid gap-2 sm:grid-cols-4" style={{ listStyle: 'none', paddingLeft: 0 }}>
            {k.flow.map((f, i) => (
              <li key={f.t} className={cn('card relative rounded-[22px] p-4', i === 2 && 'border-holly/60 bg-holly/10')}>
                <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-ink-3">0{i + 1}</span>
                <h3 className="mt-2 text-[16px] font-semibold">{f.t}</h3>
                <p className="mt-1 text-[13px] text-ink-2">{f.d}</p>
                {i < k.flow.length - 1 ? <ArrowRight className="absolute -right-3 top-1/2 z-10 hidden size-5 -translate-y-1/2 rounded-full bg-bg text-ink-3 sm:block" aria-hidden="true" /> : null}
              </li>
            ))}
          </ol>
        </section>

        <section className="holly-band mt-14 flex flex-col items-start gap-4 rounded-[28px] p-7 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="h2 text-[28px] text-white">{k.cta}</h2>
            <p className="mt-1 max-w-[52ch] text-[15px] text-white/85">{k.ctaLede}</p>
          </div>
          <div className="flex gap-2">
            <Button variant="snow" size="lg" onClick={() => navigate('/ring')}>
              {k.ctaRing}
            </Button>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

function Fact({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) {
  return (
    <div className="min-w-0 bg-card px-4 py-4 sm:px-5">
      <dt className="font-mono text-[11px] uppercase tracking-[0.06em] text-ink-3">{label}</dt>
      <dd className="mt-1.5 flex items-start gap-1.5 text-[15px] font-medium leading-snug sm:text-[16px]">
        {icon ? <span className="mt-[3px] shrink-0">{icon}</span> : null}
        <span className="min-w-0 break-words">{value}</span>
      </dd>
    </div>
  );
}

function Stat({ label, value, text, sub, live }: { label: string; value?: number; text?: string; sub?: string; live?: boolean }) {
  return (
    <div className="card rounded-[22px] px-4 py-4">
      <span className={cn('tag', live && (value ?? 0) > 0 && 'tag-live')}>{label}</span>
      <div className="mt-2 text-[34px] font-semibold leading-none tabular-nums">{text ?? (value === undefined ? '...' : <Num value={value} />)}</div>
      {sub ? <span className="mt-1.5 block text-[12px] text-ink-3">{sub}</span> : null}
    </div>
  );
}
