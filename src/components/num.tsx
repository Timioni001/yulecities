import NumberFlow, { type Format } from '@number-flow/react';
import { useEffect, useRef } from 'react';
import { cn } from '../lib/utils.ts';

// Ticks land every second, so every roll must settle well inside one.
const SNAP = 'cubic-bezier(0.2, 0.8, 0.2, 1)';
const SPIN = { duration: 380, easing: SNAP };
const FADE = { duration: 200, easing: 'ease-out' };

/**
 * An animated number. It counts to each new value and flashes green or red
 * when it moves, so nothing jumps.
 */
export function Num({
  value,
  format,
  prefix,
  suffix,
  className,
  flash = true,
  signed = false,
}: {
  value: number;
  format?: Format;
  prefix?: string;
  suffix?: string;
  className?: string;
  flash?: boolean;
  signed?: boolean;
}) {
  const prev = useRef(value);
  const el = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (value === prev.current) return;
    const up = value > prev.current;
    prev.current = value;
    if (!flash || !el.current?.animate) return;
    el.current.animate(
      [{ backgroundColor: up ? 'rgb(22 199 132 / 0.28)' : 'rgb(234 57 67 / 0.28)' }, { backgroundColor: 'rgb(0 0 0 / 0)' }],
      { duration: 700, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
    );
  }, [value, flash]);
  return (
    <span ref={el} className={cn('num inline-block rounded-md px-0.5', className)}>
      <NumberFlow
        value={value}
        prefix={prefix}
        suffix={suffix}
        format={{ ...(signed ? { signDisplay: 'exceptZero' } : {}), ...format }}
        spinTiming={SPIN}
        transformTiming={SPIN}
        opacityTiming={FADE}
      />
    </span>
  );
}
