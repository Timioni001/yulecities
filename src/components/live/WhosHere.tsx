// Who's here: pixel sprites with their city. Tap someone to throw a snowball.
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { IdentitySheet } from './IdentitySheet.tsx';
import { copy } from '../../lib/copy.ts';
import { room, useRoom } from '../../lib/net.ts';
import { AvatarArt } from '../../retro/pixels.tsx';
import { blip } from '../../retro/sound.ts';

export function WhosHere() {
  const visitors = useRoom((s) => s.visitors);
  const you = useRoom((s) => s.you);
  const status = useRoom((s) => s.status);
  const [edit, setEdit] = useState(false);
  return (
    <div className="y-panel">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="y-h" style={{ color: 'inherit', fontSize: 19 }}>
          Who&apos;s here <span className="y-small">({copy.room.here(visitors.length)})</span>
        </h3>
        {status !== 'open' ? <span className="y-small y-blink">{copy.room.offline}</span> : null}
      </div>
      <ul className="flex flex-wrap gap-2" aria-live="polite">
        <AnimatePresence initial={false}>
          {visitors.map((v) => {
            const me = v.id === you;
            return (
              <motion.li key={v.id} layout initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.6 }} transition={{ duration: 0.2 }}>
                <button
                  type="button"
                  data-visitor={v.id}
                  onClick={() => {
                    if (me) return setEdit(true);
                    room.snowball(v.id);
                    blip(660);
                  }}
                  className="flex items-center gap-1.5 border-2 border-dotted bg-white/40 px-1.5 py-1 text-left"
                  style={{ borderColor: me ? 'var(--y-accent)' : undefined }}
                  title={me ? 'Change your name and sprite' : `Throw a snowball at ${v.name}`}
                >
                  <AvatarArt avatar={v.avatar} size={26} />
                  <span className="leading-tight">
                    <span className="block text-[14px] font-bold">
                      {v.name}
                      {me ? ` (${copy.room.you})` : ''}
                      {v.owner ? ' ★' : ''}
                    </span>
                    <span className="block text-[12px] opacity-75">{v.city ? `from ${v.city}` : 'somewhere snowy'}</span>
                  </span>
                </button>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
      <IdentitySheet open={edit} onOpenChange={setEdit} />
      {visitors.length > 1 ? <p className="y-small mt-2 mb-0 opacity-80">{copy.room.throwHint}</p> : null}
    </div>
  );
}
