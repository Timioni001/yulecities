import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { SECTORS, SECTOR_META, TICKERS } from '../../shared/tickers.ts';
import type { RoomView } from '../../shared/types.ts';
import { Avatar } from '../components/Avatar.tsx';
import { Ring } from '../components/Ring.tsx';
import { Sparkline } from '../components/Sparkline.tsx';
import { StockChip, TierTag } from '../components/Stock.tsx';
import { TopBar } from '../components/TopBar.tsx';
import { fmtPct, toneClass } from '../lib/format.ts';
import { useServerNow } from '../lib/hooks.ts';
import { send } from '../lib/net.ts';
import { sfx } from '../lib/sound.ts';
import { onFx, useGame } from '../lib/store.ts';

const ROUNDS = 5;

export function Draft({ room }: { room: RoomView }) {
  const you = useGame((s) => s.you);
  const now = useServerNow(100);
  const dr = room.draft!;
  const [selected, setSelected] = useState<string | null>(null);
  const [justPicked, setJustPicked] = useState<string | null>(null);
  const turn = room.players.find((p) => p.id === dr.turnPlayerId);
  const myTurn = !!you && dr.turnPlayerId === you;
  const me = room.players.find((p) => p.id === you);
  const left = dr.pickEndsAt - now;
  const progress = left / room.timings.pickMs;
  const round = Math.min(ROUNDS, Math.floor(dr.pickIndex / dr.order.length) + 1);
  const lastTickSecond = useRef(99);

  useEffect(
    () =>
      onFx((fx) => {
        if (fx.kind !== 'pick') return;
        setJustPicked(fx.ticker);
        setTimeout(() => setJustPicked((t) => (t === fx.ticker ? null : t)), 900);
      }),
    [],
  );

  // Clear a selection that got taken by someone else.
  useEffect(() => {
    if (selected && (dr.owners[selected]?.length ?? 0) >= dr.cap) setSelected(null);
  }, [dr.owners, dr.cap, selected]);

  // Countdown ticks in the last 3 seconds of your pick.
  useEffect(() => {
    if (!myTurn) return;
    const s = Math.ceil(left / 1000);
    if (s <= 3 && s >= 1 && s !== lastTickSecond.current) sfx.tick();
    lastTickSecond.current = s;
  }, [left, myTurn]);

  const ownerAvatars = useMemo(() => {
    const map: Record<string, { avatar: string; kind: string; id: string }[]> = {};
    for (const [sym, ids] of Object.entries(dr.owners)) {
      map[sym] = ids.map((id) => {
        const p = room.players.find((x) => x.id === id)!;
        return { avatar: p.avatar, kind: p.kind, id };
      });
    }
    return map;
  }, [dr.owners, room.players]);

  const ordered = dr.order.map((id) => room.players.find((p) => p.id === id)!).filter(Boolean);

  const confirm = () => {
    if (!selected || !myTurn) return;
    send({ t: 'pick', ticker: selected });
    setSelected(null);
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar
        room={room}
        right={
          <span className="num hidden text-xs text-ink-dim sm:inline">
            Round {round}/{ROUNDS} · Pick {Math.min(dr.pickIndex + 1, dr.totalPicks)}/{dr.totalPicks}
          </span>
        }
      />

      {/* Turn banner */}
      <div className="sticky top-14 z-30 border-b border-line bg-night/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2.5">
          {turn && (
            <Ring progress={progress} size={46} color={myTurn ? 'var(--color-gold)' : 'var(--color-frost)'}>
              <Avatar avatar={turn.avatar} kind={turn.kind} size={36} />
            </Ring>
          )}
          <div className="min-w-0 flex-1">
            <AnimatePresence mode="wait">
              <motion.div
                key={dr.pickIndex}
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -12 }}
                transition={{ duration: 0.15 }}
              >
                <div className={`truncate text-base font-extrabold ${myTurn ? 'text-gold' : ''}`}>
                  {myTurn ? 'Your pick!' : turn?.kind === 'krampus' ? 'The Krampus is scheming…' : `${turn?.name ?? '…'} is picking`}
                </div>
                <div className="num text-xs text-ink-dim">
                  {Math.max(0, Math.ceil(left / 1000))}s · Round {round} of {ROUNDS}
                  {dr.cap > 1 ? ' · each stock can be drafted twice' : ' · each stock once'}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
        {/* Squads strip */}
        <div className="no-scrollbar mx-auto flex max-w-7xl gap-2 overflow-x-auto px-4 pb-2.5">
          {ordered.map((p) => (
            <div
              key={p.id}
              className={`flex shrink-0 items-center gap-2 rounded-xl px-2 py-1.5 transition ${
                p.id === dr.turnPlayerId ? 'bg-frost/15 ring-1 ring-frost/60' : 'bg-panel/70'
              }`}
            >
              <Avatar avatar={p.avatar} kind={p.kind} size={24} />
              <span className="max-w-20 truncate text-xs font-semibold">{p.id === you ? 'You' : p.name}</span>
              <span className="flex gap-0.5">
                {Array.from({ length: ROUNDS }).map((_, i) => {
                  const sym = p.picks[i];
                  return (
                    <span
                      key={i}
                      className={`flex size-5 items-center justify-center rounded-md text-[11px] ${sym ? 'bg-panel-3' : 'border border-dashed border-line-strong'}`}
                      title={sym ? `$${sym}` : 'Empty'}
                    >
                      {sym && (
                        <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 18 }}>
                          {TICKERS.find((t) => t.symbol === sym)?.emoji}
                        </motion.span>
                      )}
                    </span>
                  );
                })}
              </span>
            </div>
          ))}
        </div>
      </div>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-40 pt-4">
        {SECTORS.map((sector) => (
          <section key={sector} className="mb-5">
            <div className="mb-2 flex items-center gap-2 px-1">
              <span>{SECTOR_META[sector].emoji}</span>
              <h2 className="label !text-ink-dim">{sector}</h2>
              <span className="h-px flex-1 bg-line" />
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {TICKERS.filter((t) => t.sector === sector).map((t) => {
                const owners = ownerAvatars[t.symbol] ?? [];
                const full = owners.length >= dr.cap;
                const mine = owners.some((o) => o.id === you);
                const canPick = myTurn && !full && !mine;
                const pre = room.preHistory[t.symbol] ?? [];
                const change = pre.length > 1 ? (pre[pre.length - 1] / pre[0] - 1) * 100 : 0;
                const isSel = selected === t.symbol;
                return (
                  <motion.button
                    key={t.symbol}
                    layout
                    disabled={!canPick}
                    onClick={() => {
                      sfx.tap();
                      setSelected(isSel ? null : t.symbol);
                    }}
                    animate={justPicked === t.symbol ? { scale: [1, 1.06, 1] } : { scale: 1 }}
                    transition={{ duration: 0.35 }}
                    className={`relative overflow-hidden rounded-2xl border p-3 text-left transition ${
                      isSel
                        ? 'border-gold bg-gold/10 shadow-[0_0_0_3px_rgb(255_201_74_/_0.25)]'
                        : canPick
                          ? 'border-line-strong bg-panel hover:border-frost/60 hover:bg-panel-2'
                          : 'border-line bg-panel/60'
                    } ${full || mine ? 'opacity-45' : ''}`}
                    aria-label={`${t.name}, ${t.tier}, pre-market ${fmtPct(change, 1)}${full ? ', taken' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <StockChip symbol={t.symbol} />
                      <TierTag tier={t.tier} />
                    </div>
                    <div className="mt-0.5 truncate text-xs text-ink-dim">{t.name}</div>
                    <div className="mt-2 flex items-end justify-between gap-2">
                      <Sparkline points={pre} width={84} height={26} base={pre[0]} />
                      <span className={`num text-xs font-bold ${toneClass(change)}`}>{fmtPct(change, 1)}</span>
                    </div>
                    {owners.length > 0 && (
                      <div className="absolute bottom-2 right-2 flex -space-x-2">
                        {owners.map((o) => (
                          <motion.span key={o.id} initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }}>
                            <Avatar avatar={o.avatar} kind={o.kind as 'human'} size={26} ring="var(--color-night)" />
                          </motion.span>
                        ))}
                      </div>
                    )}
                  </motion.button>
                );
              })}
            </div>
          </section>
        ))}
        <p className="px-1 text-center text-xs text-ink-faint">
          Sparklines show the pre-market walk. Every stock resets to 100.00 at the opening bell. Wild stocks swing four times harder than calm ones.
        </p>
      </main>

      {/* Bottom: your squad and the one action */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-night/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 p-3 sm:flex-row sm:items-center">
          {me && (
            <div className="flex flex-1 items-center gap-1.5 overflow-hidden">
              <span className="label mr-1 hidden sm:inline">Your squad</span>
              {Array.from({ length: ROUNDS }).map((_, i) => (
                <div
                  key={i}
                  className={`flex h-9 min-w-0 flex-1 items-center justify-center rounded-lg text-xs sm:max-w-28 ${
                    me.picks[i] ? 'bg-panel-2' : 'border border-dashed border-line-strong text-ink-faint'
                  }`}
                >
                  {me.picks[i] ? <StockChip symbol={me.picks[i]} size="sm" /> : i + 1}
                </div>
              ))}
            </div>
          )}
          {myTurn ? (
            <button
              onClick={confirm}
              disabled={!selected}
              className={`h-13 rounded-2xl px-6 text-base font-extrabold transition active:scale-[0.98] sm:w-64 ${
                selected ? 'candy text-white' : 'bg-gold/15 text-gold'
              }`}
            >
              {selected ? `Draft $${selected}` : 'Tap a stock to pick'}
            </button>
          ) : (
            <div className="flex h-13 items-center justify-center rounded-2xl bg-panel px-6 text-sm text-ink-dim sm:w-64">
              {me ? 'Scout your next pick' : 'Watching the draft'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
