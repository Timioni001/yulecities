import { cn } from '../lib/utils.ts';

/** The mark: a rising market line that ends in a sleigh runner. */
export function LogoMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className={className}>
      <rect width="64" height="64" rx="16" fill="#ffffff" />
      <path d="M12 38 L24 27 L32 33 L48 17" fill="none" stroke="#0a0a0a" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M40 17 H48 V25" fill="none" stroke="#0a0a0a" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M10 49 H45 Q53 49 53 41" fill="none" stroke="#0a0a0a" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M18 49 V44 M38 49 V44" stroke="#0a0a0a" strokeWidth="3.5" strokeLinecap="round" />
    </svg>
  );
}

export function Wordmark({ size = 'md', className }: { size?: 'sm' | 'md' | 'lg'; className?: string }) {
  return (
    <span className={cn('flex items-center gap-2.5', className)}>
      <LogoMark size={size === 'lg' ? 44 : size === 'md' ? 32 : 26} />
      <span
        className={cn(
          'font-display font-extrabold uppercase leading-none tracking-[-0.01em]',
          size === 'lg' ? 'text-2xl' : size === 'md' ? 'text-lg' : 'text-[15px]',
        )}
      >
        Sleigh Street
      </span>
    </span>
  );
}
