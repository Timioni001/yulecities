import { cva, type VariantProps } from 'class-variance-authority';
import type { ButtonHTMLAttributes } from 'react';
import { cn } from '../../lib/utils.ts';

export const buttonVariants = cva(
  'relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap font-semibold transition-[transform,background-color,color,opacity,box-shadow] duration-150 ease-[var(--ease-snap)] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        /** The one primary action on a screen. */
        primary: 'bg-brand text-brand-foreground shadow-[0_8px_30px_-12px_rgb(159_220_255/0.8)] hover:bg-[#b9e6ff]',
        secondary: 'bg-surface-2 text-foreground shadow-[inset_0_0_0_1px_var(--hairline)] hover:bg-surface-3',
        outline: 'text-foreground shadow-[inset_0_0_0_1px_var(--hairline-strong)] hover:bg-surface-2',
        ghost: 'text-muted hover:bg-surface-2 hover:text-foreground',
        /** Captain actions only. */
        gold: 'bg-gold text-black hover:bg-[#f8d47a]',
      },
      size: {
        sm: 'h-9 rounded-lg px-3 text-[13px]',
        md: 'h-11 rounded-xl px-4 text-sm',
        lg: 'h-14 rounded-2xl px-6 text-base',
        icon: 'size-9 rounded-lg',
      },
    },
    defaultVariants: { variant: 'secondary', size: 'md' },
  },
);

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants>;

export function Button({ className, variant, size, type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
