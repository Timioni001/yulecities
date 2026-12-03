import { Eye, Volume2, VolumeX } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type { RoomView } from '../../shared/types.ts';
import { copy } from '../lib/copy.ts';
import { leaveRoom } from '../lib/net.ts';
import { navigate } from '../lib/router.ts';
import { useGame } from '../lib/store.ts';
import { LogoMark } from './brand.tsx';
import { Button } from './ui/button.tsx';
import { Sheet } from './ui/sheet.tsx';

/** Live dot plus phase name. White, not green: green means a gain. */
export function PhaseTag({ room }: { room: RoomView }) {
  const live = room.phase === 'live';
  return (
    <span className="flex items-center gap-1.5">
      {live && <span className="animate-live-dot size-1.5 rounded-full bg-foreground" aria-hidden="true" />}
      <span className="label !text-[10px] !text-foreground">{copy.phase[room.phase]}</span>
      {room.match > 1 && <span className="label !text-[10px]">· Match {room.match}</span>}
    </span>
  );
}

export function TopBar({ room, right }: { room: RoomView; right?: ReactNode }) {
  const muted = useGame((s) => s.muted);
  const toggleMute = useGame((s) => s.toggleMute);
  const role = useGame((s) => s.role);
  const [confirming, setConfirming] = useState(false);

  const leave = () => {
    leaveRoom();
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-background/85 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4">
        <button
          onClick={() => (room.phase === 'live' && role === 'player' ? setConfirming(true) : leave())}
          aria-label="Leave room and go home"
          className="shrink-0 transition active:scale-95"
        >
          <LogoMark size={30} />
        </button>
        <div className="flex min-w-0 flex-col gap-0.5 leading-none">
          <PhaseTag room={room} />
          <span className="num text-[13px] font-semibold tracking-[0.18em]">{room.code}</span>
        </div>
        {role === 'spectator' && (
          <span className="flex items-center gap-1 rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-semibold text-muted">
            <Eye size={12} /> {copy.common.spectator}
          </span>
        )}
        <div className="ml-auto flex items-center gap-2">
          {right}
          {room.spectators > 0 && (
            <span className="hidden items-center gap-1 text-xs text-muted sm:flex" title={copy.common.watching(room.spectators)}>
              <Eye size={14} /> <span className="num">{room.spectators}</span>
            </span>
          )}
          <Button variant="ghost" size="icon" onClick={toggleMute} aria-label={muted ? copy.common.soundOn : copy.common.soundOff}>
            {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </Button>
        </div>
      </div>

      <Sheet open={confirming} onOpenChange={setConfirming} title={copy.room.leaveTitle} description={copy.room.leaveBody}>
        <div className="flex gap-2">
          <Button size="lg" variant="primary" className="flex-1" onClick={() => setConfirming(false)}>
            {copy.common.stay}
          </Button>
          <Button size="lg" variant="outline" className="flex-1" onClick={leave}>
            {copy.common.leave}
          </Button>
        </div>
      </Sheet>
    </header>
  );
}
