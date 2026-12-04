import type { ReactNode } from 'react';
import { Drawer } from 'vaul';
import { cn } from '../../lib/utils.ts';

/** A bottom sheet on phones, a floating card on wider screens. */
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
            'card fixed inset-x-0 bottom-0 z-[81] mx-auto flex max-w-md flex-col rounded-t-[26px] px-5 pb-safe pt-3 outline-none sm:bottom-6 sm:rounded-[26px]',
            className,
          )}
        >
          <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-line-2" aria-hidden="true" />
          <Drawer.Title className="h2 text-2xl">{title}</Drawer.Title>
          {description ? <Drawer.Description className="mt-1 text-[15px] text-ink-2">{description}</Drawer.Description> : null}
          <div className="mt-5 pb-2">{children}</div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
