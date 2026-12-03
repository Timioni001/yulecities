import { ChevronDown, ChevronUp, Gift } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import type { PlayerView, RoomView } from '../../../shared/types.ts';
import { copy } from '../../lib/copy.ts';
import { toneClass } from '../../lib/format.ts';
import { send } from '../../lib/net.ts';
import { sfx } from '../../lib/sound.ts';
import { cn } from '../../lib/utils.ts';
import { Avatar } from '../avatar.tsx';
import { Num } from '../num.tsx';
import { Ring } from '../ring.tsx';
import { Armband, GIFT_ICON, GIFT_TONE, Present } from '../stock.tsx';

export function Leaderboard({ room, you, canGift, now }: { room: RoomView; you: string | null; canGift: boolean; now: number }) {
  const ranked = room.players.slice().sort((a, b) => b.score - a.score);
  return (
    <ol className="panel flex flex-col overflow-hidden rounded-2xl" aria-label={copy.live.table}>
      {ranked.map((p, i) => (
        <LeaderRow key={p.id} p={p} rank={i + 1} you={you} room={room} canGift={canGift && p.id !== you} now={now} />
      ))}
    </ol>
  );
}

function LeaderRow({
  p,
  rank,
  you,
  room,
  canGift,
  now,
}: {
  p: PlayerView;
  rank: number;
  you: string | null;
  room: RoomView;
  canGift: boolean;
  now: number;
}) {
  // Remember the last rank so a move shows an arrow for a moment.
  const [track, setTrack] = useState({ rank, delta: 0, at: 0 });
  if (track.rank !== rank) setTrack({ rank, delta: track.rank - rank, at: now });
  const delta = now - track.at < 2500 ? track.delta : 0;

  const incoming = room.flights.filter((f) => f.to === p.id && !f.kind);
  const opened = room.flights.filter((f) => f.to === p.id && f.kind && now - f.unwrapAt < 4500);
  const star = p.effects.some((e) => e.kind === 'star');
  const isYou = p.id === you;
  const Body = canGift ? motion.button : motion.div;

  return (
    <motion.li
      layout
      transition={{ type: 'spring', stiffness: 520, damping: 40 }}
      id={`lb-row-${p.id}`}
      className="relative border-b border-hairline last:border-b-0"
    >
      <Body
        {...(canGift
          ? {
              onClick: () => {
                sfx.whoosh();
                send({ t: 'gift', to: p.id });
              },
              'aria-label': copy.live.sendTo(p.name),
            }
          : {})}
        className={cn(
          'relative flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors duration-150',
          isYou && 'bg-surface-2',
          canGift && 'hover:bg-brand-soft active:bg-brand-soft',
        )}
      >
        {isYou && <span className="absolute inset-y-2 left-0 w-[3px] rounded-r bg-foreground" aria-hidden="true" />}
        <span className="flex w-6 flex-col items-center">
          <span className={cn('font-display text-base font-extrabold leading-none', rank === 1 ? 'text-gold' : 'text-muted')}>{rank}</span>
          <AnimatePresence>
            {delta !== 0 && (
              <motion.span initial={{ opacity: 0, y: delta > 0 ? 4 : -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={delta > 0 ? 'text-bull' : 'text-bear'}>
                {delta > 0 ? <ChevronUp size={12} strokeWidth={3} /> : <ChevronDown size={12} strokeWidth={3} />}
              </motion.span>
            )}
          </AnimatePresence>
        </span>
        <Avatar avatar={p.avatar} kind={p.kind} size={34} />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-sm font-semibold">{p.name}</span>
            {isYou && <span className="rounded bg-foreground px-1 text-[9px] font-bold uppercase leading-[14px] text-background">{copy.common.you}</span>}
            {p.kind === 'elf' && <span className="rounded bg-surface-3 px-1 text-[9px] font-semibold uppercase leading-[14px] text-muted">{copy.common.elf}</span>}
            {p.gift && (
              <span title={copy.live.holdingGift} className="text-muted">
                <Gift size={13} />
              </span>
            )}
            {p.effects.map((e, i) => {
              const Icon = GIFT_ICON[e.kind];
              return (
                <span key={`${e.kind}-${i}`} title={copy.gifts[e.kind].name} className={GIFT_TONE[e.kind]}>
                  <Icon size={13} strokeWidth={2.2} />
                </span>
              );
            })}
          </span>
          <span className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted">
            {p.captain && (
              <>
                <Armband size={14} x3={star} />
                <span className="num">{p.captain}</span>
              </>
            )}
            {!p.connected && p.kind === 'human' && <span className="text-faint">· {copy.live.away}</span>}
          </span>
        </span>
        <span className="text-right">
          <Num value={p.score} className={cn('text-base font-semibold', toneClass(p.score))} signed format={{ maximumFractionDigits: 0 }} />
          <span className="block text-[10px] text-faint">{copy.common.pts}</span>
        </span>
        {canGift && (
          <span className="rounded-md bg-brand px-2 py-1 text-[11px] font-bold text-brand-foreground">{copy.live.send}</span>
        )}
      </Body>

      {/* A sealed gift sits on the row until it unwraps */}
      <AnimatePresence>
        {incoming.map((f) => (
          <motion.div
            key={f.id}
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 1.6, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="pointer-events-none absolute right-20 top-1/2 z-10 -translate-y-1/2"
          >
            <Ring progress={(f.unwrapAt - now) / room.timings.unwrapMs} size={38} stroke={2.5}>
              <span className="animate-shake inline-block">
                <Present size={24} />
              </span>
            </Ring>
          </motion.div>
        ))}
      </AnimatePresence>

      {/* Unwrapped: what it was */}
      <AnimatePresence>
        {opened.map((f) => {
          const Icon = GIFT_ICON[f.kind!];
          return (
            <motion.div
              key={`open-${f.id}`}
              initial={{ x: 12, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="pointer-events-none absolute right-20 top-1/2 z-10 -translate-y-1/2"
            >
              <span className="flex items-center gap-1 rounded-full bg-surface-3 px-2.5 py-1 text-[11px] font-semibold shadow-lg shadow-black/50">
                <Icon size={12} className={GIFT_TONE[f.kind!]} strokeWidth={2.4} />
                {copy.gifts[f.kind!].short}
                {f.ticker ? <span className="num text-muted">{f.ticker}</span> : null}
              </span>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </motion.li>
  );
}
