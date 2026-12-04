// Original chiptunes and a synthesized dial-up handshake, all made with
// WebAudio. Nothing plays until someone presses a button.

import type { Tune } from '../../shared/hoods.ts';

let ctx: AudioContext | null = null;
function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx ??= new AC();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

const NOTE: Record<string, number> = {};
['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'].forEach((n, i) => {
  for (let o = 2; o <= 6; o++) NOTE[`${n}${o}`] = 440 * Math.pow(2, (i - 9 + (o - 4) * 12) / 12);
});

interface Song {
  bpm: number;
  wave: OscillatorType;
  /** Melody in eighth notes. "-" holds, "." rests. */
  lead: string;
  bass: string;
}

// All four tunes are our own short loops.
const SONGS: Record<Tune, Song> = {
  'jingle-pop': {
    bpm: 150,
    wave: 'square',
    lead: 'E5 E5 G5 E5 C5 - D5 . E5 E5 G5 A5 G5 - . . A5 A5 G5 E5 F5 - D5 . E5 D5 C5 D5 C5 - . .',
    bass: 'C3 . G3 . C3 . G3 . A2 . E3 . A2 . E3 . F2 . C3 . G2 . D3 . C3 . G2 . C3 . . .',
  },
  snowfall: {
    bpm: 100,
    wave: 'triangle',
    lead: 'G4 - B4 D5 - B4 A4 - . E5 - D5 B4 - . . C5 - B4 A4 - G4 F#4 - A4 G4 - - - . .',
    bass: 'G2 - - D3 - - E2 - - B2 - - C3 - - G2 - - D3 - - D2 - - G2 - - - - -',
  },
  workshop: {
    bpm: 132,
    wave: 'square',
    lead: 'A4 C5 E5 C5 A4 . G4 . A4 C5 E5 G5 E5 . . . F5 E5 D5 C5 D5 . E5 . C5 B4 A4 B4 A4 . . .',
    bass: 'A2 A2 . A2 E3 . A2 . A2 A2 . A2 G2 . G2 . F2 F2 . F2 C3 . F2 . E2 E2 . E2 B2 . E2 .',
  },
  aurora: {
    bpm: 84,
    wave: 'sine',
    lead: 'E5 - - B4 - - C#5 - - A4 - - B4 - - - - - E5 - - F#5 - - G#5 - - E5 - - - - -',
    bass: 'E3 - - - - - A2 - - - - - B2 - - - - - E3 - - - - - C#3 - - - - - B2 - - - - -',
  },
};

class Player {
  private timer: ReturnType<typeof setInterval> | null = null;
  private step = 0;
  private nextAt = 0;
  private master: GainNode | null = null;
  tune: Tune | null = null;
  private listeners = new Set<() => void>();

  get playing(): boolean {
    return this.timer !== null;
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private notify() {
    for (const fn of this.listeners) fn();
  }

  play(tune: Tune): void {
    const ac = audio();
    if (!ac) return;
    this.stop(false);
    this.tune = tune;
    this.master = ac.createGain();
    this.master.gain.value = 0.07;
    this.master.connect(ac.destination);
    this.step = 0;
    this.nextAt = ac.currentTime + 0.05;
    const song = SONGS[tune];
    const lead = song.lead.split(' ');
    const bass = song.bass.split(' ');
    const len = Math.max(lead.length, bass.length);
    const eighth = 60 / song.bpm / 2;
    const hold = (arr: string[], i: number) => {
      let n = 1;
      while (arr[(i + n) % arr.length] === '-' && n < 8) n++;
      return n;
    };
    const tick = () => {
      while (this.nextAt < ac.currentTime + 0.25) {
        const i = this.step % len;
        const l = lead[i % lead.length];
        const b = bass[i % bass.length];
        if (NOTE[l]) this.note(ac, NOTE[l], this.nextAt, eighth * hold(lead, i % lead.length) * 0.92, song.wave, 1);
        if (NOTE[b]) this.note(ac, NOTE[b], this.nextAt, eighth * hold(bass, i % bass.length) * 0.9, 'triangle', 1.3);
        this.nextAt += eighth;
        this.step++;
      }
    };
    tick();
    this.timer = setInterval(tick, 60);
    this.notify();
  }

  private note(ac: AudioContext, freq: number, at: number, dur: number, wave: OscillatorType, vol: number) {
    if (!this.master) return;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = wave;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(vol, at + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, at + Math.max(0.05, dur));
    o.connect(g).connect(this.master);
    o.start(at);
    o.stop(at + dur + 0.05);
  }

  stop(notify = true): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    if (this.master && ctx) {
      const m = this.master;
      m.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
      setTimeout(() => m.disconnect(), 200);
    }
    this.master = null;
    if (notify) this.notify();
  }
}

export const player = new Player();

/** About two seconds of modem handshake: dial tones, a screech, static. */
export function playDialUp(): void {
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + 0.02;
  const out = ac.createGain();
  out.gain.value = 0.08;
  out.connect(ac.destination);
  const tone = (f: number, start: number, dur: number, type: OscillatorType = 'sine', vol = 1) => {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.value = f;
    g.gain.setValueAtTime(vol, t + start);
    g.gain.setValueAtTime(0, t + start + dur);
    o.connect(g).connect(out);
    o.start(t + start);
    o.stop(t + start + dur + 0.02);
    return o;
  };
  // DTMF digits
  const dtmf = [
    [697, 1209],
    [770, 1336],
    [852, 1477],
    [941, 1336],
    [697, 1477],
  ];
  dtmf.forEach(([a, b], i) => {
    tone(a, i * 0.09, 0.07);
    tone(b, i * 0.09, 0.07);
  });
  // Answer tone, then the warble
  tone(2100, 0.55, 0.35, 'sine', 0.8);
  const w = tone(1200, 0.95, 0.6, 'square', 0.5);
  w.frequency.setValueAtTime(1200, t + 0.95);
  for (let i = 0; i < 12; i++) w.frequency.setValueAtTime(i % 2 ? 2400 : 980, t + 0.95 + i * 0.05);
  // Static
  const len = Math.floor(ac.sampleRate * 0.5);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * 0.6;
  const noise = ac.createBufferSource();
  noise.buffer = buf;
  const ng = ac.createGain();
  ng.gain.setValueAtTime(0.5, t + 1.5);
  ng.gain.linearRampToValueAtTime(0, t + 2);
  noise.connect(ng).connect(out);
  noise.start(t + 1.5);
  setTimeout(() => out.disconnect(), 2600);
}

/** A soft pop for snowballs and sparkles. */
export function blip(freq = 880): void {
  const ac = audio();
  if (!ac) return;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(freq, ac.currentTime);
  o.frequency.exponentialRampToValueAtTime(freq / 2, ac.currentTime + 0.12);
  g.gain.setValueAtTime(0.06, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.14);
  o.connect(g).connect(ac.destination);
  o.start();
  o.stop(ac.currentTime + 0.15);
}
