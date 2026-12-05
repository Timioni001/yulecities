import { Bell, BellRing, CalendarPlus } from 'lucide-react';
import { toast } from 'sonner';
import { copy } from '../lib/copy.ts';
import { usePush, type PushKind } from '../lib/push.ts';
import { Button } from './ui/button.tsx';

const n = copy.notify;

/** Turns real push alerts on or off for one page or circle on this device. */
export function NotifyButton({ kind, id, secret, className }: { kind: PushKind; id: string; secret: string | null; className?: string }) {
  const { state, toggle } = usePush(kind, id, secret);
  if (!secret || state === 'unsupported') return null;
  if (state === 'ios-install') return <p className="text-[13px] text-ink-3">{n.ios}</p>;
  if (state === 'denied') return <p className="text-[13px] text-ink-3">{n.denied}</p>;
  const on = state === 'on';
  return (
    <Button
      size="sm"
      variant={on ? 'secondary' : 'light'}
      className={className}
      disabled={state === 'busy'}
      aria-pressed={on}
      onClick={async () => {
        const err = await toggle();
        if (err) toast.error(err);
      }}
    >
      {on ? <BellRing /> : <Bell />}
      {state === 'busy' ? n.busy : on ? n.on : n.off}
    </Button>
  );
}

export function CalendarLink({ href, className }: { href: string; className?: string }) {
  return (
    <a href={href} download className={className ?? 'inline-flex items-center gap-1.5 text-[14px] text-ink-2 underline-offset-4 hover:text-ink hover:underline'}>
      <CalendarPlus className="size-4" />
      {n.calendar}
    </a>
  );
}
