import { Check } from 'lucide-react';
import { motion } from 'motion/react';
import { TICKER_BY_SYMBOL } from '../../shared/tickers.ts';
import type { RoomView } from '../../shared/types.ts';
import { Avatar } from '../components/avatar.tsx';
import { Ring } from '../components/ring.tsx';
import { Sparkline } from '../components/sparkline.tsx';
import { Armband, TickerBadge, TickerName, TierTag } from '../components/stock.tsx';
import { TopBar } from '../components/top-bar.tsx';
import { copy } from '../lib/copy.ts';
import { secs } from '../lib/format.ts';
import { useServerNow } from '../lib/hooks.ts';
import { send } from '../lib/net.ts';
import { sfx } from '../lib/sound.ts';
import { useGame } from '../lib/store.ts';
import { cn } from '../lib/utils.ts';

export function Captain({ room }: { room: RoomView }) {
  const you = useGame((s) => s.you);
  const now = useServerNow(100);
  const me = room.players.find((p) => p.id === you);
  const left = (room.phaseEndsAt ?? now) - now;

  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar room={room} />
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5 px-4 pb-12 pt-6">
        <div className="flex items-center gap-4">
          <Ring progress={left / room.timings.captainMs} size={60} stroke={3.5}>
            <span className="num text-xl font-semibold">{secs(left)}</span>
          </Ring>
          <div>
            <h1 className="font-display text-2xl font-extrabold uppercase leading-tight">{me ? copy.captain.title : copy.captain.spectatorTitle}</h1>
            <p className="mt-0.5 text-sm text-muted">{copy.captain.body}</p>
          </div>
        </div>

        {me && (
          <div className="grid gap-2">
            {me.picks.map((sym, i) => {
              const t = TICKER_BY_SYMBOL[sym];
              const pre = room.preHistory[sym] ?? [];
              const isCap = me.captain === sym;
              return (
                <motion.button
                  key={sym}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.04, duration: 0.2 }}
                  onClick={() => {
                    sfx.pick();
                    send({ t: 'captain', ticker: sym });
                  }}
                  aria-pressed={isCap}
                  className={cn(
                    'relative flex items-center gap-3 rounded-2xl p-3.5 text-left transition-[background-color,box-shadow] duration-150 active:scale-[0.99]',
                    isCap ? 'glow-gold bg-gold/[0.07]' : 'panel hover:bg-surface-2',
                  )}
                >
                  <TickerBadge symbol={sym} size={42} />
                  <span className="min-w-0 flex-1">
                    <TickerName symbol={sym} />
                    <span className="mt-1 flex items-center gap-2">
                      <TierTag tier={t.tier} />
                      <span className="text-[11px] text-faint">{t.sector}</span>
                    </span>
                  </span>
                  <Sparkline points={pre} width={64} height={26} base={pre[0]} />
                  <span className="flex w-10 justify-end">
                    {isCap ? (
                      <motion.span initial={{ scale: 0, rotate: -60 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 460, damping: 18 }}>
                        <Armband size={32} />
                      </motion.span>
                    ) : (
                      <span className="size-8 rounded-full border-2 border-dashed border-hairline-strong" />
                    )}
                  </span>
                </motion.button>
              );
            })}
          </div>
        )}

        <section className="panel rounded-2xl p-4">
          <div className="label mb-3">{copy.captain.squads}</div>
          <div className="grid gap-2 sm:grid-cols-2">
            {room.players.map((p) => (
              <div key={p.id} className="flex items-center gap-2.5 rounded-xl bg-surface-2 p-2.5">
                <Avatar avatar={p.avatar} kind={p.kind} size={30} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{p.id === you ? copy.common.you : p.name}</div>
                  <div className="num flex flex-wrap gap-x-2 text-[11px] text-muted">
                    {p.picks.map((s) => (
                      <span key={s} className={p.captain === s ? 'font-semibold text-gold' : ''}>
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
                {p.captain ? (
                  <span className="flex items-center gap-1 text-[11px] text-foreground" title={copy.captain.chosen}>
                    <Check size={14} />
                  </span>
                ) : (
                  <span className="text-[11px] text-faint">{copy.captain.thinking}</span>
                )}
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
