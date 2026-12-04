import { cva, type VariantProps } from 'class-variance-authority';
import type { ButtonHTMLAttributes } from 'react';
import { cn } from '../../lib/utils.ts';

export const buttonVariants = cva(
  'relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-full font-medium tracking-[-0.01em] transition-[transform,background-color,color,opacity,box-shadow] duration-200 ease-[var(--ease-out)] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-[18px] [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        /** The one main action on a screen. Candlelight. */
        primary: 'bg-accent text-accent-ink shadow-[0_10px_40px_-14px_rgb(246_185_79/0.7)] hover:bg-[#ffc866]',
        /** Light pill, the portfolio's default button. */
        light: 'bg-ink text-bg hover:bg-white',
        secondary: 'bg-bg-2 text-ink ring-1 ring-inset ring-line hover:ring-line-2',
        ghost: 'text-ink-2 hover:bg-bg-2 hover:text-ink',
      },
      size: {
        sm: 'h-10 px-4 text-[14px]',
        md: 'h-12 px-5 text-[15px]',
        lg: 'h-[52px] px-6 text-base',
        icon: 'size-10',
      },
    },
    defaultVariants: { variant: 'secondary', size: 'md' },
  },
);

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants>;

export function Button({ className, variant, size, type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
