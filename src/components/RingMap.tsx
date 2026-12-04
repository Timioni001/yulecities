// The home page wreath: every page on the ring is a light. Lights with
// visitors right now glow brighter and twinkle faster.
import { useState } from 'react';
import { HOOD_META } from '../../shared/hoods.ts';
import type { RingEntry } from '../../shared/types.ts';
import { navigate, pageUrl } from '../lib/router.ts';
import { swatch } from '../retro/palettes.ts';
import { Num } from './Num.tsx';

export function RingMap({ ring, live, surfers }: { ring: RingEntry[]; live: Record<string, number>; surfers: number }) {
  const [focus, setFocus] = useState<RingEntry | null>(null);
  const n = Math.max(ring.length, 1);
  const R = 150;
  const shown = focus ?? null;
  return (
    <div className="relative mx-auto w-full max-w-[460px]">
      <svg viewBox="-200 -200 400 400" className="w-full" role="group" aria-label="Webring map">
        <defs>
          <radialGradient id="glow">
            <stop offset="0" stopColor="#fff" stopOpacity="0.9" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* the wreath */}
        <circle r={R} fill="none" stroke="#1d2b22" strokeWidth="30" />
        <circle r={R} fill="none" stroke="#24382b" strokeWidth="16" strokeDasharray="3 6" />
        <circle r={R + 12} fill="none" stroke="var(--line)" strokeWidth="1" />
        <circle r={R - 12} fill="none" stroke="var(--line)" strokeWidth="1" />
        {ring.map((r, i) => {
          const a = (i / n) * Math.PI * 2 - Math.PI / 2;
          const x = Math.cos(a) * R;
          const y = Math.sin(a) * R;
          const v = live[r.slug] ?? 0;
          const [, head, accent] = swatch(r.palette);
          const color = r.wrapped ? 'var(--ink-3)' : accent === '#000000' ? head : accent;
          const size = 6 + Math.min(v, 6) * 1.6;
          const label = `${r.title}${v ? `, ${v} here now` : ''}${r.wrapped ? ', still wrapped' : ''}`;
          return (
            <g
              key={r.slug}
              transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}
              role="link"
              tabIndex={0}
              aria-label={label}
              className="cursor-pointer outline-none"
              onMouseEnter={() => setFocus(r)}
              onMouseLeave={() => setFocus(null)}
              onFocus={() => setFocus(r)}
              onBlur={() => setFocus(null)}
              onClick={() => navigate(pageUrl(r.slug))}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  navigate(pageUrl(r.slug));
                }
              }}
            >
              <circle r="16" fill="transparent" />
              {v > 0 ? <circle r={size * 2.4} fill="url(#glow)" opacity="0.35" className="ring-light" style={{ ['--tw' as string]: `${Math.max(0.6, 1.8 - v * 0.25)}s` }} /> : null}
              <circle
                r={focus?.slug === r.slug ? size + 3 : size}
                fill={color}
                className="ring-light transition-[r] duration-200"
                style={{ ['--tw' as string]: v ? `${Math.max(0.6, 1.8 - v * 0.25)}s` : '3.2s', ['--td' as string]: `${(i % 7) * 0.37}s` }}
                stroke={focus?.slug === r.slug ? 'var(--ink)' : '#0b0b0d'}
                strokeWidth="2"
              />
            </g>
          );
        })}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-16 text-center">
        {shown ? (
          <>
            <span className="tag">{HOOD_META[shown.neighborhood].name}</span>
            <span className="h2 mt-2 line-clamp-2 text-[20px] sm:text-[24px]">{shown.name}</span>
            <span className="mt-1 font-mono text-[12px] text-ink-2">/~{shown.slug}</span>
            <span className="mt-1 text-[13px] text-ink-3">{shown.wrapped ? 'Still wrapped' : `${(live[shown.slug] ?? 0) > 0 ? `${live[shown.slug]} here now` : `${shown.hits.toLocaleString('en-US')} hits`}`}</span>
          </>
        ) : (
          <>
            <Num value={surfers} className="mega text-[64px] sm:text-[80px]" />
            <span className="tag tag-live mt-2">surfing now</span>
            <span className="mt-2 text-[13px] text-ink-3">{ring.length} pages on the ring</span>
          </>
        )}
      </div>
    </div>
  );
}
