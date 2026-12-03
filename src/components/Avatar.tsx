import type { PlayerKind } from '../../shared/types.ts';

export function KrampusFace({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <radialGradient id="kf" cx="50%" cy="45%" r="60%">
          <stop offset="0%" stopColor="#e0344f" />
          <stop offset="100%" stopColor="#7a0f22" />
        </radialGradient>
      </defs>
      {/* horns */}
      <path d="M14 26 C4 18 6 6 12 2 C12 10 16 16 22 20 Z" fill="#e9d8b4" />
      <path d="M50 26 C60 18 58 6 52 2 C52 10 48 16 42 20 Z" fill="#e9d8b4" />
      <path d="M12 6 C13 11 16 15 20 18" stroke="#b9a37a" strokeWidth="1.5" fill="none" />
      <path d="M52 6 C51 11 48 15 44 18" stroke="#b9a37a" strokeWidth="1.5" fill="none" />
      {/* head */}
      <ellipse cx="32" cy="36" rx="20" ry="22" fill="url(#kf)" />
      {/* fur fringe */}
      <path d="M12 44 Q18 62 32 62 Q46 62 52 44 Q46 52 40 50 Q36 58 32 52 Q28 58 24 50 Q18 52 12 44 Z" fill="#3a1a14" />
      {/* brows */}
      <path d="M19 28 L29 32" stroke="#2a0a10" strokeWidth="3" strokeLinecap="round" />
      <path d="M45 28 L35 32" stroke="#2a0a10" strokeWidth="3" strokeLinecap="round" />
      {/* eyes */}
      <ellipse cx="24" cy="35" rx="3.6" ry="3" fill="#ffd34d" />
      <ellipse cx="40" cy="35" rx="3.6" ry="3" fill="#ffd34d" />
      <circle cx="24.5" cy="35.4" r="1.3" fill="#2a0a10" />
      <circle cx="40.5" cy="35.4" r="1.3" fill="#2a0a10" />
      {/* grin and tongue */}
      <path d="M22 44 Q32 51 42 44" stroke="#2a0a10" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path d="M30 47 Q32 55 35 48" fill="#ff6b8a" />
      <path d="M25 45 L26.5 48 L28 46" fill="#fff" />
      <path d="M36 46 L37.5 48 L39 45" fill="#fff" />
    </svg>
  );
}

export function Avatar({
  avatar,
  kind,
  size = 40,
  ring,
}: {
  avatar: string;
  kind?: PlayerKind;
  size?: number;
  ring?: string;
}) {
  const isKrampus = kind === 'krampus' || avatar === 'krampus';
  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center rounded-full"
      style={{
        width: size,
        height: size,
        background: isKrampus
          ? 'radial-gradient(circle at 50% 40%, #4a0d1c, #1a0610)'
          : kind === 'elf'
            ? 'radial-gradient(circle at 50% 40%, #1e5a3c, #0e2a20)'
            : 'radial-gradient(circle at 50% 40%, #24396e, #121d3c)',
        boxShadow: ring ? `0 0 0 2px ${ring}` : 'inset 0 0 0 1px rgb(255 255 255 / 0.1)',
      }}
    >
      {isKrampus ? (
        <KrampusFace size={size * 0.86} />
      ) : (
        <span style={{ fontSize: size * 0.55, lineHeight: 1 }}>{avatar}</span>
      )}
    </span>
  );
}
