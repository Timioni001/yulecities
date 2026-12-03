import type { PlayerKind } from '../../shared/types.ts';
import { cn } from '../lib/utils.ts';

/** The Krampus, drawn by hand: horns, a grin and two lit eyes. */
export function KrampusFace({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <path d="M15 27 C5 20 6 8 12 3 C12 11 16 17 23 21 Z" fill="#f2f2f2" />
      <path d="M49 27 C59 20 58 8 52 3 C52 11 48 17 41 21 Z" fill="#f2f2f2" />
      <path d="M12 8 C13 12 16 16 20 19 M52 8 C51 12 48 16 44 19" stroke="#9a9a9a" strokeWidth="1.4" fill="none" />
      <ellipse cx="32" cy="37" rx="19" ry="21" fill="#1d1d20" stroke="#3a3a3f" strokeWidth="1.5" />
      <path d="M13 45 Q19 62 32 62 Q45 62 51 45 Q45 52 40 50 Q36 57 32 52 Q28 57 24 50 Q19 52 13 45 Z" fill="#2c2c30" />
      <path d="M19 29 L29 33 M45 29 L35 33" stroke="#f2f2f2" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M21 36 Q24.5 33 28 36 Q24.5 38.5 21 36 Z M36 36 Q39.5 33 43 36 Q39.5 38.5 36 36 Z" fill="#ffffff" />
      <path d="M22 45 Q32 51 42 45" stroke="#f2f2f2" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <path d="M26 46.4 L27.4 49 L28.8 47.2 M35.2 47.2 L36.6 49 L38 46.4" fill="#ffffff" />
    </svg>
  );
}

export function Avatar({
  avatar,
  kind,
  size = 40,
  ring,
  className,
}: {
  avatar: string;
  kind?: PlayerKind;
  size?: number;
  /** A CSS colour for an outer ring, used for gold winners and your turn. */
  ring?: string;
  className?: string;
}) {
  const isKrampus = kind === 'krampus' || avatar === 'krampus';
  return (
    <span
      className={cn('relative inline-flex shrink-0 items-center justify-center rounded-full', isKrampus ? 'bg-black' : 'bg-surface-3', className)}
      style={{
        width: size,
        height: size,
        boxShadow: ring ? `0 0 0 2px var(--background), 0 0 0 4px ${ring}` : 'inset 0 0 0 1px rgb(255 255 255 / 0.1)',
      }}
    >
      {isKrampus ? <KrampusFace size={size * 0.9} /> : <span style={{ fontSize: size * 0.52, lineHeight: 1 }}>{avatar}</span>}
    </span>
  );
}
