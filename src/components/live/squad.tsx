import { useState } from 'react';
import { TICKER_BY_SYMBOL } from '../../../shared/tickers.ts';
import type { PlayerView, RoomView } from '../../../shared/types.ts';
import { copy } from '../../lib/copy.ts';
import { pct, toneClass } from '../../lib/format.ts';
import { send } from '../../lib/net.ts';
import { sfx } from '../../lib/sound.ts';
import { cn } from '../../lib/utils.ts';
import { Avatar } from '../avatar.tsx';
import { Num } from '../num.tsx';
import { Sparkline } from '../sparkline.tsx';
import { Armband, GIFT_ICON, GIFT_TONE, TickerBadge, TickerName } from '../stock.tsx';
import { Button } from '../ui/button.tsx';
import { Sheet } from '../ui/sheet.tsx';

export function MySquad({ room, me, history }: { room: RoomView; me: PlayerView; history: Record<string, number[]> }) {
  const [moveTo, setMoveTo] = useState<string | null>(null);
  const star = me.effects.some((e) => e.kind === 'star');
  const picks = me.picks.slice().sort((a, b) => (a === me.captain ? -1 : b === me.captain ? 1 : 0));
  return (
    <div>
      <div className="panel overflow-hidden rounded-2xl">
        {picks.map((sym) => {
          const change = pct(room.prices[sym] ?? 100);
          const pts = me.pickScores[sym] ?? 0;
          const isCap = me.captain === sym;
          const effect = me.effects.find((e) => e.ticker === sym);
          const EffectIcon = effect ? GIFT_ICON[effect.kind] : null;
          const canSwitch = !me.captainSwitched && !isCap;
          return (
            <button
              key={sym}
              onClick={() => canSwitch && setMoveTo(sym)}
              disabled={!canSwitch}
              className={cn(
                'flex w-full items-center gap-3 border-b border-hairline px-3 py-2.5 text-left transition-colors last:border-b-0 disabled:cursor-default',
                isCap ? 'bg-gold/[0.06]' : canSwitch && 'hover:bg-surface-2',
              )}
            >
              <span className="relative">
                <TickerBadge symbol={sym} size={34} />
                {isCap && (
                  <span className="absolute -right-1.5 -top-1.5">
                    <Armband size={16} x3={star} />
                  </span>
                )}
              </span>
              <span className="flex min-w-0 flex-1 items-center gap-1.5">
                <TickerName symbol={sym} />
                {EffectIcon && effect && (
                  <span className={GIFT_TONE[effect.kind]} title={copy.gifts[effect.kind].name}>
                    <EffectIcon size={13} strokeWidth={2.2} />
                  </span>
                )}
              </span>
              <Sparkline points={history[sym] ?? [100]} width={52} height={22} base={100} />
              <span className="w-[72px] text-right">
                <Num value={change} className={cn('block text-[11px]', toneClass(change))} signed suffix="%" format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} flash={false} />
                <Num value={pts} className={cn('block text-sm font-semibold', toneClass(pts))} signed format={{ maximumFractionDigits: 0 }} />
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 flex justify-between gap-2 px-1 text-[11px] text-faint">
        <span>{me.captainSwitched ? copy.live.captainUsed : copy.live.captainHint}</span>
        <span className="num shrink-0">{copy.live.scoring}</span>
      </p>

      <Sheet
        open={moveTo !== null}
        onOpenChange={(o) => !o && setMoveTo(null)}
        title={copy.live.moveTitle}
        description={copy.live.moveBody}
      >
        {moveTo && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3 rounded-xl bg-surface-2 p-3">
              <TickerBadge symbol={moveTo} size={40} />
              <TickerName symbol={moveTo} className="flex-1" />
              <Armband size={26} />
            </div>
            <Button
              variant="gold"
              size="lg"
              onClick={() => {
                sfx.pick();
                send({ t: 'captain', ticker: moveTo });
                setMoveTo(null);
              }}
            >
              {copy.live.moveCta} {TICKER_BY_SYMBOL[moveTo]?.symbol}
            </Button>
          </div>
        )}
      </Sheet>
    </div>
  );
}

/** Spectator view: every squad with live points. */
export function AllSquads({ room }: { room: RoomView }) {
  const ranked = room.players.slice().sort((a, b) => b.score - a.score);
  return (
    <div className="flex flex-col gap-2">
      {ranked.map((p) => (
        <div key={p.id} className="panel rounded-2xl p-3">
          <div className="mb-2 flex items-center gap-2">
            <Avatar avatar={p.avatar} kind={p.kind} size={24} />
            <span className="flex-1 truncate text-sm font-semibold">{p.name}</span>
            <Num value={p.score} className={cn('text-sm font-semibold', toneClass(p.score))} signed format={{ maximumFractionDigits: 0 }} />
          </div>
          <div className="grid grid-cols-5 gap-1">
            {p.picks.map((sym) => {
              const pts = p.pickScores[sym] ?? 0;
              return (
                <div key={sym} className={cn('rounded-lg px-1 py-1.5 text-center', p.captain === sym ? 'bg-gold/10 shadow-[inset_0_0_0_1px_rgb(245_196_81/0.5)]' : 'bg-surface-2')}>
                  <div className="num text-[10px] font-semibold">{sym}</div>
                  <div className={cn('num text-[10px]', toneClass(pts))}>
                    {pts > 0 ? '+' : ''}
                    {pts}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
