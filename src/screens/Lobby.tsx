import { Check, Eye, Link2, UserPlus } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import type { RoomView } from '../../shared/types.ts';
import { Avatar } from '../components/avatar.tsx';
import { TopBar } from '../components/top-bar.tsx';
import { Button } from '../components/ui/button.tsx';
import { copy } from '../lib/copy.ts';
import { fmtClock, plainTickers, secs } from '../lib/format.ts';
import { useServerNow } from '../lib/hooks.ts';
import { send } from '../lib/net.ts';
import { inviteUrl } from '../lib/router.ts';
import { unlockAudio } from '../lib/sound.ts';
import { useGame } from '../lib/store.ts';
import { cn } from '../lib/utils.ts';

export function Lobby({ room }: { room: RoomView }) {
  const you = useGame((s) => s.you);
  const role = useGame((s) => s.role);
  const toast = useGame((s) => s.toast);
  const now = useServerNow();
  const [copied, setCopied] = useState(false);
  const left = room.phaseEndsAt ? room.phaseEndsAt - now : 0;
  const isHost = room.hostId === you;
  const krampus = room.players.find((p) => p.kind === 'krampus');
  const order = (p: (typeof room.players)[number]) => (p.id === you ? 0 : p.kind === 'human' ? 1 : 2);
  const seated = room.players.filter((p) => p.kind !== 'krampus').sort((a, b) => order(a) - order(b));
  const elfSeats = Math.max(0, room.minSeats - room.players.length);

  const share = async () => {
    const url = inviteUrl(room.code);
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) {
        await navigator.share({ title: copy.brand.name, text: copy.lobby.shareText(room.code), url });
      } else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }
    } catch {
      toast(url);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar room={room} />
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-4 pb-36 pt-5">
        {/* Stage: countdown or room code */}
        <section className="noise overflow-hidden rounded-3xl bg-stage px-5 py-7 text-center shadow-[inset_0_0_0_1px_var(--hairline-strong)] sm:py-9">
          {room.playNow ? (
            <>
              <div className="label">{copy.lobby.playNowTitle}</div>
              <motion.div
                key={secs(left)}
                initial={{ scale: 1.15, opacity: 0.4 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.2 }}
                className="mt-2 font-display text-[88px] font-extrabold leading-none text-brand"
              >
                {secs(left)}
              </motion.div>
              <p className="mt-3 text-sm text-muted">{copy.lobby.playNowBody}</p>
            </>
          ) : (
            <>
              <div className="label">{copy.lobby.codeLabel}</div>
              <div className="num mt-2 text-5xl font-semibold tracking-[0.28em] sm:text-6xl">{room.code}</div>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <Button onClick={share} variant="outline" size="sm">
                  {copied ? <Check size={15} /> : <Link2 size={15} />}
                  {copied ? copy.lobby.copied : copy.lobby.invite}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={async () => {
                    await navigator.clipboard?.writeText(inviteUrl(room.code, true)).catch(() => {});
                    toast(copy.lobby.watchCopied);
                  }}
                >
                  <Eye size={15} /> {copy.lobby.watchLink}
                </Button>
              </div>
              <p className="mt-4 text-xs text-muted">
                {copy.lobby.autoStart} <span className="num font-semibold text-brand">{fmtClock(left)}</span>. {copy.lobby.elvesFill}
              </p>
            </>
          )}
        </section>

        {/* Seats */}
        <section>
          <div className="mb-2 flex items-center justify-between px-1">
            <div className="label">{copy.lobby.players(room.players.length, room.maxSeats)}</div>
            {room.spectators > 0 && (
              <div className="flex items-center gap-1 text-xs text-muted">
                <Eye size={13} /> {copy.common.watching(room.spectators)}
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <AnimatePresence>
              {seated.map((p) => (
                <motion.div
                  key={p.id}
                  layout
                  initial={{ opacity: 0, scale: 0.9, y: 8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{ type: 'spring', stiffness: 460, damping: 30 }}
                  className={cn('panel relative flex flex-col items-center gap-2 rounded-2xl p-4', p.id === you && 'shadow-[inset_0_0_0_1.5px_var(--foreground)]')}
                >
                  <Avatar avatar={p.avatar} kind={p.kind} size={48} />
                  <div className="w-full truncate text-center text-sm font-semibold">{p.name}</div>
                  <div className="text-[11px] text-muted">
                    {p.id === you ? copy.common.you : p.kind === 'elf' ? copy.common.elf : p.isHost ? copy.common.host : p.connected ? copy.common.ready : copy.common.away}
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
            {Array.from({ length: elfSeats }).map((_, i) => (
              <div key={`elf-${i}`} className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-hairline-strong p-4 text-center text-faint">
                <UserPlus size={22} />
                <span className="text-[11px]">{copy.lobby.elfSeat}</span>
              </div>
            ))}
          </div>
        </section>

        {/* The rival */}
        {krampus && (
          <section className="panel flex items-center gap-4 rounded-2xl p-4">
            <Avatar avatar={krampus.avatar} kind="krampus" size={56} />
            <div className="min-w-0 flex-1">
              <div className="label">{copy.lobby.krampusLabel}</div>
              <div className="font-display font-extrabold uppercase">{copy.home.rivalName}</div>
              <motion.div
                key={room.krampusTaunt?.at ?? 0}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-1.5 inline-block rounded-xl rounded-tl-sm bg-surface-2 px-3 py-1.5 text-sm italic"
              >
                “{plainTickers(room.krampusTaunt?.text ?? copy.lobby.krampusDefault)}”
              </motion.div>
            </div>
          </section>
        )}

        <section className="grid grid-cols-3 gap-2">
          {copy.lobby.facts.map((f, i) => (
            <div key={f} className="panel rounded-xl p-3 text-xs leading-snug text-muted">
              <div className="num mb-1 text-[11px] text-faint">0{i + 1}</div>
              {f}
            </div>
          ))}
        </section>
      </main>

      {role === 'player' && !room.playNow && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-hairline bg-background/90 px-4 pt-3 pb-safe backdrop-blur-xl">
          <div className="mx-auto max-w-3xl">
            {isHost ? (
              <Button
                variant="primary"
                size="lg"
                className="w-full"
                onClick={() => {
                  unlockAudio();
                  send({ t: 'start' });
                }}
              >
                {copy.lobby.start}
              </Button>
            ) : (
              <div className="flex h-14 items-center justify-center rounded-2xl bg-surface-1 text-sm text-muted">{copy.lobby.waiting}</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
