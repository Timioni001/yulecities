import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { CHEERS, type FeedItem, type RoomView } from '../../../shared/types.ts';
import { copy } from '../../lib/copy.ts';
import { plainTickers } from '../../lib/format.ts';
import { send } from '../../lib/net.ts';
import { onFx } from '../../lib/store.ts';
import { cn } from '../../lib/utils.ts';
import { Avatar } from '../avatar.tsx';

const MARK: Record<FeedItem['tone'], string> = {
  good: 'bg-bull',
  bad: 'bg-bear',
  gold: 'bg-gold',
  neutral: 'bg-surface-3',
  krampus: 'bg-foreground',
};

/** The match feed: newest first, one line each. */
export function Feed({ items, limit = 12 }: { items: FeedItem[]; limit?: number }) {
  const list = items.slice(-limit).reverse();
  if (list.length === 0) return <p className="panel rounded-2xl px-3 py-4 text-center text-xs text-muted">Quiet so far.</p>;
  return (
    <ul className="panel flex flex-col overflow-hidden rounded-2xl">
      <AnimatePresence initial={false}>
        {list.map((f) => (
          <motion.li
            key={f.id}
            layout
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="flex gap-2.5 border-b border-hairline px-3 py-2 text-xs leading-snug last:border-b-0"
          >
            <span className={cn('mt-[5px] size-1.5 shrink-0 rounded-full', MARK[f.tone])} aria-hidden="true" />
            <span className={cn(f.type === 'taunt' ? 'italic text-foreground' : 'text-foreground/85')}>
              {plainTickers(f.type === 'taunt' ? `The Krampus: “${f.text}”` : f.text)}
            </span>
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}

/** The Krampus's latest line. */
export function KrampusLine({ room }: { room: RoomView }) {
  const k = room.players.find((p) => p.kind === 'krampus');
  if (!k || !room.krampusTaunt) return null;
  return (
    <div className="flex items-start gap-2.5">
      <Avatar avatar={k.avatar} kind="krampus" size={36} />
      <AnimatePresence mode="wait">
        <motion.div
          key={room.krampusTaunt.at}
          initial={{ opacity: 0, x: -6 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="panel rounded-2xl rounded-tl-sm px-3 py-2 text-sm italic"
        >
          “{plainTickers(room.krampusTaunt.text)}”
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/** Floating cheers from spectators. */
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
          <span className="rounded-full bg-black/70 px-1.5 text-[10px] text-muted">{i.name}</span>
        </span>
      ))}
    </div>
  );
}

export function CheerBar() {
  return (
    <div className="flex items-center justify-between gap-1">
      {CHEERS.map((e) => (
        <button
          key={e}
          onClick={() => send({ t: 'cheer', emoji: e })}
          className="flex size-11 items-center justify-center rounded-xl bg-surface-2 text-2xl transition active:scale-90"
          aria-label={copy.live.cheer(e)}
        >
          {e}
        </button>
      ))}
    </div>
  );
}
