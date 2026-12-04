// The wrapped state: an Under Construction gift box. It shakes when the
// recipient opens it, while the modem sings.
import { motion } from 'motion/react';
import { useReducedMotion } from '../lib/hooks.ts';
import { paletteOf } from '../retro/palettes.ts';

export function GiftBox({ palette, shaking, opened, size = 220 }: { palette: string; shaking?: boolean; opened?: boolean; size?: number }) {
  const reduced = useReducedMotion();
  const p = paletteOf(palette);
  const box = p.accent;
  const ribbon = p.head;
  return (
    <motion.div
      className="relative mx-auto select-none"
      style={{ width: size, height: size }}
      animate={shaking && !reduced ? { rotate: [0, -7, 6, -5, 4, -3, 0], scale: [1, 1.04, 1.02, 1.05, 1.02, 1.04, 1] } : { rotate: 0, scale: 1 }}
      transition={shaking ? { duration: 0.7, repeat: Infinity } : { duration: 0.3 }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 32 32" width={size} height={size} shapeRendering="crispEdges">
        {/* lid */}
        <motion.g animate={opened && !reduced ? { y: -14, rotate: -18, opacity: 0 } : { y: 0, rotate: 0, opacity: 1 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }} style={{ transformOrigin: '6px 12px' }}>
          <rect x="11" y="4" width="3" height="4" fill={ribbon} />
          <rect x="18" y="4" width="3" height="4" fill={ribbon} />
          <rect x="13" y="6" width="6" height="2" fill={ribbon} />
          <rect x="3" y="8" width="26" height="6" fill={box} />
          <rect x="3" y="8" width="26" height="1" fill="#fff" opacity="0.35" />
          <rect x="14" y="8" width="4" height="6" fill={ribbon} />
          <rect x="3" y="13" width="26" height="1" fill="#000" opacity="0.25" />
        </motion.g>
        {/* body */}
        <rect x="5" y="14" width="22" height="16" fill={box} />
        <rect x="5" y="14" width="22" height="16" fill="#000" opacity="0.12" />
        <rect x="14" y="14" width="4" height="16" fill={ribbon} />
        {/* construction tape */}
        <g>
          <rect x="5" y="20" width="22" height="4" fill="#ffd23f" />
          {[0, 4, 8, 12, 16].map((x) => (
            <polygon key={x} points={`${5 + x},24 ${7 + x},20 ${9 + x},20 ${7 + x},24`} fill="#1b1b1f" />
          ))}
        </g>
        <rect x="5" y="29" width="22" height="1" fill="#000" opacity="0.35" />
      </svg>
    </motion.div>
  );
}
