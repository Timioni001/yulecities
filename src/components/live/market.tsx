import { AnimatePresence, motion } from 'motion/react';
import { TICKERS } from '../../../shared/tickers.ts';
import type { EventKind, MarketEventView, RoomView } from '../../../shared/types.ts';
import { copy } from '../../lib/copy.ts';
import { fmtPct, pct, secs } from '../../lib/format.ts';
import { cn } from '../../lib/utils.ts';
import { EVENT_ICON } from '../stock.tsx';

/** All 24 stocks as a heatmap. Green and red strength follow the move. */
export function MarketBoard({ room, mine }: { room: RoomView; mine: Set<string> }) {
  return (
    <div className="grid grid-cols-4 gap-1 sm:grid-cols-6">
      {TICKERS.map((t) => {
        const change = pct(room.prices[t.symbol] ?? 100);
        const a = Math.min(1, Math.abs(change) / 8);
        const bg =
          Math.abs(change) < 0.05
            ? 'var(--surface-2)'
            : change > 0
              ? `rgb(22 199 132 / ${0.08 + a * 0.5})`
              : `rgb(234 57 67 / ${0.08 + a * 0.5})`;
        return (
          <div
            key={t.symbol}
            className={cn('rounded-lg px-1.5 py-2 text-center transition-colors duration-500', mine.has(t.symbol) && 'shadow-[inset_0_0_0_1.5px_rgb(255_255_255/0.85)]')}
            style={{ background: bg }}
            title={t.name}
          >
            <div className="num text-[11px] font-semibold">{t.symbol}</div>
            <div className="num text-[11px] text-foreground/80">{fmtPct(change, 1)}</div>
          </div>
        );
      })}
    </div>
  );
}

/** The event's direction, so its icon carries the right market colour. */
const EVENT_TONE: Record<EventKind, string> = {
  rally: 'text-bull',
  crash: 'text-bear',
  strike: 'text-bear',
  cocoa: 'text-bull',
  frenzy: 'text-foreground',
  silent: 'text-muted',
};

export function EventBanner({ event, now }: { event: MarketEventView | undefined; now: number }) {
  return (
    <AnimatePresence>
      {event && event.endsAt > now - 400 && (
        <motion.div
          key={event.id}
          initial={{ y: -48, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -24, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 460, damping: 32 }}
          className="mx-auto max-w-7xl px-4 pt-2"
        >
          <div className="panel relative overflow-hidden rounded-2xl px-3 py-2.5 shadow-xl shadow-black/60">
            <div className="flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface-2">
                {(() => {
                  const Icon = EVENT_ICON[event.kind];
                  return <Icon size={20} className={EVENT_TONE[event.kind]} strokeWidth={2.2} />;
                })()}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="label !text-[10px]">{copy.events[event.kind]}</span>
                </div>
                <div className="truncate font-display text-[15px] font-extrabold leading-tight">{event.title}</div>
                <div className="truncate text-xs text-muted">{event.blurb}</div>
              </div>
              <span className="num text-sm font-semibold text-brand">{secs(event.endsAt - now)}s</span>
            </div>
            <div className="absolute inset-x-0 bottom-0 h-[2px] bg-surface-3">
              <div
                className="h-full bg-brand transition-[width] duration-200 ease-linear"
                style={{ width: `${Math.max(0, Math.min(100, ((event.endsAt - now) / Math.max(1, event.endsAt - event.startedAt)) * 100))}%` }}
              />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
