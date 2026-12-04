// A number that rolls to its new value. Every changing number uses it.
import { animate, useMotionValue, useTransform, motion } from 'motion/react';
import { useEffect } from 'react';
import { useReducedMotion } from '../lib/hooks.ts';

export function Num({ value, className }: { value: number; className?: string }) {
  const reduced = useReducedMotion();
  const mv = useMotionValue(value);
  const text = useTransform(mv, (v) => Math.round(v).toLocaleString('en-US'));
  useEffect(() => {
    if (reduced) {
      mv.set(value);
      return;
    }
    const c = animate(mv, value, { duration: 0.5, ease: [0.22, 1, 0.36, 1] });
    return () => c.stop();
  }, [value, mv, reduced]);
  return <motion.span className={`num ${className ?? ''}`}>{text}</motion.span>;
}
