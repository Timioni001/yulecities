import { Eye, Gift, UserPlus } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { Tune } from '../../shared/hoods.ts';
import type { OpenView, WrappedView } from '../../shared/types.ts';
import { GiftBox } from '../components/GiftBox.tsx';
import { Snowballs, Sparkles } from '../components/live/Effects.tsx';
import { Guestbook } from '../components/live/Guestbook.tsx';
import { WebringBar, type RingInfo } from '../components/live/WebringBar.tsx';
import { WhosHere } from '../components/live/WhosHere.tsx';
import { Logo } from '../components/Shell.tsx';
import { NotifyButton } from '../components/NotifyButton.tsx';
import { Button } from '../components/ui/button.tsx';
import { api, ApiError, type PageResponse } from '../lib/api.ts';
import { celebrate } from '../lib/confetti.ts';
import { copy } from '../lib/copy.ts';
import { countdown, useNow, useReducedMotion } from '../lib/hooks.ts';
import { ownerToken, saveOwnerToken } from '../lib/identity.ts';
import { onRoomEvent, room, useRoom } from '../lib/net.ts';
import { absolute, navigate, pageUrl } from '../lib/router.ts';
import { paletteStyle } from '../retro/palettes.ts';
import { StampArt } from '../retro/pixels.tsx';
import { OccasionBanner, RetroPage } from '../retro/RetroPage.tsx';
import { Wishlist } from '../components/live/Wishlist.tsx';
import { playDialUp } from '../retro/sound.ts';
import { HitCounter, UnderConstruction } from '../retro/widgets.tsx';

const g = copy.gift;
type Phase = 'idle' | 'shaking' | 'note' | 'reveal';

/** The slim app bar above every gift page, so it still feels like one app. */
function AppStrip() {
  return (
    <div className="flex h-12 items-center justify-between border-b border-line bg-bg px-4">
      <Logo className="scale-90 origin-left" />
      <Button size="sm" variant="secondary" className="h-8 px-3 text-[13px]" onClick={() => navigate('/make')}>
        {copy.home.cta}
      </Button>
    </div>
  );
}

export function GiftPage({ slug, gift }: { slug: string; gift: string | null }) {
  const [data, setData] = useState<PageResponse | null>(null);
  const [missing, setMissing] = useState(false);
  const [phase, setPhase] = useState<Phase>('idle');
  const [note, setNote] = useState<string>('');
  const hits = useRoom((s) => s.hits);
  const roomSlug = useRoom((s) => s.slug);

  const load = useCallback(async () => {
    try {
      const r = await api.page(slug, ownerToken(slug));
      setData(r);
      setMissing(false);
      return r;
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) setMissing(true);
      else toast.error(err instanceof ApiError ? err.message : copy.errors.network);
      return null;
    }
  }, [slug]);

  useEffect(() => {
    setData(null);
    setMissing(false);
    setPhase('idle');
    room.enter(slug);
    void load().then(async (r) => {
      // The gift link on a page that is already open: quietly claim it.
      if (r && !r.page.wrapped && gift && !r.owner) {
        try {
          const o = await api.open(slug, gift);
          saveOwnerToken(slug, o.ownerToken);
          room.refresh();
          await load();
        } catch {
          // not the right key: carry on as a visitor
        }
      }
    });
  }, [slug, gift, load]);

  useEffect(
    () =>
      onRoomEvent((m) => {
        if (m.t === 'deleted') {
          setMissing(true);
          return;
        }
        if (m.t !== 'unwrapped' || phase !== 'idle') return;
        // Watch party: everyone on the box sees it shake, then open together.
        if (data?.page.wrapped) {
          toast(g.openingNow(data.page.name), { icon: '🎁' });
          setPhase('shaking');
          setTimeout(() => {
            void load().then(() => {
              setPhase('reveal');
              celebrate();
            });
          }, 2200);
          return;
        }
        toast(g.unwrappedNow, { icon: '✨' });
        void load();
      }),
    [load, phase, data],
  );

  useEffect(() => {
    if (data) document.title = data.page.wrapped ? `Under construction · ${copy.brand}` : `${data.page.blocks.title} · ${copy.brand}`;
    return () => {
      document.title = `${copy.brand} · Gift someone a homepage`;
    };
  }, [data]);

  const unwrap = async () => {
    if (!gift || phase !== 'idle') return;
    setPhase('shaking');
    playDialUp();
    const started = Date.now();
    try {
      const o = await api.open(slug, gift);
      saveOwnerToken(slug, o.ownerToken);
      await new Promise((r) => setTimeout(r, Math.max(0, 2200 - (Date.now() - started))));
      setNote(o.hiddenNote);
      await load();
      room.refresh();
      setPhase(o.hiddenNote ? 'note' : 'reveal');
      if (!o.hiddenNote) celebrate();
      // Drop the key from the address bar now that it is opened.
      history.replaceState(null, '', pageUrl(slug));
    } catch (err) {
      setPhase('idle');
      toast.error(err instanceof ApiError ? (err.status === 423 ? g.notYet : err.message) : copy.errors.network);
    }
  };

  if (missing) return <Missing slug={slug} />;
  if (!data) return <Loading />;

  const { page } = data;
  const liveHits = roomSlug === slug && hits ? hits : page.hits;

  if (page.wrapped || phase === 'shaking') {
    const wv = page as WrappedView;
    return <Wrapped page={wv} ring={data.ring} hits={liveHits} canOpen={!!gift} shaking={phase === 'shaking'} onOpen={unwrap} />;
  }

  return (
    <>
      <OpenPage page={page} ring={data.ring} owner={data.owner} hits={liveHits} reveal={phase === 'reveal'} onTune={(t) => setData({ ...data, page: { ...page, tune: t } })} />
      <AnimatePresence>{phase === 'note' ? <NoteDialog from={page.from} note={note} palette={page.palette} onClose={() => {
              setPhase('reveal');
              celebrate();
            }} /> : null}</AnimatePresence>
    </>
  );
}

// ---------------------------------------------------------------------------

function Loading() {
  return (
    <div className="grid min-h-dvh place-items-center bg-bg">
      <div className="flex flex-col items-center gap-3">
        <span className="tag tag-live">{g.loading}</span>
        <div className="h-1 w-40 overflow-hidden rounded-full bg-bg-2">
          <motion.div className="h-full w-1/3 rounded-full bg-ink-2" animate={{ x: ['-100%', '300%'] }} transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }} />
        </div>
      </div>
    </div>
  );
}

function Missing({ slug }: { slug: string }) {
  return (
    <div className="min-h-dvh bg-bg">
      <AppStrip />
      <div className="mx-auto flex max-w-xl flex-col items-start px-5 py-20">
        <span className="tag">404 · /~{slug}</span>
        <h1 className="h2 mt-4 text-[40px] sm:text-[52px]">{g.missingTitle}</h1>
        <p className="mt-3 text-[17px] text-ink-2">{g.missingLede}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button variant="primary" size="lg" onClick={() => navigate('/make')}>
            {copy.home.cta}
          </Button>
          <Button size="lg" onClick={() => navigate('/')}>
            {copy.home.surf}
          </Button>
        </div>
      </div>
    </div>
  );
}

function Wrapped({ page, ring, hits, canOpen, shaking, onOpen }: { page: WrappedView; ring: RingInfo; hits: number; canOpen: boolean; shaking: boolean; onOpen: () => void }) {
  const now = useNow(1000);
  const lockedFor = page.opensAt ? Date.parse(page.opensAt) - now : 0;
  const locked = lockedFor > 0;
  return (
    <div className="min-h-dvh bg-bg">
      <AppStrip />
      <div className={`y2k hood-${page.neighborhood}`} style={{ ...paletteStyle(page.palette, page.neighborhood), minHeight: 'calc(100dvh - 48px)' }}>
        <WebringBar slug={page.slug} ring={ring} />
        <div className="y-wrap text-center">
          <OccasionBanner occasion={page.occasion} name={page.name} />
          <UnderConstruction />
          <p className="y-small m-0 mt-2" style={{ color: 'var(--y-head)' }}>
            {g.wrappedFrom(page.from)}
          </p>
          <h1 className="y-title">{g.wrappedFor(page.name)}</h1>
          <WatchParty name={page.name} canOpen={canOpen} slug={page.slug} />
          <div className="my-6">
            <GiftBox palette={page.palette} shaking={shaking} />
          </div>
          {locked ? (
            <div className="y-panel mx-auto inline-block">
              <span className="y-small">{g.opensIn}</span>
              <div className="num" style={{ fontFamily: 'VT323, monospace', fontSize: 40, lineHeight: 1 }}>
                {countdown(lockedFor)}
              </div>
            </div>
          ) : null}
          {canOpen ? (
            <div className="mt-6 flex justify-center">
              <Button variant="primary" size="lg" onClick={onOpen} disabled={shaking || locked} className="min-w-[220px] font-sans">
                <Gift />
                {shaking ? `${g.opening}...` : g.openNow}
              </Button>
            </div>
          ) : (
            <p className="mx-auto mt-2 max-w-md">{g.wrappedLede}</p>
          )}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <span className="y-small">{copy.room.counter}</span>
            <HitCounter hits={hits} />
          </div>
          <div className="mx-auto mt-6 max-w-xl text-left">
            <WhosHere />
          </div>
        </div>
      </div>
      <Snowballs />
    </div>
  );
}

/** The watch party line over the box: how many friends are waiting, and a way to invite more. */
function WatchParty({ name, canOpen, slug }: { name: string; canOpen: boolean; slug: string }) {
  const waiting = useRoom((s) => s.visitors.length);
  const invite = async () => {
    const url = absolute(pageUrl(slug));
    const text = g.watchText(name);
    if (typeof navigator.share === 'function') await navigator.share({ title: text, text, url }).catch(() => {});
    else {
      await navigator.clipboard.writeText(`${text} ${url}`).catch(() => {});
      toast.success(copy.maker.copied);
    }
  };
  return (
    <div className="mt-3 flex flex-col items-center gap-2">
      <span className="y-panel inline-flex items-center gap-2 py-1 font-bold" aria-live="polite">
        <Eye size={16} aria-hidden="true" />
        {canOpen ? g.waitingForYou(waiting - 1) : g.waiting(waiting, name)}
      </span>
      {!canOpen ? (
        <button type="button" className="y-btn" onClick={() => void invite()}>
          {g.inviteWatch}
        </button>
      ) : null}
    </div>
  );
}

function OpenPage({ page, ring, owner, hits, reveal, onTune }: { page: OpenView; ring: RingInfo; owner: boolean; hits: number; reveal: boolean; onTune: (t: Tune) => void }) {
  const wrap = useRef<HTMLDivElement>(null);
  const changeTune = async (t: Tune) => {
    const token = ownerToken(page.slug);
    if (!token) return;
    try {
      await api.tune(page.slug, token, t);
      onTune(t);
      toast.success(g.tuneSaved);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : copy.errors.network);
    }
  };
  const invite = async () => {
    const url = absolute(pageUrl(page.slug));
    const text = g.inviteText(page.name);
    if (typeof navigator.share === 'function') {
      await navigator.share({ title: page.blocks.title, text, url }).catch(() => {});
    } else {
      await navigator.clipboard.writeText(`${text} ${url}`).catch(() => {});
      toast.success(copy.maker.copied);
    }
  };
  return (
    <div className="min-h-dvh bg-bg">
      <AppStrip />
      <div ref={wrap} className="relative">
        <RetroPage
          name={page.name}
          from={page.from}
          hood={page.neighborhood}
          occasion={page.occasion}
          palette={page.palette}
          design={page.design}
          stamps={page.stamps}
          tune={page.tune}
          blocks={page.blocks}
          mode="live"
          hits={hits}
          updatedAt={page.openedAt ?? page.createdAt}
          top={<WebringBar slug={page.slug} ring={ring} />}
          whosHere={<WhosHere />}
          wishlist={<Wishlist name={page.name} owner={owner} slug={page.slug} />}
          guestbook={<Guestbook prompt={page.blocks.guestbookPrompt} open />}
          canChangeTune={owner}
          onTune={changeTune}
          className={owner ? 'pb-24' : undefined}
        />
        <Sparkles target={wrap} />
        {reveal ? <Confetti stamps={page.stamps} /> : null}
      </div>
      <Snowballs />
      {owner ? (
        <div className="fixed inset-x-0 bottom-0 z-40 px-3 pb-safe">
          <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.4, duration: 0.4, ease: [0.22, 1, 0.36, 1] }} className="card mx-auto flex max-w-xl items-center gap-3 rounded-full py-1.5 pl-5 pr-1.5 shadow-[0_20px_60px_-20px_rgb(0_0_0/0.9)]">
            <div className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-[14px] font-medium">{g.youOwn}</span>
              <span className="hidden truncate text-[12px] text-ink-3 sm:block">{g.ownerHint}</span>
            </div>
            <NotifyButton kind="page" id={page.slug} secret={ownerToken(page.slug)} className="shrink-0" />
            <Button variant="primary" size="sm" onClick={invite}>
              <UserPlus />
              {g.invite}
            </Button>
          </motion.div>
        </div>
      ) : null}
    </div>
  );
}

function NoteDialog({ from, note, palette, onClose }: { from: string; note: string; palette: string; onClose: () => void }) {
  return (
    <motion.div className="fixed inset-0 z-[70] grid place-items-center bg-black/75 p-4 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="dialog" aria-modal="true" aria-labelledby="note-title">
      <motion.div className="y2k w-full max-w-md" style={{ ...paletteStyle(palette), background: 'transparent', minHeight: 0 }} initial={{ scale: 0.85, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, opacity: 0 }} transition={{ type: 'spring', stiffness: 320, damping: 24 }}>
        <div style={{ background: '#c0c0c0', border: '2px outset #fff', color: '#000' }}>
          <div className="flex items-center justify-between px-2 py-1" style={{ background: 'linear-gradient(90deg,#000080,#1084d0)', color: '#fff', fontFamily: 'Tahoma, Verdana, sans-serif', fontSize: 13, fontWeight: 700 }}>
            <span id="note-title">{g.noteFrom(from)}</span>
            <button type="button" className="y-btn" style={{ minHeight: 20, padding: '0 6px', fontSize: 12 }} onClick={onClose} aria-label="Close">
              x
            </button>
          </div>
          <div className="p-4">
            <p className="m-0 bg-white p-4 text-[19px] leading-snug" style={{ fontFamily: '"Comic Sans MS", "Comic Neue", cursive', border: '2px inset #c0c0c0' }}>
              {note}
            </p>
            <div className="mt-4 flex justify-end">
              <button type="button" className="y-btn" style={{ minWidth: 140, fontWeight: 700 }} onClick={onClose} autoFocus>
                {g.noteGo}
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

function Confetti({ stamps }: { stamps: OpenView['stamps'] }) {
  const reduced = useReducedMotion();
  const [bits] = useState(() =>
    Array.from({ length: 22 }, (_, i) => ({ i, x: Math.random() * 100, d: Math.random() * 0.5, r: (Math.random() - 0.5) * 120, s: stamps[i % Math.max(1, stamps.length)] })),
  );
  if (reduced || !stamps.length) return null;
  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden" aria-hidden="true">
      {bits.map((b) => (
        <motion.span key={b.i} className="absolute top-0" style={{ left: `${b.x}%` }} initial={{ y: -60, rotate: 0, opacity: 1 }} animate={{ y: '110vh', rotate: b.r, opacity: [1, 1, 0] }} transition={{ duration: 2.4, delay: b.d, ease: 'easeIn' }}>
          {b.s ? <StampArt stamp={b.s} size={34} /> : null}
        </motion.span>
      ))}
    </div>
  );
}
