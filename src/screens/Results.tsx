import confetti from 'canvas-confetti';
import { Home as HomeIcon, RotateCcw, Share2 } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import type { DailyEntry, PickResult, RoomView } from '../../shared/types.ts';
import { Avatar } from '../components/avatar.tsx';
import { KrampusLine } from '../components/live/feed.tsx';
import { Armband, Move, TickerBadge, TickerName } from '../components/stock.tsx';
import { TopBar } from '../components/top-bar.tsx';
import { Button } from '../components/ui/button.tsx';
import { copy } from '../lib/copy.ts';
import { fmtPct, fmtPts, toneClass } from '../lib/format.ts';
import { useReducedMotion, useServerNow } from '../lib/hooks.ts';
import { leaveRoom, send } from '../lib/net.ts';
import { inviteUrl, navigate } from '../lib/router.ts';
import { renderShareCard, shareText } from '../lib/shareCard.ts';
import { useGame } from '../lib/store.ts';
import { cn } from '../lib/utils.ts';

function PickLine({ label, pick }: { label: string; pick: PickResult | null }) {
  if (!pick) return null;
  return (
    <div className="flex items-center gap-3 rounded-xl bg-surface-2 px-3 py-2.5">
      <TickerBadge symbol={pick.ticker} size={34} />
      <span className="min-w-0 flex-1">
        <span className="label block !text-[10px]">{label}</span>
        <TickerName symbol={pick.ticker} />
      </span>
      <span className="text-right">
        <span className={cn('num block text-sm font-semibold', toneClass(pick.points))}>{fmtPts(pick.points)}</span>
        <Move pct={pick.pct} className="block text-[11px]" />
      </span>
    </div>
  );
}

const BLOCK: Record<number, { h: number; cls: string }> = {
  1: { h: 112, cls: 'bg-gold text-black' },
  2: { h: 80, cls: 'bg-surface-3 text-foreground' },
  3: { h: 58, cls: 'bg-surface-2 text-foreground' },
};

export function Results({ room }: { room: RoomView }) {
  const you = useGame((s) => s.you);
  const role = useGame((s) => s.role);
  const toast = useGame((s) => s.toast);
  const reduced = useReducedMotion();
  const now = useServerNow(500);
  const [sharing, setSharing] = useState(false);
  const [daily, setDaily] = useState<DailyEntry[]>([]);
  const results = room.results!;
  const byId = (id: string) => room.players.find((p) => p.id === id)!;
  const mine = results.standings.find((s) => s.playerId === you);
  const podium = results.standings.slice(0, 3);
  const winner = byId(results.standings[0].playerId);
  const youWon = mine?.rank === 1;

  useEffect(() => {
    if (reduced) return;
    const end = Date.now() + (youWon ? 2000 : 700);
    const colors = ['#f5c451', '#ffffff', '#f8d47a'];
    let raf = 0;
    const frame = () => {
      confetti({ particleCount: 3, angle: 60, spread: 55, origin: { x: 0, y: 0.7 }, colors, disableForReducedMotion: true });
      confetti({ particleCount: 3, angle: 120, spread: 55, origin: { x: 1, y: 0.7 }, colors, disableForReducedMotion: true });
      if (Date.now() < end) raf = requestAnimationFrame(frame);
    };
    confetti({ particleCount: youWon ? 120 : 60, spread: 80, origin: { y: 0.35 }, colors, disableForReducedMotion: true });
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [reduced, youWon, room.match]);

  useEffect(() => {
    const t = setTimeout(() => {
      fetch('/api/daily')
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => setDaily(d?.entries ?? []))
        .catch(() => {});
    }, 800);
    return () => clearTimeout(t);
  }, [room.match]);

  const share = async () => {
    setSharing(true);
    try {
      const blob = await renderShareCard(room, you);
      const file = new File([blob], `sleigh-street-${room.code}.png`, { type: 'image/png' });
      const text = shareText(room, you);
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text, url: location.origin });
      } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        window.open(`https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(location.origin)}`, '_blank', 'noopener');
        toast(copy.results.shareSaved);
      }
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) toast(copy.results.shareFailed, 'error');
    } finally {
      setSharing(false);
    }
  };

  const order = [podium[1], podium[0], podium[2]].filter(Boolean);
  const headline = youWon ? copy.results.youWon : winner.kind === 'krampus' ? copy.results.krampusWon : copy.results.won(winner.name);
  const meView = mine ? byId(mine.playerId) : null;

  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar room={room} />
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-4 pb-44 pt-6">
        {/* Stage: headline and podium */}
        <section className="noise overflow-hidden rounded-3xl bg-stage px-4 pb-0 pt-6 shadow-[inset_0_0_0_1px_var(--hairline-strong)]">
          <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }} className="text-center">
            <div className="label">{copy.results.label}</div>
            <h1 className={cn('mt-2 font-display text-[32px] font-extrabold uppercase leading-none sm:text-4xl', youWon && 'text-glow-gold text-gold')}>{headline}</h1>
            {mine && !youWon && <p className="mt-2 text-sm text-muted">{copy.results.finished(mine.rank, results.standings.length)}</p>}
          </motion.div>

          <div className="mt-6 flex items-end justify-center gap-2 sm:gap-3">
            {order.map((s) => {
              const p = byId(s.playerId);
              const b = BLOCK[s.rank];
              return (
                <div key={s.playerId} className="flex w-[30%] max-w-32 flex-col items-center gap-1.5">
                  <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.25 + (3 - s.rank) * 0.12, type: 'spring', stiffness: 380, damping: 20 }}>
                    <Avatar avatar={p.avatar} kind={p.kind} size={s.rank === 1 ? 60 : 46} ring={s.rank === 1 ? 'var(--gold)' : undefined} />
                  </motion.div>
                  <div className="w-full truncate text-center text-sm font-semibold">{p.id === you ? copy.common.you : p.name}</div>
                  <div className={cn('num text-sm font-semibold', toneClass(s.score))}>{fmtPts(s.score)}</div>
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: b.h }}
                    transition={{ delay: 0.1 + (3 - s.rank) * 0.12, type: 'spring', stiffness: 160, damping: 20 }}
                    className={cn('flex w-full items-start justify-center rounded-t-xl pt-2 font-display text-2xl font-extrabold', b.cls)}
                  >
                    {s.rank}
                  </motion.div>
                </div>
              );
            })}
          </div>
        </section>

        {mine && meView && (
          <section className="panel rounded-2xl p-4">
            <div className="flex items-end justify-between gap-3">
              <div>
                <div className="label">{copy.results.yourScore}</div>
                <div className={cn('mt-1 font-display text-4xl font-extrabold leading-none', toneClass(mine.score))}>{fmtPts(mine.score)}</div>
              </div>
              <div className="text-right text-xs text-muted">{copy.results.gifts(meView.giftsSent, meView.giftsReceived)}</div>
            </div>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              <PickLine label={copy.results.best} pick={mine.best} />
              <PickLine label={copy.results.worst} pick={mine.worst} />
            </div>
          </section>
        )}

        <KrampusLine room={room} />

        <section>
          <div className="label mb-2 px-1">{copy.results.standings}</div>
          <ol className="panel overflow-hidden rounded-2xl">
            {results.standings.map((s) => {
              const p = byId(s.playerId);
              return (
                <li key={s.playerId} className={cn('relative flex items-center gap-3 border-b border-hairline px-3 py-2.5 last:border-b-0', s.playerId === you && 'bg-surface-2')}>
                  {s.playerId === you && <span className="absolute inset-y-2 left-0 w-[3px] rounded-r bg-foreground" aria-hidden="true" />}
                  <span className={cn('w-5 text-center font-display font-extrabold', s.rank === 1 ? 'text-gold' : 'text-muted')}>{s.rank}</span>
                  <Avatar avatar={p.avatar} kind={p.kind} size={30} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{p.name}</span>
                    {s.best && (
                      <span className="flex items-center gap-1.5 text-[11px] text-muted">
                        <span className="num">
                          {copy.results.best} {s.best.ticker} <span className={toneClass(s.best.pct)}>{fmtPct(s.best.pct, 1)}</span>
                        </span>
                        {p.captain && (
                          <>
                            <span>·</span>
                            <Armband size={12} />
                            <span className="num">{p.captain}</span>
                          </>
                        )}
                      </span>
                    )}
                  </span>
                  <span className={cn('num font-semibold', toneClass(s.score))}>{fmtPts(s.score)}</span>
                </li>
              );
            })}
          </ol>
        </section>

        {daily.length > 0 && (
          <section>
            <div className="label mb-2 px-1">{copy.results.today}</div>
            <ol className="panel overflow-hidden rounded-2xl">
              {daily.slice(0, 5).map((e, i) => (
                <li key={`${e.code}-${e.name}-${i}`} className="flex items-center gap-3 border-b border-hairline px-3 py-2 text-sm last:border-b-0">
                  <span className={cn('num w-4 text-xs', i === 0 ? 'text-gold' : 'text-faint')}>{i + 1}</span>
                  <span>{e.avatar}</span>
                  <span className="flex-1 truncate font-medium">{e.name}</span>
                  <span className={cn('num font-semibold', toneClass(e.score))}>{fmtPts(e.score)}</span>
                </li>
              ))}
            </ol>
          </section>
        )}
        <p className="num text-center text-[11px] text-faint">{copy.results.seed(room.seed, Math.max(0, Math.round((now - results.endedAt) / 1000)))}</p>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-hairline bg-background/92 px-3 pt-3 pb-safe backdrop-blur-xl">
        <div className="mx-auto flex max-w-3xl flex-col gap-2 sm:flex-row">
          <Button variant="primary" size="lg" onClick={share} disabled={sharing} className="w-full sm:flex-1">
            <Share2 size={18} /> {sharing ? copy.results.sharing : copy.results.share}
          </Button>
          <div className="flex gap-2">
            {role === 'player' && (
              <Button size="lg" className="flex-1 px-5" onClick={() => send({ t: 'rematch' })}>
                <RotateCcw size={17} /> {copy.results.rematch}
              </Button>
            )}
            <Button
              size="lg"
              variant="ghost"
              className="flex-1 px-5"
              onClick={() => {
                leaveRoom();
                navigate('/');
              }}
            >
              <HomeIcon size={17} /> {copy.common.home}
            </Button>
          </div>
        </div>
        {role === 'player' && !room.playNow && (
          <p className="mx-auto mt-2 max-w-3xl text-center text-[11px] text-faint">
            {copy.results.invite}: <span className="num">{inviteUrl(room.code).replace(/^https?:\/\//, '')}</span>
          </p>
        )}
      </div>
    </div>
  );
}
