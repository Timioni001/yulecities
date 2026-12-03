import { motion } from 'motion/react';
import { TICKER_BY_SYMBOL } from '../../shared/tickers.ts';
import type { RoomView } from '../../shared/types.ts';
import { Avatar } from '../components/Avatar.tsx';
import { Ring } from '../components/Ring.tsx';
import { Sparkline } from '../components/Sparkline.tsx';
import { Armband, StockChip, TierTag } from '../components/Stock.tsx';
import { TopBar } from '../components/TopBar.tsx';
import { useServerNow } from '../lib/hooks.ts';
import { send } from '../lib/net.ts';
import { sfx } from '../lib/sound.ts';
import { useGame } from '../lib/store.ts';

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
          <Ring progress={left / room.timings.captainMs} size={64} stroke={4} color="var(--color-gold)">
            <span className="num text-xl font-extrabold">{Math.max(0, Math.ceil(left / 1000))}</span>
          </Ring>
          <div>
            <h1 className="text-2xl font-extrabold leading-tight">{me ? 'Crown your captain' : 'Captains are being crowned'}</h1>
            <p className="text-sm text-ink-dim">
              The antler armband doubles that stock&apos;s score. Pick the one you trust most to rally.
            </p>
          </div>
        </div>

        {me ? (
          <div className="grid gap-2">
            {me.picks.map((sym, i) => {
              const t = TICKER_BY_SYMBOL[sym];
              const pre = room.preHistory[sym] ?? [];
              const isCap = me.captain === sym;
              return (
                <motion.button
                  key={sym}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  onClick={() => {
                    sfx.pick();
                    send({ t: 'captain', ticker: sym });
                  }}
                  className={`relative flex items-center gap-3 rounded-2xl border p-4 text-left transition active:scale-[0.99] ${
                    isCap ? 'border-gold bg-gold/12 shadow-[0_0_30px_-8px_rgb(255_201_74_/_0.6)]' : 'border-line-strong bg-panel hover:bg-panel-2'
                  }`}
                >
                  <span className="text-3xl">{t.emoji}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <StockChip symbol={sym} />
                      <TierTag tier={t.tier} />
                    </span>
                    <span className="block truncate text-xs text-ink-dim">
                      {t.name} · {t.sector}
                    </span>
                  </span>
                  <Sparkline points={pre} width={70} height={28} base={pre[0]} />
                  <span className="flex w-10 justify-end">
                    {isCap ? (
                      <motion.span initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 400, damping: 14 }}>
                        <Armband size={34} />
                      </motion.span>
                    ) : (
                      <span className="size-8 rounded-full border-2 border-dashed border-line-strong" />
                    )}
                  </span>
                </motion.button>
              );
            })}
          </div>
        ) : null}

        <section className="glass rounded-2xl p-4">
          <div className="label mb-3">Squads</div>
          <div className="grid gap-2 sm:grid-cols-2">
            {room.players.map((p) => (
              <div key={p.id} className="flex items-center gap-2 rounded-xl bg-panel/60 p-2">
                <Avatar avatar={p.avatar} kind={p.kind} size={30} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-bold">{p.id === you ? 'You' : p.name}</div>
                  <div className="flex flex-wrap gap-x-2 text-[11px] text-ink-dim">
                    {p.picks.map((s) => (
                      <span key={s} className={p.captain === s ? 'font-bold text-gold' : ''}>
                        ${s}
                      </span>
                    ))}
                  </div>
                </div>
                {p.captain ? <span className="text-xs text-gain">✓</span> : <span className="text-xs text-ink-faint">…</span>}
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
