import type { ReactNode } from 'react';

/** Countdown ring. `progress` goes from 1 (full) to 0. Frost by default. */
export function Ring({
  progress,
  size = 48,
  stroke = 3,
  color = 'var(--brand)',
  children,
}: {
  progress: number;
  size?: number;
  stroke?: number;
  color?: string;
  children?: ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, progress));
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgb(255 255 255 / 0.08)" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - p)}
          className={p < 0.3 ? 'animate-urgent' : undefined}
          style={{ transition: 'stroke-dashoffset 0.25s linear' }}
        />
      </svg>
      {children}
    </span>
  );
}
