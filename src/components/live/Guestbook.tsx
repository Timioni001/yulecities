// The live guestbook. Entries arrive for everyone in the room at once.
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { copy } from '../../lib/copy.ts';
import { onRoomEvent, room, useRoom } from '../../lib/net.ts';
import { AvatarArt } from '../../retro/pixels.tsx';

function when(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ', ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

export function Guestbook({ prompt, open }: { prompt: string; open: boolean }) {
  const entries = useRoom((s) => s.guestbook);
  const profile = useRoom((s) => s.profile);
  const me = useRoom((s) => s.visitors.find((v) => v.id === s.you));
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(
    () =>
      onRoomEvent((m) => {
        if (m.t !== 'signed') return;
        setBusy(false);
        if (m.ok) {
          setText('');
          toast.success(copy.room.signed);
        } else toast.error(m.reason ?? copy.errors.network);
      }),
    [],
  );

  return (
    <div className="y-panel" id="guestbook">
      <h3 className="y-h" style={{ color: 'inherit' }}>
        Guestbook
      </h3>
      <p className="mt-0 mb-2 italic">{prompt}</p>
      {open ? (
        <form
          className="mb-3 flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim().length < 2 || busy) return;
            setBusy(true);
            room.sign(text.trim());
            setTimeout(() => setBusy(false), 6000);
          }}
        >
          <label className="y-small flex items-center gap-1.5">
            {copy.room.signName} <AvatarArt avatar={profile.avatar} size={16} /> <b>{me?.name ?? profile.name}</b>
          </label>
          <textarea className="y-input" rows={2} maxLength={280} value={text} onChange={(e) => setText(e.target.value)} placeholder={copy.room.signPh} aria-label={copy.room.signPh} />
          <div className="flex items-center justify-between gap-2">
            <span className="y-small opacity-70 num">{text.length}/280</span>
            <button type="submit" className="y-btn" disabled={busy || text.trim().length < 2}>
              {busy ? 'Signing...' : copy.room.sign}
            </button>
          </div>
        </form>
      ) : (
        <p className="y-small">{copy.room.gbClosed}</p>
      )}
      {open && entries.length === 0 ? <p className="y-small">{copy.room.gbEmpty}</p> : null}
      <ul className="m-0 flex list-none flex-col gap-2 p-0" aria-live="polite">
        <AnimatePresence initial={false}>
          {entries.map((e) => (
            <motion.li
              key={e.id}
              layout
              initial={{ opacity: 0, y: -8, backgroundColor: 'rgba(255,255,0,0.45)' }}
              animate={{ opacity: 1, y: 0, backgroundColor: 'rgba(255,255,0,0)' }}
              transition={{ duration: 0.6 }}
              className="border-t-2 border-dashed pt-2"
            >
              <div className="flex items-center gap-1.5 text-[14px]">
                <AvatarArt avatar={e.avatar} size={18} />
                <b>{e.name}</b>
                {e.owner ? <span className="y-small">(page owner)</span> : null}
                {e.city ? <span className="y-small opacity-75">from {e.city}</span> : null}
                <span className="y-small ml-auto opacity-60">{when(e.at)}</span>
              </div>
              <p className="m-0 mt-1" style={{ fontFamily: '"Comic Sans MS", "Comic Neue", cursive' }}>
                {e.text}
              </p>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </div>
  );
}
