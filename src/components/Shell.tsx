// The app shell: a slim top bar and a footer. Winter night, one warm accent.
import type { ReactNode } from 'react';
import { copy } from '../lib/copy.ts';
import { navigate } from '../lib/router.ts';
import { useRoom } from '../lib/net.ts';
import { cn } from '../lib/utils.ts';
import { Num } from './Num.tsx';

export function Logo({ className }: { className?: string }) {
  return (
    <a
      href="/"
      onClick={(e) => {
        e.preventDefault();
        navigate('/');
      }}
      className={cn('group inline-flex items-center gap-2.5 rounded-full', className)}
    >
      <svg viewBox="0 0 16 16" width="26" height="26" shapeRendering="crispEdges" aria-hidden="true" className="transition-transform duration-300 ease-[var(--ease-out)] group-hover:-rotate-6">
        <rect x="7" y="0" width="2" height="2" fill="var(--accent)" />
        <path d="M8 2 L15 8 H13 V15 H3 V8 H1 Z" fill="var(--ink)" />
        <rect x="5" y="9" width="2" height="2" fill="var(--accent)" />
        <rect x="9" y="9" width="2" height="2" fill="var(--accent)" />
        <rect x="7" y="12" width="2" height="3" fill="var(--bg)" />
      </svg>
      <span className="font-display text-[19px] font-semibold tracking-[-0.03em]">{copy.brand}</span>
    </a>
  );
}

export function SurferPill({ className }: { className?: string }) {
  const surfers = useRoom((s) => s.surfers);
  const status = useRoom((s) => s.status);
  return (
    <span className={cn('tag tag-live rounded-full bg-bg-2 px-3 py-1.5 ring-1 ring-inset ring-line', status !== 'open' && 'opacity-50', className)}>
      <Num value={surfers} /> {copy.ring.surfing(surfers).replace(/^\d+ /, '')}
    </span>
  );
}

export function TopBar({ right }: { right?: ReactNode }) {
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-bg/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-5">
        <Logo />
        <div className="flex items-center gap-2">{right}</div>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-8 text-[14px] text-ink-3 sm:flex-row sm:items-center sm:justify-between">
        <span>
          {copy.credit.by}
          {copy.credit.handle ? (
            <>
              {', '}
              <a className="text-ink-2 underline-offset-4 hover:text-ink hover:underline" href={copy.credit.url} target="_blank" rel="noreferrer">
                @{copy.credit.handle}
              </a>
            </>
          ) : null}
          .
        </span>
        <span className="font-mono text-[12px] uppercase tracking-[0.06em]">{copy.credit.platform}</span>
      </div>
    </footer>
  );
}
