// An original vector Christmas tree: scalloped tiers, a garland of warm
// lights that twinkle, glass baubles, a glowing star and a few gifts.
import { useMemo } from 'react';
import { cn } from '../../lib/utils.ts';

const CX = 200;

function tier(top: number, bottom: number, half: number, scallops: number): string {
  let d = `M${CX} ${top} L${CX + half} ${bottom}`;
  const step = (half * 2) / scallops;
  for (let i = 0; i < scallops; i++) {
    const x1 = CX + half - step * (i + 1);
    const mid = CX + half - step * (i + 0.5);
    d += ` Q${mid} ${bottom + 16} ${x1} ${bottom}`;
  }
  return `${d} Z`;
}

const TIERS = [
  { top: 70, bottom: 170, half: 70, n: 4 },
  { top: 110, bottom: 240, half: 105, n: 5 },
  { top: 160, bottom: 315, half: 140, n: 6 },
  { top: 215, bottom: 395, half: 172, n: 7 },
];

function rnd(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

export function ChristmasTree({ className, title = 'A Christmas tree' }: { className?: string; title?: string }) {
  const { baubles, bulbs, garlands } = useMemo(() => {
    const r = rnd(7);
    const baubles: { x: number; y: number; c: string; s: number }[] = [];
    const colors = ['url(#bGold)', 'url(#bSnow)', 'url(#bRuby)', 'url(#bGold)', 'url(#bIce)'];
    TIERS.forEach((t, ti) => {
      const count = 3 + ti * 2;
      for (let i = 0; i < count; i++) {
        const fy = 0.45 + r() * 0.5;
        const y = t.top + (t.bottom - t.top) * fy;
        const halfAt = t.half * fy * 0.82;
        const x = CX - halfAt + ((i + 0.5) / count) * halfAt * 2 + (r() - 0.5) * 10;
        baubles.push({ x, y, c: colors[(i + ti) % colors.length], s: 7 + r() * 5 });
      }
    });
    const garlands: string[] = [];
    const bulbs: { x: number; y: number; d: number }[] = [];
    TIERS.forEach((t, ti) => {
      const y0 = t.top + (t.bottom - t.top) * 0.42;
      const y1 = t.bottom - 6;
      const x0 = CX - t.half * 0.42;
      const x1 = CX + t.half * 0.92;
      const sag = 20;
      garlands.push(`M${x0} ${y0} Q${(x0 + x1) / 2} ${(y0 + y1) / 2 + sag} ${x1} ${y1}`);
      for (let i = 0; i <= 7; i++) {
        const tt = i / 7;
        const qx = (1 - tt) * (1 - tt) * x0 + 2 * (1 - tt) * tt * ((x0 + x1) / 2) + tt * tt * x1;
        const qy = (1 - tt) * (1 - tt) * y0 + 2 * (1 - tt) * tt * ((y0 + y1) / 2 + sag) + tt * tt * y1;
        bulbs.push({ x: qx, y: qy, d: ((i * 3 + ti * 5) % 11) * 0.21 });
      }
    });
    return { baubles, bulbs, garlands };
  }, []);

  return (
    <svg viewBox="0 0 400 520" className={cn('overflow-visible', className)} role="img" aria-label={title}>
      <defs>
        <linearGradient id="needles" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#0c4a2c" />
          <stop offset="0.5" stopColor="#167a45" />
          <stop offset="1" stopColor="#0a3a23" />
        </linearGradient>
        <linearGradient id="needlesHi" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3fbf74" stopOpacity="0.55" />
          <stop offset="1" stopColor="#3fbf74" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="bGold" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#fff6cf" />
          <stop offset="0.35" stopColor="#f5c451" />
          <stop offset="1" stopColor="#a8741a" />
        </radialGradient>
        <radialGradient id="bSnow" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#c9d4de" />
        </radialGradient>
        <radialGradient id="bRuby" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#ff9a9a" />
          <stop offset="0.4" stopColor="#d6262c" />
          <stop offset="1" stopColor="#6e0a0e" />
        </radialGradient>
        <radialGradient id="bIce" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#e6f7ff" />
          <stop offset="1" stopColor="#5fa8d3" />
        </radialGradient>
        <radialGradient id="halo">
          <stop offset="0" stopColor="#fff3c4" stopOpacity="0.95" />
          <stop offset="1" stopColor="#fff3c4" stopOpacity="0" />
        </radialGradient>
        <filter id="soft" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="14" stdDeviation="14" floodColor="#000" floodOpacity="0.35" />
        </filter>
      </defs>

      {/* floor shadow */}
      <ellipse cx={CX} cy="492" rx="170" ry="16" fill="#000" opacity="0.28" />

      {/* trunk */}
      <rect x="182" y="390" width="36" height="70" rx="4" fill="#5b3418" />
      <rect x="182" y="390" width="12" height="70" fill="#7a4a24" />

      {/* tiers */}
      <g filter="url(#soft)">
        {TIERS.map((t, i) => (
          <g key={i}>
            <path d={tier(t.top, t.bottom, t.half, t.n)} fill="url(#needles)" />
            <path d={tier(t.top, t.bottom, t.half, t.n)} fill="url(#needlesHi)" />
          </g>
        ))}
      </g>

      {/* garland wire and lights */}
      {garlands.map((d, i) => (
        <path key={i} d={d} fill="none" stroke="#f5c451" strokeOpacity="0.55" strokeWidth="1.6" />
      ))}
      {bulbs.map((b, i) => (
        <g key={i}>
          <circle cx={b.x} cy={b.y} r="9" fill="url(#halo)" className="tree-twinkle" style={{ animationDelay: `${b.d}s` }} />
          <circle cx={b.x} cy={b.y} r="2.6" fill="#fff6cf" />
        </g>
      ))}

      {/* baubles */}
      {baubles.map((b, i) => (
        <g key={i} className="tree-sway" style={{ transformOrigin: `${b.x}px ${b.y - b.s - 4}px`, animationDelay: `${(i % 6) * 0.4}s` }}>
          <line x1={b.x} y1={b.y - b.s - 5} x2={b.x} y2={b.y - b.s} stroke="#f5c451" strokeWidth="1.2" />
          <rect x={b.x - 2.5} y={b.y - b.s - 2} width="5" height="3" rx="1" fill="#d9a83a" />
          <circle cx={b.x} cy={b.y} r={b.s} fill={b.c} />
          <ellipse cx={b.x - b.s * 0.35} cy={b.y - b.s * 0.4} rx={b.s * 0.28} ry={b.s * 0.18} fill="#fff" opacity="0.7" />
        </g>
      ))}

      {/* star */}
      <circle cx={CX} cy="58" r="46" fill="url(#halo)" className="tree-glow" />
      <path
        d="M200 22 L210.6 46.6 L237 49 L217 66.4 L223 92.4 L200 78.8 L177 92.4 L183 66.4 L163 49 L189.4 46.6 Z"
        fill="url(#bGold)"
        stroke="#fff3c4"
        strokeWidth="1.5"
      />

      {/* gifts */}
      <g>
        <rect x="70" y="430" width="74" height="58" rx="5" fill="#fafafa" />
        <rect x="102" y="430" width="10" height="58" fill="#c4161c" />
        <rect x="64" y="420" width="86" height="16" rx="4" fill="#ffffff" />
        <rect x="102" y="420" width="10" height="16" fill="#c4161c" />
        <path d="M107 420 C92 398 80 410 104 420 M107 420 C122 398 134 410 110 420" stroke="#c4161c" strokeWidth="5" fill="none" strokeLinecap="round" />
      </g>
      <g>
        <rect x="250" y="446" width="88" height="44" rx="5" fill="#f5c451" />
        <rect x="288" y="446" width="10" height="44" fill="#0f5132" />
        <rect x="244" y="436" width="100" height="14" rx="4" fill="#ffd875" />
        <rect x="288" y="436" width="10" height="14" fill="#0f5132" />
        <path d="M293 436 C278 416 266 428 290 436 M293 436 C308 416 320 428 296 436" stroke="#0f5132" strokeWidth="5" fill="none" strokeLinecap="round" />
      </g>
      <g>
        <rect x="168" y="458" width="54" height="32" rx="4" fill="#167a45" />
        <rect x="190" y="458" width="8" height="32" fill="#f5c451" />
        <rect x="164" y="451" width="62" height="11" rx="3" fill="#1f9d55" />
        <rect x="190" y="451" width="8" height="11" fill="#f5c451" />
      </g>
    </svg>
  );
}
