import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import type { GiftFlight, PlayerView, RoomView } from '../../../shared/types.ts';
import { copy } from '../../lib/copy.ts';
import { fmtClock, plainTickers, secs } from '../../lib/format.ts';
import { onFx, useGame } from '../../lib/store.ts';
import { cn } from '../../lib/utils.ts';
import { GIFT_ICON, GIFT_TONE, Present } from '../stock.tsx';

/** A present flies from the sender's row to the receiver's row. */
export function GiftFlightLayer() {
  const [flights, setFlights] = useState<{ id: string; from: DOMRect | null; to: DOMRect | null }[]>([]);
  useEffect(
    () =>
      onFx((fx) => {
        if (fx.kind !== 'gift_sent') return;
        const rect = (pid: string) => document.getElementById(`lb-row-${pid}`)?.getBoundingClientRect() ?? null;
        const entry = { id: fx.flight.id, from: rect(fx.flight.from), to: rect(fx.flight.to) };
        setFlights((f) => [...f, entry]);
        setTimeout(() => setFlights((f) => f.filter((x) => x.id !== entry.id)), 900);
      }),
    [],
  );
  return (
    <div className="pointer-events-none fixed inset-0 z-50" aria-hidden="true">
      {flights.map((f) => {
        const fx = f.from ? f.from.left + f.from.width * 0.25 : window.innerWidth / 2;
        const fy = f.from ? f.from.top + f.from.height / 2 : window.innerHeight - 80;
        const tx = f.to ? f.to.right - 100 : window.innerWidth / 2;
        const ty = f.to ? f.to.top + f.to.height / 2 : 120;
        const peak = Math.min(fy, ty) - 90;
        return (
          <motion.div
            key={f.id}
            className="absolute left-0 top-0 drop-shadow-[0_8px_16px_rgb(0_0_0/0.6)]"
            initial={{ x: fx - 18, y: fy - 18, scale: 0.6, rotate: -18 }}
            animate={{ x: [fx - 18, (fx + tx) / 2 - 18, tx - 18], y: [fy - 18, peak, ty - 18], scale: [0.6, 1.4, 1], rotate: [-18, 12, 0] }}
            transition={{ duration: 0.7, ease: 'easeInOut' }}
          >
            <Present size={36} />
          </motion.div>
        );
      })}
    </div>
  );
}

/** Big card when a gift you sent or received opens. */
export function UnwrapCard({ room }: { room: RoomView }) {
  const you = useGame((s) => s.you);
  const [card, setCard] = useState<{ flight: GiftFlight; mine: 'to' | 'from' } | null>(null);
  useEffect(
    () =>
      onFx((fx) => {
        if (fx.kind !== 'unwrap' || !you) return;
        if (fx.flight.to === you) setCard({ flight: fx.flight, mine: 'to' });
        else if (fx.flight.from === you) setCard({ flight: fx.flight, mine: 'from' });
        else return;
        setTimeout(() => setCard((c) => (c?.flight.id === fx.flight.id ? null : c)), 3200);
      }),
    [you],
  );
  const name = (id: string) => room.players.find((p) => p.id === id)?.name ?? 'Someone';
  const kind = card?.flight.kind;
  const Icon = kind ? GIFT_ICON[kind] : null;
  return (
    <AnimatePresence>
      {card && kind && Icon && (
        <motion.button
          key={card.flight.id}
          initial={{ opacity: 0, scale: 0.85, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: -12 }}
          transition={{ type: 'spring', stiffness: 420, damping: 28 }}
          className="fixed inset-x-4 top-[30%] z-[55] mx-auto block max-w-sm text-center"
          onClick={() => setCard(null)}
        >
          <div className={cn('panel noise rounded-3xl p-6 shadow-2xl shadow-black/70', kind === 'star' && 'glow-gold')}>
            <motion.div
              initial={{ scale: 0, rotate: -30 }}
              animate={{ scale: [0, 1.25, 1], rotate: 0 }}
              transition={{ duration: 0.4 }}
              className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-surface-2"
            >
              <Icon size={34} className={GIFT_TONE[kind]} strokeWidth={1.8} />
            </motion.div>
            <div className="label mt-4">{card.mine === 'to' ? copy.live.from(name(card.flight.from)) : copy.live.yourGiftTo(name(card.flight.to))}</div>
            <div className="mt-1 font-display text-2xl font-extrabold">{copy.gifts[kind].name}</div>
            <p className="mt-1.5 text-sm text-muted">{plainTickers(card.flight.text ?? '')}</p>
            {card.mine === 'from' && kind === 'star' && <p className="mt-2 text-sm font-semibold text-gold">{copy.live.backfired}</p>}
          </div>
        </motion.button>
      )}
    </AnimatePresence>
  );
}

/** Bottom dock: your sealed gift, or the wait for the next one. */
export function GiftDock({ me, now, room }: { me: PlayerView; now: number; room: RoomView }) {
  if (!me.gift) {
    const next = room.nextGiftAt;
    return (
      <div className="panel flex items-center gap-3 rounded-2xl px-4 py-3 text-sm text-muted">
        <Present size={26} muted />
        <span className="flex-1">
          {next ? (
            <>
              {copy.live.nextGift} <span className="num font-semibold text-foreground">{fmtClock(next - now)}</span>
            </>
          ) : (
            copy.live.noGifts
          )}
        </span>
      </div>
    );
  }
  const left = me.gift.expiresAt - now;
  return (
    <motion.div
      initial={{ y: 24, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.2 }}
      className="glow-brand flex items-center gap-3 rounded-2xl bg-surface-1 px-4 py-3"
    >
      <span className="animate-shake inline-block">
        <Present size={34} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{copy.live.giftTitle}</span>
        <span className="block text-xs text-muted">{copy.live.giftBody}</span>
      </span>
      <span className="num rounded-lg bg-brand-soft px-2 py-1 text-xs font-semibold text-brand">{copy.live.giftAuto(secs(left))}</span>
    </motion.div>
  );
}
