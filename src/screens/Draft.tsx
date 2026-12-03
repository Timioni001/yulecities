import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { SECTORS, TICKERS } from '../../shared/tickers.ts';
import type { PlayerKind, RoomView } from '../../shared/types.ts';
import { Avatar } from '../components/avatar.tsx';
import { Ring } from '../components/ring.tsx';
import { Sparkline } from '../components/sparkline.tsx';
import { Move, SECTOR_ICON, SECTOR_TINT, TickerBadge, TierTag } from '../components/stock.tsx';
import { TopBar } from '../components/top-bar.tsx';
import { Button } from '../components/ui/button.tsx';
import { copy } from '../lib/copy.ts';
import { fmtPct, secs } from '../lib/format.ts';
import { useServerNow } from '../lib/hooks.ts';
import { send } from '../lib/net.ts';
import { sfx } from '../lib/sound.ts';
import { onFx, useGame } from '../lib/store.ts';
import { cn } from '../lib/utils.ts';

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
  const round = Math.min(ROUNDS, Math.floor(dr.pickIndex / dr.order.length) + 1);
  const lastTickSecond = useRef(99);

  useEffect(
    () =>
      onFx((fx) => {
        if (fx.kind !== 'pick') return;
        setJustPicked(fx.ticker);
        setTimeout(() => setJustPicked((t) => (t === fx.ticker ? null : t)), 700);
      }),
    [],
  );

  // A selection someone else just took is no longer valid.
  const selectionValid = !selected || (dr.owners[selected]?.length ?? 0) < dr.cap;
  const pick = selectionValid ? selected : null;

  // Countdown ticks in the last 3 seconds of your pick.
  useEffect(() => {
    if (!myTurn) return;
    const s = secs(left);
    if (s <= 3 && s >= 1 && s !== lastTickSecond.current) sfx.tick();
    lastTickSecond.current = s;
  }, [left, myTurn]);

  const owners = useMemo(() => {
    const map: Record<string, { avatar: string; kind: PlayerKind; id: string }[]> = {};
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
    if (!pick || !myTurn) return;
    send({ t: 'pick', ticker: pick });
    setSelected(null);
  };

  const title = myTurn ? copy.draft.yourPick : turn?.kind === 'krampus' ? copy.draft.krampusPicking : copy.draft.picking(turn?.name ?? '');

  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar
        room={room}
        right={<span className="num hidden text-xs text-muted sm:inline">{copy.draft.pickOf(Math.min(dr.pickIndex + 1, dr.totalPicks), dr.totalPicks)}</span>}
      />

      {/* Whose turn */}
      <div className="sticky top-14 z-30 border-b border-hairline bg-background/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3">
          {turn && (
            <Ring progress={left / room.timings.pickMs} size={46} color={myTurn ? 'var(--brand)' : 'var(--muted)'}>
              <Avatar avatar={turn.avatar} kind={turn.kind} size={36} />
            </Ring>
          )}
          <div className="min-w-0 flex-1">
            <AnimatePresence mode="wait">
              <motion.div key={dr.pickIndex} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.15 }}>
                <div className={cn('truncate font-display text-lg font-extrabold uppercase leading-tight', myTurn && 'text-brand')}>{title}</div>
                <div className="truncate text-xs text-muted">
                  <span className="num font-semibold text-foreground">{secs(left)}s</span> · {copy.draft.round(round, ROUNDS)} · {dr.cap > 1 ? copy.draft.capTwice : copy.draft.capOnce}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
        {/* Everyone's squad so far */}
        <div className="no-scrollbar mx-auto flex max-w-7xl gap-2 overflow-x-auto px-4 pb-3">
          {ordered.map((p) => (
            <div
              key={p.id}
              className={cn(
                'flex shrink-0 items-center gap-2 rounded-xl bg-surface-1 px-2 py-1.5 transition-shadow',
                p.id === dr.turnPlayerId && 'shadow-[inset_0_0_0_1.5px_var(--foreground)]',
              )}
            >
              <Avatar avatar={p.avatar} kind={p.kind} size={22} />
              <span className="max-w-20 truncate text-xs font-medium">{p.id === you ? copy.common.you : p.name}</span>
              <span className="flex gap-[3px]">
                {Array.from({ length: ROUNDS }).map((_, i) => (
                  <motion.span
                    key={`${i}-${p.picks[i] ?? ''}`}
                    initial={p.picks[i] ? { scale: 0.2 } : false}
                    animate={{ scale: 1 }}
                    title={p.picks[i] ?? ''}
                    className={cn('h-3 w-1.5 rounded-[2px]', p.picks[i] ? 'bg-foreground' : 'bg-surface-3')}
                  />
                ))}
              </span>
            </div>
          ))}
        </div>
      </div>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-44 pt-5">
        {SECTORS.map((sector) => {
          const Icon = SECTOR_ICON[sector];
          return (
            <section key={sector} className="mb-6">
              <div className="mb-2.5 flex items-center gap-2 px-1">
                <Icon size={14} className={SECTOR_TINT[sector]} />
                <h2 className="label">{sector}</h2>
                <span className="h-px flex-1 bg-hairline" />
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                {TICKERS.filter((t) => t.sector === sector).map((t) => {
                  const own = owners[t.symbol] ?? [];
                  const full = own.length >= dr.cap;
                  const mine = own.some((o) => o.id === you);
                  const canPick = myTurn && !full && !mine;
                  const pre = room.preHistory[t.symbol] ?? [];
                  const change = pre.length > 1 ? (pre[pre.length - 1] / pre[0] - 1) * 100 : 0;
                  const isSel = pick === t.symbol;
                  return (
                    <motion.button
                      key={t.symbol}
                      disabled={!canPick}
                      onClick={() => {
                        sfx.tap();
                        setSelected(isSel ? null : t.symbol);
                      }}
                      animate={justPicked === t.symbol ? { scale: [1, 1.04, 1] } : { scale: 1 }}
                      transition={{ duration: 0.25 }}
                      className={cn(
                        'relative overflow-hidden rounded-2xl p-3 text-left transition-[background-color,box-shadow,opacity] duration-150',
                        isSel ? 'glow-brand bg-surface-2' : 'panel',
                        canPick && !isSel && 'hover:bg-surface-2',
                        (full || mine) && 'opacity-40',
                      )}
                      aria-label={`${t.symbol}, ${t.name}, ${copy.tiers[t.tier]}, pre-market ${fmtPct(change, 1)}${mine ? `, ${copy.draft.yours}` : full ? `, ${copy.draft.taken}` : ''}`}
                    >
                      <div className="flex items-start justify-between gap-1">
                        <span className="min-w-0">
                          <span className="num block text-sm font-semibold">{t.symbol}</span>
                          <span className="block truncate text-[11px] text-muted">{t.name}</span>
                        </span>
                        <TierTag tier={t.tier} />
                      </div>
                      <div className="mt-3 flex items-end justify-between gap-2">
                        <Sparkline points={pre} width={84} height={26} base={pre[0]} />
                        <Move pct={change} digits={1} className="text-xs font-semibold" />
                      </div>
                      {own.length > 0 && (
                        <div className="absolute right-2 top-9 flex -space-x-2">
                          {own.map((o) => (
                            <motion.span key={o.id} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 24 }}>
                              <Avatar avatar={o.avatar} kind={o.kind} size={22} />
                            </motion.span>
                          ))}
                        </div>
                      )}
                    </motion.button>
                  );
                })}
              </div>
            </section>
          );
        })}
        <p className="mx-auto max-w-xl px-1 text-center text-xs text-faint">{copy.draft.footnote}</p>
      </main>

      {/* Your squad and the one action */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-hairline bg-background/92 pb-safe backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-3 pt-3 sm:flex-row sm:items-center">
          {me && (
            <div className="flex flex-1 items-center gap-1.5 overflow-hidden">
              <span className="label mr-1 hidden sm:inline">{copy.draft.squad}</span>
              {Array.from({ length: ROUNDS }).map((_, i) => (
                <div
                  key={i}
                  className={cn(
                    'flex h-10 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg text-xs sm:max-w-32',
                    me.picks[i] ? 'bg-surface-2' : 'border border-dashed border-hairline-strong text-faint',
                  )}
                >
                  {me.picks[i] ? (
                    <motion.span initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="flex items-center gap-1.5">
                      <TickerBadge symbol={me.picks[i]} size={20} className="hidden rounded-md sm:inline-flex" />
                      <span className="num font-semibold">{me.picks[i]}</span>
                    </motion.span>
                  ) : (
                    <span className="num">{i + 1}</span>
                  )}
                </div>
              ))}
            </div>
          )}
          {myTurn ? (
            <Button variant="primary" size="lg" onClick={confirm} disabled={!pick} className="sm:w-64">
              {pick ? copy.draft.confirm(pick) : copy.draft.tapToPick}
            </Button>
          ) : (
            <div className="flex h-14 items-center justify-center rounded-2xl bg-surface-1 px-6 text-sm text-muted sm:w-64">
              {me ? copy.draft.scout : copy.draft.spectating}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
