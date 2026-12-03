import { Loader2, WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Wordmark } from '../components/brand.tsx';
import { Button } from '../components/ui/button.tsx';
import { copy } from '../lib/copy.ts';
import { joinRoom } from '../lib/net.ts';
import { navigate } from '../lib/router.ts';
import { useGame } from '../lib/store.ts';
import { useGameSounds } from '../lib/useGameSounds.ts';
import { Captain } from './Captain.tsx';
import { Draft } from './Draft.tsx';
import { Live } from './Live.tsx';
import { Lobby } from './Lobby.tsx';
import { Results } from './Results.tsx';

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
      <div className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-5 px-6 text-center">
        <Wordmark size="sm" />
        <span className="mt-6 flex size-14 items-center justify-center rounded-2xl bg-surface-2 text-muted">
          <WifiOff size={26} />
        </span>
        <div>
          <h1 className="font-display text-2xl font-extrabold uppercase">{copy.room.goneTitle}</h1>
          <p className="mt-2 text-sm text-muted">{error}</p>
        </div>
        <Button variant="primary" size="lg" className="w-full" onClick={() => navigate('/')}>
          {copy.room.goneBack}
        </Button>
      </div>
    );
  }

  if (!room || room.code !== code) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 text-muted">
        <Loader2 size={24} className="animate-spin" />
        <p className="text-sm">{copy.room.loading(code)}</p>
      </div>
    );
  }

  return (
    <>
      {status === 'reconnecting' && (
        <div className="fixed inset-x-0 top-0 z-[60] flex items-center justify-center gap-2 bg-foreground py-1 text-xs font-semibold text-background">
          <Loader2 size={12} className="animate-spin" /> {copy.common.reconnecting}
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
