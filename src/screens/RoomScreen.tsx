import { useEffect, useState } from 'react';
import { joinRoom } from '../lib/net.ts';
import { navigate } from '../lib/router.ts';
import { useGame } from '../lib/store.ts';
import { useGameSounds } from '../lib/useGameSounds.ts';
import { Draft } from './Draft.tsx';
import { Captain } from './Captain.tsx';
import { Lobby } from './Lobby.tsx';
import { Live } from './Live.tsx';
import { Results } from './Results.tsx';
import { Logo } from '../components/Logo.tsx';

export function RoomScreen({ code, watch }: { code: string; watch: boolean }) {
  const room = useGame((s) => s.room);
  const status = useGame((s) => s.status);
  const [error, setError] = useState<string | null>(null);
  useGameSounds();
  const phase = room?.phase;
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [phase]);

  useEffect(() => {
    if (useGame.getState().room?.code === code) return;
    joinRoom(watch ? 'watch' : 'join', code).catch((e: unknown) => setError(e instanceof Error ? e.message : 'Could not join'));
  }, [code, watch]);

  if (error) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-5 px-6 text-center">
        <Logo />
        <div className="text-5xl">🌨️</div>
        <h1 className="text-2xl font-extrabold">That room melted</h1>
        <p className="text-ink-dim">{error}</p>
        <button onClick={() => navigate('/')} className="candy h-12 w-full rounded-xl font-bold text-white">
          Back to Sleigh Street
        </button>
      </div>
    );
  }

  if (!room || room.code !== code) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4">
        <div className="animate-bounce text-5xl">🛷</div>
        <p className="text-ink-dim">Sledding over to room <span className="num font-bold text-ink">{code}</span>…</p>
      </div>
    );
  }

  return (
    <>
      {status === 'reconnecting' && (
        <div className="fixed inset-x-0 top-0 z-[60] bg-gold py-1 text-center text-xs font-bold text-night">
          Reconnecting to the North Pole…
        </div>
      )}
      {room.phase === 'lobby' && <Lobby room={room} />}
      {room.phase === 'draft' && <Draft room={room} />}
      {room.phase === 'captain' && <Captain room={room} />}
      {room.phase === 'live' && <Live room={room} />}
      {room.phase === 'results' && <Results room={room} />}
    </>
  );
}
