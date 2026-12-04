// A crisp shell window around a 1999 page: three dots and a tilde address.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '../lib/utils.ts';

export function BrowserFrame({ address, children, className, bodyClassName, right }: { address: string; children: ReactNode; className?: string; bodyClassName?: string; right?: ReactNode }) {
  return (
    <div className={cn('overflow-hidden rounded-[18px] border border-line bg-card shadow-[0_30px_80px_-30px_rgb(0_0_0/0.8)]', className)}>
      <div className="flex h-11 items-center gap-3 border-b border-line px-4">
        <span className="flex gap-1.5" aria-hidden="true">
          <i className="size-2.5 rounded-full bg-line-2" />
          <i className="size-2.5 rounded-full bg-line-2" />
          <i className="size-2.5 rounded-full bg-line-2" />
        </span>
        <span className="min-w-0 flex-1 truncate rounded-full bg-bg-2 px-3 py-1 font-mono text-[12px] text-ink-2">{address}</span>
        {right}
      </div>
      <div className={bodyClassName}>{children}</div>
    </div>
  );
}

/** Renders children at a fixed design width and scales them to fit. */
export function Scaled({ width = 760, children, height }: { width?: number; children: ReactNode; height: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setScale(Math.min(1, e.contentRect.width / width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [width]);
  return (
    <div ref={ref} className="relative overflow-hidden" style={{ height }}>
      <div className="pointer-events-none absolute left-0 top-0 origin-top-left" style={{ width, transform: `scale(${scale})` }} inert>
        {children}
      </div>
    </div>
  );
}
