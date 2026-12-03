import confetti from 'canvas-confetti';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { TICKER_BY_SYMBOL } from '../../shared/tickers.ts';
import type { DailyEntry, PickResult, RoomView } from '../../shared/types.ts';
import { Avatar } from '../components/Avatar.tsx';
import { KrampusBubble } from '../components/LiveParts.tsx';
import { TopBar } from '../components/TopBar.tsx';
import { fmtPct, fmtPts, ordinal, toneClass } from '../lib/format.ts';
import { useReducedMotion, useServerNow } from '../lib/hooks.ts';
import { leaveRoom, send } from '../lib/net.ts';
import { inviteUrl, navigate } from '../lib/router.ts';
import { renderShareCard, shareText } from '../lib/shareCard.ts';
import { useGame } from '../lib/store.ts';

function PickLine({ label, pick, tone }: { label: string; pick: PickResult | null; tone: 'good' | 'bad' }) {
  if (!pick) return null;
  const t = TICKER_BY_SYMBOL[pick.ticker];
  return (
    <div className={`flex items-center gap-3 rounded-xl px-3 py-2.5 ${tone === 'good' ? 'bg-gain/10' : 'bg-loss/10'}`}>
      <span className="text-2xl">{t.emoji}</span>
      <span className="min-w-0 flex-1">
        <span className="label block">{label}</span>
        <span className="num text-sm font-bold">${pick.ticker}</span> <span className="text-xs text-ink-dim">{t.name}</span>
      </span>
      <span className="text-right">
        <span className={`num block text-sm font-extrabold ${toneClass(pick.points)}`}>{fmtPts(pick.points)}</span>
        <span className={`num block text-[11px] ${toneClass(pick.pct)}`}>{fmtPct(pick.pct)}</span>
      </span>
    </div>
  );
}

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
    const end = Date.now() + (youWon ? 2200 : 900);
    const colors = ['#ff3b4e', '#2fd07a', '#ffc94a', '#eef3ff'];
    let raf = 0;
    const frame = () => {
      confetti({ particleCount: 4, angle: 60, spread: 60, origin: { x: 0, y: 0.7 }, colors, disableForReducedMotion: true });
      confetti({ particleCount: 4, angle: 120, spread: 60, origin: { x: 1, y: 0.7 }, colors, disableForReducedMotion: true });
      if (Date.now() < end) raf = requestAnimationFrame(frame);
    };
    confetti({ particleCount: 120, spread: 90, origin: { y: 0.35 }, colors, disableForReducedMotion: true });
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
        toast('Card saved. Attach it to your post');
      }
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) toast('Could not make the card', 'error');
    } finally {
      setSharing(false);
    }
  };

  const order = [podium[1], podium[0], podium[2]].filter(Boolean);
  const heights: Record<number, number> = { 1: 120, 2: 88, 3: 64 };

  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar room={room} />
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5 px-4 pb-40 pt-6">
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="text-center">
          <div className="label !text-gold">🔔 Final bell</div>
          <h1 className="mt-1 text-3xl font-extrabold">
            {youWon ? 'You won Sleigh Street!' : winner.kind === 'krampus' ? 'The Krampus wins' : `${winner.name} wins`}
          </h1>
          {mine && !youWon && (
            <p className="mt-1 text-ink-dim">
              You finished <span className="font-bold text-ink">{ordinal(mine.rank)}</span> of {results.standings.length}
            </p>
          )}
        </motion.div>

        {/* Podium */}
        <section className="flex items-end justify-center gap-3 pt-4">
          {order.map((s) => {
            const p = byId(s.playerId);
            return (
              <div key={s.playerId} className="flex w-28 flex-col items-center gap-2">
                <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.3 + (3 - s.rank) * 0.15, type: 'spring' }}>
                  <Avatar avatar={p.avatar} kind={p.kind} size={s.rank === 1 ? 64 : 50} ring={s.rank === 1 ? 'var(--color-gold)' : undefined} />
                </motion.div>
                <div className="w-full truncate text-center text-sm font-bold">{p.id === you ? 'You' : p.name}</div>
                <div className={`num text-sm font-extrabold ${toneClass(s.score)}`}>{fmtPts(s.score)}</div>
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: heights[s.rank] }}
                  transition={{ delay: 0.1 + (3 - s.rank) * 0.15, type: 'spring', stiffness: 120, damping: 16 }}
                  className={`flex w-full items-start justify-center rounded-t-2xl pt-2 text-2xl font-extrabold ${
                    s.rank === 1 ? 'bg-gradient-to-b from-gold to-[#b8860b] text-night' : s.rank === 2 ? 'bg-[#cfd8e8]/80 text-night' : 'bg-[#e0a77a]/80 text-night'
                  }`}
                >
                  {s.rank}
                </motion.div>
              </div>
            );
          })}
        </section>

        {mine && (
          <section className="glass rounded-2xl p-4">
            <div className="flex items-end justify-between">
              <div>
                <div className="label">Your score</div>
                <div className={`num text-4xl font-extrabold ${toneClass(mine.score)}`}>{fmtPts(mine.score)}</div>
              </div>
              <div className="text-right text-xs text-ink-dim">
                Gifts sent {byId(mine.playerId).giftsSent} · received {byId(mine.playerId).giftsReceived}
              </div>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <PickLine label="Best pick" pick={mine.best} tone="good" />
              <PickLine label="Worst pick" pick={mine.worst} tone="bad" />
            </div>
          </section>
        )}

        <KrampusBubble room={room} />

        <section className="glass rounded-2xl p-4">
          <div className="label mb-2">Standings</div>
          <ol className="divide-y divide-line">
            {results.standings.map((s) => {
              const p = byId(s.playerId);
              return (
                <li key={s.playerId} className={`flex items-center gap-3 py-2.5 ${s.playerId === you ? 'text-frost' : ''}`}>
                  <span className="num w-5 text-sm text-ink-faint">{s.rank}</span>
                  <Avatar avatar={p.avatar} kind={p.kind} size={30} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold">{p.id === you ? `${p.name} (you)` : p.name}</span>
                    {s.best && (
                      <span className="block text-[11px] text-ink-dim">
                        Best ${s.best.ticker} {fmtPct(s.best.pct, 1)} · Captain ${p.captain}
                      </span>
                    )}
                  </span>
                  <span className={`num font-extrabold ${toneClass(s.score)}`}>{fmtPts(s.score)}</span>
                </li>
              );
            })}
          </ol>
        </section>

        {daily.length > 0 && (
          <section className="glass rounded-2xl p-4">
            <div className="label mb-2">Today across all rooms</div>
            <ol className="divide-y divide-line">
              {daily.slice(0, 5).map((e, i) => (
                <li key={`${e.code}-${e.name}-${i}`} className="flex items-center gap-3 py-2 text-sm">
                  <span className="num w-5 text-ink-faint">{i + 1}</span>
                  <span>{e.avatar}</span>
                  <span className="flex-1 truncate font-semibold">{e.name}</span>
                  <span className={`num font-bold ${toneClass(e.score)}`}>{fmtPts(e.score)}</span>
                </li>
              ))}
            </ol>
          </section>
        )}
        <p className="text-center text-[11px] text-ink-faint">
          Seed {room.seed} · Ended {Math.max(0, Math.round((now - results.endedAt) / 1000))}s ago
        </p>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-night/92 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl flex-col gap-2 sm:flex-row">
          <button onClick={share} disabled={sharing} className="candy h-13 w-full rounded-2xl text-base font-extrabold text-white active:scale-[0.98] sm:flex-1">
            {sharing ? 'Wrapping your card…' : 'Share results card'}
          </button>
          <div className="flex gap-2 sm:w-auto">
            {role === 'player' && (
              <button onClick={() => send({ t: 'rematch' })} className="h-13 flex-1 rounded-2xl bg-frost/15 px-5 font-bold text-frost active:scale-[0.98]">
                Rematch
              </button>
            )}
            <button
              onClick={() => {
                leaveRoom();
                navigate('/');
              }}
              className="h-13 flex-1 rounded-2xl bg-panel px-5 font-bold text-ink-dim active:scale-[0.98]"
            >
              Home
            </button>
          </div>
        </div>
        {role === 'player' && !room.playNow && (
          <p className="mx-auto mt-2 max-w-3xl text-center text-[11px] text-ink-faint">
            Invite more friends: <span className="num">{inviteUrl(room.code).replace(/^https?:\/\//, '')}</span>
          </p>
        )}
      </div>
    </div>
  );
}
