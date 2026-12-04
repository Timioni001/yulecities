// A homepage on the ring, as a card: its tiled background, a stamp and
// its title in its own 1999 type, with live visitors and hits below.
import { ArrowUpRight } from 'lucide-react';
import { HOOD_META } from '../../shared/hoods.ts';
import type { RingEntry } from '../../shared/types.ts';
import { copy } from '../lib/copy.ts';
import { navigate, pageUrl } from '../lib/router.ts';
import { cn } from '../lib/utils.ts';
import { paletteStyle } from '../retro/palettes.ts';
import { StampArt } from '../retro/pixels.tsx';

export function RingCard({ entry, live, className }: { entry: RingEntry; live: number; className?: string }) {
  const meta = HOOD_META[entry.neighborhood];
  const r = copy.ringPage;
  return (
    <a
      href={pageUrl(entry.slug)}
      onClick={(e) => {
        e.preventDefault();
        navigate(pageUrl(entry.slug));
      }}
      className={cn('group card flex flex-col overflow-hidden rounded-[26px] p-2 transition-[border-color,transform] duration-300 ease-[var(--ease-out)] hover:-translate-y-1 hover:border-line-2', className)}
    >
      <div className={`y2k hood-${entry.neighborhood} relative flex h-40 flex-col items-center justify-center gap-2 overflow-hidden rounded-[18px] px-4 text-center`} style={{ ...paletteStyle(entry.palette, entry.neighborhood), minHeight: 0 }}>
        <StampArt stamp={meta.stamps[0]} size={40} className="y-stamp transition-transform duration-300 ease-[var(--ease-out)] group-hover:-translate-y-1 group-hover:scale-110" />
        <span className="y-title line-clamp-2" style={{ fontSize: 20, margin: 0 }}>
          {entry.wrapped ? `${entry.name}'s page` : entry.title}
        </span>
        {entry.wrapped ? (
          <span className="absolute left-3 top-3 rounded-full bg-black/60 px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.06em] text-white">{r.wrapped}</span>
        ) : null}
        {live > 0 ? (
          <span className="tag tag-live absolute right-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-[11px] text-white">{r.here(live)}</span>
        ) : null}
      </div>
      <div className="flex items-end justify-between gap-3 px-2 pb-1.5 pt-3">
        <div className="min-w-0">
          <span className="block truncate text-[15px] font-medium text-ink">{entry.name}</span>
          <span className="font-mono text-[12px] text-ink-3">
            /~{entry.slug} · {meta.name}
          </span>
        </div>
        <span className="flex shrink-0 items-center gap-1 rounded-full bg-holly/15 px-2.5 py-1 font-mono text-[12px] text-holly-3">
          {r.hits(entry.hits)}
          <ArrowUpRight className="size-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </span>
      </div>
    </a>
  );
}
