import NumberFlow, { type Format } from '@number-flow/react';
import { useEffect, useRef } from 'react';

/**
 * An animated number. Counts to each new value and flashes green or red
 * when it moves, so nothing jumps.
 */
export function Num({
  value,
  format,
  prefix,
  suffix,
  className = '',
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
      [{ backgroundColor: up ? 'rgb(47 208 122 / 0.35)' : 'rgb(255 77 94 / 0.35)' }, { backgroundColor: 'rgb(0 0 0 / 0)' }],
      { duration: 900, easing: 'ease-out' },
    );
  }, [value, flash]);
  return (
    <span ref={el} className={`num inline-block rounded-md px-0.5 ${className}`}>
      <NumberFlow
        value={value}
        prefix={prefix}
        suffix={suffix}
        format={{ ...(signed ? { signDisplay: 'exceptZero' } : {}), ...format }}
      />
    </span>
  );
}
