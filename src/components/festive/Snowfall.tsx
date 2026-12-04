// Gentle canvas snowfall. Off for reduced motion. Pauses when hidden.
import { useEffect, useRef } from 'react';
import { useReducedMotion } from '../../lib/hooks.ts';
import { cn } from '../../lib/utils.ts';

export function Snowfall({ density = 0.00012, className }: { density?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || reduced) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let w = 0;
    let h = 0;
    let flakes: { x: number; y: number; r: number; vy: number; vx: number; p: number; a: number }[] = [];
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const resize = () => {
      const r = canvas.getBoundingClientRect();
      w = r.width;
      h = r.height;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.min(220, Math.round(w * h * density));
      flakes = Array.from({ length: n }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 0.8 + Math.random() * 2.4,
        vy: 0.25 + Math.random() * 0.8,
        vx: -0.2 + Math.random() * 0.4,
        p: Math.random() * Math.PI * 2,
        a: 0.35 + Math.random() * 0.6,
      }));
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    let raf = 0;
    let visible = true;
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(tick);
    });
    io.observe(canvas);
    function tick() {
      raf = 0;
      if (!visible || document.hidden) return;
      ctx!.clearRect(0, 0, w, h);
      for (const f of flakes) {
        f.p += 0.01;
        f.y += f.vy;
        f.x += f.vx + Math.sin(f.p) * 0.3;
        if (f.y > h + 4) {
          f.y = -4;
          f.x = Math.random() * w;
        }
        if (f.x > w + 4) f.x = -4;
        if (f.x < -4) f.x = w + 4;
        ctx!.globalAlpha = f.a;
        ctx!.beginPath();
        ctx!.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx!.fillStyle = '#fff';
        ctx!.fill();
      }
      raf = requestAnimationFrame(tick);
    }
    const onVis = () => {
      if (!document.hidden && !raf) raf = requestAnimationFrame(tick);
    };
    document.addEventListener('visibilitychange', onVis);
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [density, reduced]);

  if (reduced) return null;
  return <canvas ref={ref} className={cn('pointer-events-none absolute inset-0 h-full w-full', className)} aria-hidden="true" />;
}
