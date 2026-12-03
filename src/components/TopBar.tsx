import type { RoomView } from '../../shared/types.ts';
import { LogoMark } from './Logo.tsx';
import { leaveRoom } from '../lib/net.ts';
import { navigate } from '../lib/router.ts';
import { useGame } from '../lib/store.ts';

const PHASE_LABEL: Record<RoomView['phase'], string> = {
  lobby: 'Lobby',
  draft: 'Draft',
  captain: 'Captain',
  live: 'Live market',
  results: 'Results',
};

export function TopBar({ room, right }: { room: RoomView; right?: React.ReactNode }) {
  const muted = useGame((s) => s.muted);
  const toggleMute = useGame((s) => s.toggleMute);
  const role = useGame((s) => s.role);
  const leave = () => {
    if (room.phase === 'live' && role === 'player' && !confirm('Leave the match? The server will play your seat until the bell.')) return;
    leaveRoom();
    navigate('/');
  };
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-night/80 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4">
        <button onClick={leave} aria-label="Leave room and go home" className="shrink-0">
          <LogoMark size={30} />
        </button>
        <div className="flex min-w-0 flex-col leading-tight">
          <span className="label !text-[10px]">{PHASE_LABEL[room.phase]}{room.match > 1 ? ` · Match ${room.match}` : ''}</span>
          <span className="num text-sm font-bold tracking-[0.2em]">{room.code}</span>
        </div>
        {role === 'spectator' && (
          <span className="rounded-full bg-frost/15 px-2 py-0.5 text-[11px] font-bold text-frost">Watching</span>
        )}
        <div className="ml-auto flex items-center gap-2">
          {right}
          {room.spectators > 0 && (
            <span className="hidden items-center gap-1 text-xs text-ink-dim sm:flex" title="Spectators">
              👀 <span className="num">{room.spectators}</span>
            </span>
          )}
          <button
            onClick={toggleMute}
            aria-label={muted ? 'Turn sound on' : 'Mute sound'}
            className="flex size-9 items-center justify-center rounded-lg bg-panel/70 text-base transition hover:bg-panel-2"
          >
            {muted ? '🔇' : '🔔'}
          </button>
        </div>
      </div>
    </header>
  );
}
