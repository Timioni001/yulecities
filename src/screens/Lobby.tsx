import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import type { RoomView } from '../../shared/types.ts';
import { Avatar } from '../components/Avatar.tsx';
import { TopBar } from '../components/TopBar.tsx';
import { fmtClock } from '../lib/format.ts';
import { useServerNow } from '../lib/hooks.ts';
import { send } from '../lib/net.ts';
import { inviteUrl } from '../lib/router.ts';
import { unlockAudio } from '../lib/sound.ts';
import { useGame } from '../lib/store.ts';

export function Lobby({ room }: { room: RoomView }) {
  const you = useGame((s) => s.you);
  const role = useGame((s) => s.role);
  const toast = useGame((s) => s.toast);
  const now = useServerNow();
  const [copied, setCopied] = useState(false);
  const left = room.phaseEndsAt ? room.phaseEndsAt - now : 0;
  const isHost = room.hostId === you;
  const krampus = room.players.find((p) => p.kind === 'krampus');
  const rank = (p: (typeof room.players)[number]) => (p.id === you ? 0 : p.kind === 'human' ? 1 : 2);
  const seated = room.players.filter((p) => p.kind !== 'krampus').sort((a, b) => rank(a) - rank(b));
  const elfSeats = Math.max(0, room.minSeats - room.players.length);

  const copy = async () => {
    const url = inviteUrl(room.code);
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) {
        await navigator.share({ title: 'Sleigh Street', text: `Join my Sleigh Street room ${room.code}`, url });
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
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5 px-4 pb-36 pt-6">
        <section className="glass rounded-3xl p-5 text-center sm:p-7">
          {room.playNow ? (
            <>
              <div className="label">Play now</div>
              <h1 className="mt-1 text-2xl font-extrabold">The elves are lacing their boots</h1>
              <div className="num mt-3 text-6xl font-extrabold text-gold">{Math.max(0, Math.ceil(left / 1000))}</div>
              <p className="mt-2 text-sm text-ink-dim">Draft starts automatically. Get ready to pick fast.</p>
            </>
          ) : (
            <>
              <div className="label">Room code</div>
              <div className="num mt-1 text-5xl font-extrabold tracking-[0.25em] sm:text-6xl">{room.code}</div>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <button onClick={copy} className="h-10 rounded-xl bg-frost/15 px-4 text-sm font-bold text-frost transition active:scale-95">
                  {copied ? 'Link copied ✓' : 'Copy invite link'}
                </button>
                <button
                  onClick={async () => {
                    await navigator.clipboard?.writeText(inviteUrl(room.code, true)).catch(() => {});
                    toast('Spectator link copied');
                  }}
                  className="h-10 rounded-xl bg-panel-2 px-4 text-sm font-semibold text-ink-dim transition active:scale-95"
                >
                  Copy watch link
                </button>
              </div>
              <p className="mt-3 text-xs text-ink-faint">
                Auto-starts in <span className="num font-bold text-ink-dim">{fmtClock(left)}</span>. Empty seats fill with elves.
              </p>
            </>
          )}
        </section>

        <section>
          <div className="mb-2 flex items-center justify-between px-1">
            <div className="label">
              Players {room.players.length}/{room.maxSeats}
            </div>
            {room.spectators > 0 && <div className="text-xs text-ink-dim">👀 {room.spectators} watching</div>}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <AnimatePresence>
              {seated.map((p) => (
                <motion.div
                  key={p.id}
                  layout
                  initial={{ opacity: 0, scale: 0.8, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 26 }}
                  className={`glass relative flex flex-col items-center gap-2 rounded-2xl p-4 ${p.id === you ? 'ring-2 ring-frost' : ''}`}
                >
                  <Avatar avatar={p.avatar} kind={p.kind} size={52} />
                  <div className="w-full truncate text-center text-sm font-bold">{p.name}</div>
                  <div className="text-[11px] text-ink-faint">
                    {p.kind === 'elf' ? 'Elf bot' : p.isHost ? 'Host' : p.id === you ? 'You' : p.connected ? 'Ready' : 'Away'}
                  </div>
                  {p.id === you && <span className="absolute right-2 top-2 rounded-full bg-frost px-1.5 text-[10px] font-bold text-night">YOU</span>}
                </motion.div>
              ))}
            </AnimatePresence>
            {Array.from({ length: elfSeats }).map((_, i) => (
              <div key={`elf-${i}`} className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line-strong p-4 text-center">
                <span className="text-3xl opacity-50">🧝</span>
                <span className="text-[11px] text-ink-faint">An elf takes this seat</span>
              </div>
            ))}
          </div>
        </section>

        {krampus && (
          <section className="glass flex items-center gap-4 rounded-2xl border-krampus/40 p-4">
            <Avatar avatar={krampus.avatar} kind="krampus" size={60} />
            <div className="min-w-0 flex-1">
              <div className="label !text-loss">Always seated</div>
              <div className="font-extrabold">The Krampus</div>
              <motion.div
                key={room.krampusTaunt?.at ?? 0}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-1.5 inline-block rounded-xl rounded-tl-sm bg-krampus/20 px-3 py-1.5 text-sm italic"
              >
                “{room.krampusTaunt?.text ?? 'Another room of victims. Delicious.'}”
              </motion.div>
            </div>
          </section>
        )}

        <section className="grid grid-cols-3 gap-2 text-center text-xs text-ink-dim">
          <div className="glass rounded-xl p-3"><div className="text-lg">🎯</div>5-round snake draft</div>
          <div className="glass rounded-xl p-3"><div className="text-lg">🦌</div>Captain scores x2</div>
          <div className="glass rounded-xl p-3"><div className="text-lg">🎁</div>Gifts stay sealed</div>
        </section>
      </main>

      {role === 'player' && !room.playNow && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-night/90 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-md">
          <div className="mx-auto max-w-3xl">
            {isHost ? (
              <button
                onClick={() => {
                  unlockAudio();
                  send({ t: 'start' });
                }}
                className="candy h-14 w-full rounded-2xl text-lg font-extrabold text-white active:scale-[0.98]"
              >
                Start the draft
              </button>
            ) : (
              <div className="flex h-14 items-center justify-center rounded-2xl bg-panel text-sm font-semibold text-ink-dim">
                Waiting for the host to start…
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
