// A row of pine silhouettes for the bottom of red bands.
import { cn } from '../../lib/utils.ts';

const PINES = [
  [40, 110, 60],
  [120, 150, 80],
  [210, 95, 55],
  [300, 170, 90],
  [400, 120, 65],
  [520, 160, 85],
  [640, 100, 58],
  [760, 180, 95],
  [880, 130, 70],
  [980, 160, 82],
  [1090, 105, 60],
  [1180, 150, 80],
];

function pine(x: number, h: number, w: number): string {
  const base = 220;
  const top = base - h;
  const tiers = 4;
  let d = '';
  for (let i = 0; i < tiers; i++) {
    const ty = top + (h * i) / (tiers + 0.6);
    const by = top + (h * (i + 1.6)) / (tiers + 0.6);
    const hw = (w / 2) * ((i + 1.2) / tiers);
    d += `M${x} ${ty} L${x + hw} ${by} L${x - hw} ${by} Z `;
  }
  return d;
}

export function Pines({ className, color = 'rgb(0 0 0 / 0.16)' }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 1220 220" preserveAspectRatio="xMidYMax slice" className={cn('pointer-events-none absolute inset-x-0 bottom-0 w-full', className)} aria-hidden="true">
      {PINES.map(([x, h, w], i) => (
        <path key={i} d={pine(x, h, w)} fill={color} />
      ))}
      <rect y="214" width="1220" height="6" fill={color} />
    </svg>
  );
}

/** A soft hand-drawn swirl, the faint motif in the background. */
export function Swirl({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 60 60" className={cn('pointer-events-none', className)} aria-hidden="true">
      <path d="M30 30 m0 -4 a4 4 0 1 1 -4 4 a8 8 0 1 1 8 8 a12 12 0 1 1 -12 -12 a16 16 0 1 1 16 16 a20 20 0 1 1 -20 -20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}
