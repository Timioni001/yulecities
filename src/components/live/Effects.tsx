// Shared cursor sparkles and flying snowballs. Both turn off for reduced motion.
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { toast } from 'sonner';
import { copy } from '../../lib/copy.ts';
import { useReducedMotion } from '../../lib/hooks.ts';
import { onRoomEvent, room, useRoom } from '../../lib/net.ts';
import { blip } from '../../retro/sound.ts';

interface Spark {
  k: number;
  x: number;
  y: number;
  hue: number;
}

let seq = 0;

export function Sparkles({ target }: { target: RefObject<HTMLElement | null> }) {
  const reduced = useReducedMotion();
  const [sparks, setSparks] = useState<Spark[]>([]);
  const last = useRef(0);

  useEffect(() => {
    if (reduced) return;
    const add = (x: number, y: number, hue: number) => {
      const k = ++seq;
      setSparks((s) => [...s.slice(-40), { k, x, y, hue }]);
      setTimeout(() => setSparks((s) => s.filter((p) => p.k !== k)), 900);
    };
    const el = target.current;
    const move = (e: PointerEvent) => {
      if (!el) return;
      const t = performance.now();
      if (t - last.current < 90) return;
      last.current = t;
      const r = el.getBoundingClientRect();
      const fx = (e.clientX - r.left) / r.width;
      const y = e.clientY - r.top;
      add(fx, y, 48);
      room.sparkle(fx, y);
    };
    el?.addEventListener('pointermove', move);
    const off = onRoomEvent((m) => {
      if (m.t === 'sparkle') add(m.x, m.y, (parseInt(m.id, 36) % 360) || 190);
    });
    return () => {
      el?.removeEventListener('pointermove', move);
      off();
    };
  }, [reduced, target]);

  if (reduced) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden" aria-hidden="true">
      {sparks.map((s) => (
        <motion.span
          key={s.k}
          className="absolute block"
          style={{ left: `${s.x * 100}%`, top: s.y, width: 10, height: 10, marginLeft: -5, marginTop: -5, color: `hsl(${s.hue} 100% 70%)` }}
          initial={{ opacity: 1, scale: 1, rotate: 0 }}
          animate={{ opacity: 0, scale: 0.2, rotate: 90, y: 18 }}
          transition={{ duration: 0.85, ease: 'easeOut' }}
        >
          <svg viewBox="0 0 10 10" width="10" height="10" shapeRendering="crispEdges">
            <path d="M4 0h2v4h4v2H6v4H4V6H0V4h4z" fill="currentColor" />
          </svg>
        </motion.span>
      ))}
    </div>
  );
}

interface Ball {
  k: number;
  from: DOMRect | null;
  to: DOMRect;
}

export function Snowballs() {
  const reduced = useReducedMotion();
  const [balls, setBalls] = useState<Ball[]>([]);
  useEffect(
    () =>
      onRoomEvent((m) => {
        if (m.t !== 'snowball') return;
        const { you, visitors } = useRoom.getState();
        const target = visitors.find((v) => v.id === m.to);
        if (m.to === you) {
          toast(copy.room.hitBy(m.fromName), { icon: '❄' });
          blip(440);
        } else if (m.from === you && target) toast(copy.room.youHit(target.name), { icon: '❄' });
        const toEl = document.querySelector(`[data-visitor="${m.to}"]`);
        const fromEl = document.querySelector(`[data-visitor="${m.from}"]`);
        if (!toEl) return;
        toEl.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-4px) rotate(-3deg)' }, { transform: 'translateX(4px) rotate(3deg)' }, { transform: 'none' }], { duration: 320, delay: reduced ? 0 : 450 });
        if (reduced) return;
        const k = ++seq;
        setBalls((b) => [...b, { k, from: fromEl?.getBoundingClientRect() ?? null, to: toEl.getBoundingClientRect() }]);
        setTimeout(() => setBalls((b) => b.filter((x) => x.k !== k)), 900);
      }),
    [reduced],
  );
  return (
    <div className="pointer-events-none fixed inset-0 z-[60]" aria-hidden="true">
      <AnimatePresence>
        {balls.map((b) => {
          const tx = b.to.left + b.to.width / 2;
          const ty = b.to.top + b.to.height / 2;
          const fx = b.from ? b.from.left + b.from.width / 2 : tx;
          const fy = b.from ? b.from.top + b.from.height / 2 : window.innerHeight;
          return (
            <motion.span
              key={b.k}
              className="absolute block size-4 rounded-full bg-white shadow-[0_0_0_2px_#cfe8ff,0_4px_10px_rgb(0_0_0/0.4)]"
              style={{ left: -8, top: -8 }}
              initial={{ x: fx, y: fy, scale: 0.6 }}
              animate={{ x: [fx, (fx + tx) / 2, tx], y: [fy, Math.min(fy, ty) - 80, ty], scale: [0.6, 1.2, 1] }}
              exit={{ scale: 2.4, opacity: 0 }}
              transition={{ duration: 0.45, ease: 'easeOut' }}
            />
          );
        })}
      </AnimatePresence>
    </div>
  );
}
