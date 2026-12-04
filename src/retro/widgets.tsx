// Small 1999 widgets used on every gift page.
import { Pause, Play } from 'lucide-react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { TUNE_NAMES, TUNES, type Tune } from '../../shared/hoods.ts';
import { copy } from '../lib/copy.ts';
import { useReducedMotion } from '../lib/hooks.ts';
import { ConstructionSign } from './pixels.tsx';
import { player } from './sound.ts';

export function Marquee({ text }: { text: string }) {
  return (
    <div className="y-marquee" role="marquee" aria-label={text}>
      <span aria-hidden="true">{text}</span>
    </div>
  );
}

/** Beveled odometer. Digits roll when the count changes. */
export function HitCounter({ hits }: { hits: number }) {
  const digits = String(Math.max(0, hits)).padStart(6, '0').split('');
  return (
    <span className="y-counter" aria-label={`${hits} visitors`}>
      {digits.map((d, i) => (
        <span key={`${i}-${d}`} className="y-digit">
          {d}
        </span>
      ))}
    </span>
  );
}

/** 88x31 buttons. Original art, no real logos. */
export function Badges() {
  const list: { b: readonly string[]; bg: string; ink: string; hi: string }[] = [
    { b: copy.badges.netscape, bg: '#000080', ink: '#fff', hi: '#ff0' },
    { b: copy.badges.guestbook, bg: '#c00000', ink: '#fff', hi: '#ffff80' },
    { b: copy.badges.yule, bg: '#003a00', ink: '#cfc', hi: '#ffd700' },
    { b: copy.badges.handmade, bg: '#ffffff', ink: '#000', hi: '#c00000' },
  ];
  return (
    <div className="flex flex-wrap justify-center gap-2">
      {list.map(({ b, bg, ink, hi }) => (
        <span key={b[1]} className="y-badge" style={{ '--b-bg': bg, '--b-ink': ink, '--b-hi': hi } as React.CSSProperties}>
          {b[0]}
          <b>{b[1]}</b>
        </span>
      ))}
    </div>
  );
}

export function UnderConstruction({ label = 'UNDER CONSTRUCTION' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-2">
      <ConstructionSign size={40} />
      <span className="y-blink font-bold" style={{ fontFamily: 'VT323, monospace', fontSize: 26, color: 'var(--y-head)' }}>
        {label}
      </span>
      <ConstructionSign size={40} />
    </div>
  );
}

function usePlayer() {
  return useSyncExternalStore(
    (fn) => player.subscribe(fn),
    () => (player.playing ? player.tune : null),
  );
}

/** Play/pause chiptune box. Never autoplays. Owners can pick the tune. */
export function TunePlayer({ tune, canChange, onChange }: { tune: Tune; canChange?: boolean; onChange?: (t: Tune) => void }) {
  const playing = usePlayer();
  const on = playing === tune;
  useEffect(() => () => player.stop(), []);
  useEffect(() => {
    if (playing && playing !== tune) player.play(tune);
  }, [tune, playing]);
  return (
    <div className="y-panel flex flex-wrap items-center gap-2" style={{ padding: '8px 10px' }}>
      <button type="button" className="y-btn inline-flex items-center gap-1.5" onClick={() => (on ? player.stop() : player.play(tune))} aria-pressed={on}>
        {on ? <Pause size={14} /> : <Play size={14} />}
        {on ? 'Pause' : 'Play'}
      </button>
      <span className="y-small">
        <b>MIDI:</b> {TUNE_NAMES[tune]}
        {on ? <span className="y-blink"> &#9835;</span> : null}
      </span>
      {canChange && onChange ? (
        <select className="y-input ml-auto w-auto" style={{ width: 'auto', fontSize: 14 }} value={tune} onChange={(e) => onChange(e.target.value as Tune)} aria-label="Change the tune">
          {TUNES.map((t) => (
            <option key={t} value={t}>
              {TUNE_NAMES[t]}
            </option>
          ))}
        </select>
      ) : null}
    </div>
  );
}

/** Types text in, one character at a time, the first time it appears. */
export function Typed({ text, animate }: { text: string; animate: boolean }) {
  const reduced = useReducedMotion();
  const [n, setN] = useState(animate && !reduced ? 0 : text.length);
  const first = useRef(text);
  useEffect(() => {
    if (!animate || reduced || first.current !== text) {
      setN(text.length);
      return;
    }
    let i = 0;
    const step = Math.max(1, Math.round(text.length / 40));
    const id = setInterval(() => {
      i += step;
      setN(Math.min(text.length, i));
      if (i >= text.length) clearInterval(id);
    }, 18);
    return () => clearInterval(id);
  }, [text, animate, reduced]);
  return (
    <>
      {text.slice(0, n)}
      {n < text.length ? <span className="y-blink">_</span> : null}
    </>
  );
}

/** Plain-text inline editor for the maker. Commits on blur. */
export function EditableText({ value, onChange, max, label, multiline }: { value: string; onChange: (v: string) => void; max: number; label: string; multiline?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (ref.current && ref.current.textContent !== value) ref.current.textContent = value;
  }, [value]);
  return (
    <span
      ref={ref}
      role="textbox"
      aria-label={label}
      aria-multiline={multiline || undefined}
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      spellCheck
      className="y-edit"
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !multiline) {
          e.preventDefault();
          (e.target as HTMLElement).blur();
        }
      }}
      onBlur={(e) => {
        const t = (e.currentTarget.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
        if (t && t !== value) onChange(t);
        else e.currentTarget.textContent = value;
      }}
    />
  );
}
