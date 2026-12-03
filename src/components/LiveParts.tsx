import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { TICKERS, TICKER_BY_SYMBOL } from '../../shared/tickers.ts';
import type { FeedItem, GiftFlight, GiftKind, PlayerView, RoomView } from '../../shared/types.ts';
import { fmtClock, fmtPct, toneClass } from '../lib/format.ts';
import { send } from '../lib/net.ts';
import { sfx } from '../lib/sound.ts';
import { onFx, useGame } from '../lib/store.ts';
import { Avatar } from './Avatar.tsx';
import { Num } from './Num.tsx';
import { Ring } from './Ring.tsx';
import { Sparkline } from './Sparkline.tsx';
import { Armband, StockChip } from './Stock.tsx';

export const GIFT_META: Record<GiftKind, { emoji: string; name: string; color: string }> = {
  coal: { emoji: '🪨', name: 'Lump of Coal', color: '#94a3b8' },
  globe: { emoji: '🔮', name: 'Snow Globe', color: '#8fd3ff' },
  star: { emoji: '🌟', name: 'Golden Star', color: '#ffc94a' },
  rush: { emoji: '🦌', name: 'Reindeer Rush', color: '#ff9f43' },
  fruitcake: { emoji: '🍰', name: 'Fruitcake', color: '#c084fc' },
};

const EFFECT_ICON: Record<GiftKind, string> = { coal: '🪨', globe: '❄️', star: '🌟', rush: '🦌', fruitcake: '🍰' };

/** A wrapped present, drawn in SVG so it is ours. */
export function Present({ size = 28, color = '#ff3b4e' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <rect x="5" y="15" width="30" height="21" rx="3" fill={color} />
      <rect x="3" y="10" width="34" height="8" rx="2" fill={color} />
      <rect x="3" y="10" width="34" height="8" rx="2" fill="rgb(255 255 255 / 0.15)" />
      <rect x="17" y="10" width="6" height="26" fill="#ffc94a" />
      <path d="M20 10 C14 2 6 6 12 10 Z" fill="#ffc94a" />
      <path d="M20 10 C26 2 34 6 28 10 Z" fill="#ffc94a" />
      <circle cx="20" cy="10" r="2.5" fill="#e0a520" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Leaderboard

export function Leaderboard({
  room,
  you,
  canGift,
  now,
}: {
  room: RoomView;
  you: string | null;
  canGift: boolean;
  now: number;
}) {
  const ranked = room.players.slice().sort((a, b) => b.score - a.score);
  return (
    <ol className="flex flex-col gap-1.5" aria-label="Leaderboard">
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
  const incoming = room.flights.filter((f) => f.to === p.id && !f.kind);
  const opened = room.flights.filter((f) => f.to === p.id && f.kind && now - f.unwrapAt < 4500);
  const star = p.effects.some((e) => e.kind === 'star');
  const isYou = p.id === you;
  const medal = rank === 1 ? 'text-gold' : rank === 2 ? 'text-[#cfd8e8]' : rank === 3 ? 'text-[#e0a77a]' : 'text-ink-faint';
  const Body = canGift ? motion.button : motion.div;
  return (
    <motion.li layout transition={{ type: 'spring', stiffness: 500, damping: 38 }} id={`lb-row-${p.id}`} className="relative">
      <Body
        {...(canGift
          ? {
              onClick: () => {
                sfx.whoosh();
                send({ t: 'gift', to: p.id });
              },
              'aria-label': `Send your gift to ${p.name}`,
            }
          : {})}
        className={`relative flex w-full items-center gap-2.5 overflow-hidden rounded-2xl border px-3 py-2.5 text-left transition ${
          isYou ? 'border-frost/50 bg-frost/8' : p.kind === 'krampus' ? 'border-krampus/40 bg-krampus/8' : 'border-line bg-panel/80'
        } ${canGift ? 'ring-2 ring-gold/70 hover:bg-gold/10 active:scale-[0.99]' : ''}`}
      >
        <span className={`num w-5 text-center text-sm font-extrabold ${medal}`}>{rank}</span>
        <Avatar avatar={p.avatar} kind={p.kind} size={36} />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-sm font-bold">{isYou ? `${p.name} (you)` : p.name}</span>
            {p.gift && <span title="Holding a sealed gift" className="text-xs">🎁</span>}
            {p.effects.map((e, i) => (
              <span key={`${e.kind}-${i}`} title={GIFT_META[e.kind].name} className="text-xs">
                {EFFECT_ICON[e.kind]}
              </span>
            ))}
          </span>
          <span className="flex items-center gap-1 text-[11px] text-ink-dim">
            {p.captain && (
              <>
                <Armband size={14} x3={star} />
                <span className="num">${p.captain}</span>
              </>
            )}
            {!p.connected && p.kind === 'human' && <span className="text-ink-faint">· away</span>}
          </span>
        </span>
        <span className="text-right">
          <Num value={p.score} className={`text-base font-extrabold ${toneClass(p.score)}`} signed format={{ maximumFractionDigits: 0 }} />
          <span className="block text-[10px] text-ink-faint">pts</span>
        </span>
        {canGift && <span className="ml-1 rounded-lg bg-gold px-2 py-1 text-[11px] font-extrabold text-night">Gift</span>}
      </Body>

      {/* Incoming sealed gift: shakes until it unwraps */}
      <AnimatePresence>
        {incoming.map((f) => (
          <motion.div
            key={f.id}
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 1.8, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="pointer-events-none absolute -top-2 right-16 z-10"
          >
            <Ring progress={(f.unwrapAt - now) / room.timings.unwrapMs} size={40} stroke={2.5} color="var(--color-gold)">
              <span className="animate-shake inline-block">
                <Present size={26} />
              </span>
            </Ring>
          </motion.div>
        ))}
      </AnimatePresence>

      {/* Unwrapped: show what it was */}
      <AnimatePresence>
        {opened.map((f) => (
          <motion.div
            key={`open-${f.id}`}
            initial={{ y: 10, opacity: 0, scale: 0.7 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ type: 'spring', stiffness: 400, damping: 20 }}
            className="pointer-events-none absolute -bottom-3 left-12 right-2 z-10 flex justify-center"
          >
            <span
              className="max-w-full truncate rounded-full px-3 py-1 text-[11px] font-bold text-night shadow-lg"
              style={{ background: GIFT_META[f.kind!].color }}
            >
              {GIFT_META[f.kind!].emoji} {GIFT_META[f.kind!].name}
              {f.ticker ? ` · $${f.ticker}` : ''}
            </span>
          </motion.div>
        ))}
      </AnimatePresence>
    </motion.li>
  );
}

// ---------------------------------------------------------------------------
// Gift flights: a box flies from sender to receiver.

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
        const fx = f.from ? f.from.left + f.from.width * 0.2 : window.innerWidth / 2;
        const fy = f.from ? f.from.top + f.from.height / 2 : window.innerHeight - 80;
        const tx = f.to ? f.to.right - 84 : window.innerWidth / 2;
        const ty = f.to ? f.to.top + 4 : 120;
        const peak = Math.min(fy, ty) - 90;
        return (
          <motion.div
            key={f.id}
            className="absolute left-0 top-0"
            initial={{ x: fx - 20, y: fy - 20, scale: 0.6, rotate: -20 }}
            animate={{ x: [fx - 20, (fx + tx) / 2 - 20, tx - 20], y: [fy - 20, peak, ty - 20], scale: [0.6, 1.5, 1], rotate: [-20, 15, 0] }}
            transition={{ duration: 0.75, ease: 'easeInOut' }}
          >
            <Present size={40} />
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
  return (
    <AnimatePresence>
      {card && card.flight.kind && (
        <motion.div
          key={card.flight.id}
          initial={{ opacity: 0, scale: 0.6, y: 30 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: -20 }}
          transition={{ type: 'spring', stiffness: 360, damping: 22 }}
          className="fixed inset-x-4 top-1/3 z-[55] mx-auto max-w-sm"
          onClick={() => setCard(null)}
        >
          <div
            className="rounded-3xl border p-5 text-center shadow-2xl"
            style={{
              background: 'linear-gradient(180deg, #1c2c55, #0f1a35)',
              borderColor: GIFT_META[card.flight.kind].color,
              boxShadow: `0 20px 60px -10px ${GIFT_META[card.flight.kind].color}66`,
            }}
          >
            <motion.div
              initial={{ scale: 0, rotate: -40 }}
              animate={{ scale: [0, 1.4, 1], rotate: 0 }}
              transition={{ duration: 0.5 }}
              className="text-6xl"
            >
              {GIFT_META[card.flight.kind].emoji}
            </motion.div>
            <div className="label mt-2">
              {card.mine === 'to' ? `From ${name(card.flight.from)}` : `Your gift to ${name(card.flight.to)}`}
            </div>
            <div className="mt-1 text-2xl font-extrabold" style={{ color: GIFT_META[card.flight.kind].color }}>
              {GIFT_META[card.flight.kind].name}
            </div>
            <p className="mt-1 text-sm text-ink-dim">{card.flight.text}</p>
            {card.mine === 'from' && card.flight.kind === 'star' && <p className="mt-2 text-sm font-bold text-gold">Oops. That one backfired.</p>}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ---------------------------------------------------------------------------
// Your squad

export function MySquad({ room, me, history }: { room: RoomView; me: PlayerView; history: Record<string, number[]> }) {
  const [open, setOpen] = useState<string | null>(null);
  const star = me.effects.some((e) => e.kind === 'star');
  return (
    <div className="flex flex-col gap-1.5">
      {me.picks.map((sym) => {
        const t = TICKER_BY_SYMBOL[sym];
        const price = room.prices[sym] ?? 100;
        const change = (price / 100 - 1) * 100;
        const pts = me.pickScores[sym] ?? 0;
        const isCap = me.captain === sym;
        const effect = me.effects.find((e) => e.ticker === sym);
        const canSwitch = !me.captainSwitched && !isCap;
        return (
          <div key={sym} className={`overflow-hidden rounded-2xl border ${isCap ? 'border-gold/60 bg-gold/8' : 'border-line bg-panel/80'}`}>
            <button
              onClick={() => canSwitch && setOpen(open === sym ? null : sym)}
              className={`flex w-full items-center gap-2.5 px-3 py-2.5 text-left ${canSwitch ? '' : 'cursor-default'}`}
            >
              <span className="text-2xl">{t.emoji}</span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5">
                  <span className="num text-sm font-bold">${sym}</span>
                  {isCap && <Armband size={16} x3={star} />}
                  {effect && <span className="text-xs">{EFFECT_ICON[effect.kind]}</span>}
                </span>
                <span className="block truncate text-[11px] text-ink-dim">{t.name}</span>
              </span>
              <Sparkline points={history[sym] ?? [100]} width={56} height={24} base={100} />
              <span className="w-20 text-right">
                <Num value={change} className={`block text-xs font-bold ${toneClass(change)}`} signed suffix="%" format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} flash={false} />
                <Num value={pts} className={`block text-sm font-extrabold ${toneClass(pts)}`} signed format={{ maximumFractionDigits: 0 }} />
              </span>
            </button>
            <AnimatePresence>
              {open === sym && (
                <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden">
                  <div className="flex items-center gap-2 border-t border-line px-3 py-2">
                    <span className="flex-1 text-xs text-ink-dim">Move the armband here? One switch per match. It counts from now on.</span>
                    <button
                      onClick={() => {
                        sfx.pick();
                        send({ t: 'captain', ticker: sym });
                        setOpen(null);
                      }}
                      className="rounded-lg bg-gold px-3 py-1.5 text-xs font-extrabold text-night"
                    >
                      Make captain
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
      <p className="px-1 text-[11px] text-ink-faint">
        {me.captainSwitched ? 'Captain switch used.' : 'Tap a pick to move the armband (once).'} 1% = 100 pts.
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Market heatmap

export function MarketBoard({ room, mine }: { room: RoomView; mine: Set<string> }) {
  return (
    <div className="grid grid-cols-4 gap-1 sm:grid-cols-6">
      {TICKERS.map((t) => {
        const change = ((room.prices[t.symbol] ?? 100) / 100 - 1) * 100;
        const a = Math.min(1, Math.abs(change) / 8);
        const bg = change >= 0 ? `rgb(47 208 122 / ${0.08 + a * 0.45})` : `rgb(255 77 94 / ${0.08 + a * 0.45})`;
        return (
          <div
            key={t.symbol}
            className={`rounded-lg px-1.5 py-1.5 text-center transition-colors duration-500 ${mine.has(t.symbol) ? 'ring-1 ring-frost' : ''}`}
            style={{ background: bg }}
          >
            <div className="num text-[11px] font-bold">${t.symbol}</div>
            <div className="num text-[11px] text-ink/90">{fmtPct(change, 1)}</div>
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Feed

const TONE: Record<FeedItem['tone'], string> = {
  good: 'text-gain',
  bad: 'text-loss',
  neutral: 'text-ink-dim',
  krampus: 'text-[#ff8a96]',
  gold: 'text-gold',
};

export function Feed({ items, limit = 12 }: { items: FeedItem[]; limit?: number }) {
  const list = items.slice(-limit).reverse();
  return (
    <ul className="flex flex-col gap-1">
      <AnimatePresence initial={false}>
        {list.map((f) => (
          <motion.li
            key={f.id}
            layout
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            className={`rounded-lg px-2.5 py-1.5 text-xs leading-snug ${f.type === 'taunt' ? 'bg-krampus/15 italic' : 'bg-panel/50'} ${TONE[f.tone]}`}
          >
            {f.type === 'taunt' ? <span className="not-italic">😈 </span> : null}
            {f.type === 'taunt' ? `“${f.text}”` : f.text}
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}

// ---------------------------------------------------------------------------
// Gift sack

export function GiftSack({ me, now, room }: { me: PlayerView; now: number; room: RoomView }) {
  if (!me.gift) {
    const next = room.nextGiftAt;
    return (
      <div className="flex items-center gap-3 rounded-2xl bg-panel/90 px-4 py-3 text-sm text-ink-dim">
        <span className="opacity-60">
          <Present size={28} color="#3a4a75" />
        </span>
        <span className="flex-1">{next ? <>Next gift in <span className="num font-bold text-ink">{fmtClock(next - now)}</span></> : 'No more gifts this match'}</span>
      </div>
    );
  }
  const left = me.gift.expiresAt - now;
  return (
    <motion.div
      initial={{ y: 30, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className="flex items-center gap-3 rounded-2xl border border-gold/60 bg-gradient-to-r from-gold/20 to-candy/10 px-4 py-3"
    >
      <span className="animate-shake inline-block">
        <Present size={36} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-extrabold text-gold">You have a sealed gift</span>
        <span className="block text-xs text-ink-dim">
          Tap a rival to send it. Nobody knows what&apos;s inside. Auto-sends in <span className="num font-bold text-ink">{Math.max(0, Math.ceil(left / 1000))}s</span>
        </span>
      </span>
    </motion.div>
  );
}

// ---------------------------------------------------------------------------
// Cheers

export function CheerLayer() {
  const [items, setItems] = useState<{ id: number; emoji: string; x: number; name: string }[]>([]);
  useEffect(() => {
    let seq = 0;
    return onFx((fx) => {
      if (fx.kind !== 'cheer') return;
      const id = ++seq;
      setItems((list) => [...list.slice(-20), { id, emoji: fx.emoji, x: 10 + Math.random() * 80, name: fx.name }]);
      setTimeout(() => setItems((list) => list.filter((i) => i.id !== id)), 2700);
    });
  }, []);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-40 h-0" aria-hidden="true">
      {items.map((i) => (
        <span key={i.id} className="animate-float-up absolute flex flex-col items-center" style={{ left: `${i.x}%` }}>
          <span className="text-4xl">{i.emoji}</span>
          <span className="rounded-full bg-night/70 px-1.5 text-[10px] text-ink-dim">{i.name}</span>
        </span>
      ))}
    </div>
  );
}

/** Spectator view: every squad with live points. */
export function AllSquads({ room }: { room: RoomView }) {
  const ranked = room.players.slice().sort((a, b) => b.score - a.score);
  return (
    <div className="flex flex-col gap-2">
      {ranked.map((p) => (
        <div key={p.id} className="rounded-2xl border border-line bg-panel/80 p-3">
          <div className="mb-2 flex items-center gap-2">
            <Avatar avatar={p.avatar} kind={p.kind} size={24} />
            <span className="flex-1 truncate text-sm font-bold">{p.name}</span>
            <span className={`num text-sm font-extrabold ${toneClass(p.score)}`}>{p.score > 0 ? '+' : ''}{p.score}</span>
          </div>
          <div className="grid grid-cols-5 gap-1">
            {p.picks.map((sym) => {
              const pts = p.pickScores[sym] ?? 0;
              return (
                <div key={sym} className={`rounded-lg px-1 py-1 text-center ${p.captain === sym ? 'bg-gold/15 ring-1 ring-gold/60' : 'bg-panel-2'}`}>
                  <div className="text-sm leading-none">{TICKER_BY_SYMBOL[sym].emoji}</div>
                  <div className="num mt-0.5 text-[10px] font-bold">{sym}</div>
                  <div className={`num text-[10px] ${toneClass(pts)}`}>{pts > 0 ? '+' : ''}{pts}</div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

export function KrampusBubble({ room }: { room: RoomView }) {
  const k = room.players.find((p) => p.kind === 'krampus');
  if (!k || !room.krampusTaunt) return null;
  return (
    <div className="flex items-start gap-2.5">
      <Avatar avatar={k.avatar} kind="krampus" size={40} />
      <AnimatePresence mode="wait">
        <motion.div
          key={room.krampusTaunt.at}
          initial={{ opacity: 0, scale: 0.9, x: -6 }}
          animate={{ opacity: 1, scale: 1, x: 0 }}
          exit={{ opacity: 0 }}
          className="rounded-2xl rounded-tl-sm bg-krampus/20 px-3 py-2 text-sm italic text-ink"
        >
          “{room.krampusTaunt.text}”
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export { StockChip };
