import type { ReactNode } from 'react';
import { Drawer } from 'vaul';
import { cn } from '../../lib/utils.ts';

/** A bottom sheet. Thumb-first on phones, centered card on desktop. */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  className,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-[2px]" />
        <Drawer.Content
          className={cn(
            'panel fixed inset-x-0 bottom-0 z-[81] mx-auto flex max-w-md flex-col rounded-t-3xl px-5 pb-safe pt-3 outline-none sm:bottom-6 sm:rounded-3xl',
            className,
          )}
        >
          <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-surface-3" aria-hidden="true" />
          <Drawer.Title className="font-display text-xl font-extrabold">{title}</Drawer.Title>
          {description ? <Drawer.Description className="mt-1 text-sm text-muted">{description}</Drawer.Description> : null}
          <div className="mt-5 pb-2">{children}</div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
