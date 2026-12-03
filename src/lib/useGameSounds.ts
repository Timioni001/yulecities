import { useEffect } from 'react';
import { sfx } from './sound.ts';
import { onFx, onTick, useGame } from './store.ts';

/** Maps server events to sounds. */
export function useGameSounds(): void {
  useEffect(() => {
    let lastBells = 0;
    const offFx = onFx((fx) => {
      const you = useGame.getState().you;
      switch (fx.kind) {
        case 'pick':
          if (fx.playerId === you) sfx.pick();
          else sfx.tap();
          break;
        case 'gift_sent':
          sfx.whoosh();
          break;
        case 'unwrap':
          if (fx.flight.kind === 'coal') sfx.thud();
          else if (fx.flight.kind === 'star') sfx.good();
          else sfx.pop();
          break;
        case 'event':
          if (fx.event.kind === 'crash' || fx.event.kind === 'strike') sfx.alarm();
          else sfx.bells();
          break;
        case 'final_bell':
          sfx.chime();
          break;
        case 'deal':
          if (you && fx.playerIds.includes(you)) sfx.bells();
          break;
      }
    });
    const offTick = onTick((tick, prev) => {
      const you = useGame.getState().you;
      if (!you || !prev) return;
      const before = prev.players.find((p) => p.id === you)?.score ?? 0;
      const after = tick.scores[you]?.score ?? before;
      if (after - before >= 60 && Date.now() - lastBells > 5000) {
        lastBells = Date.now();
        sfx.bells();
      }
    });
    return () => {
      offFx();
      offTick();
    };
  }, []);
}
