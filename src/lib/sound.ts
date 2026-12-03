// Every sound is synthesized with Web Audio. No audio files, all original.

import { useGame } from './store.ts';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;

function audio(): AudioContext | null {
  if (useGame.getState().muted) return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** Call from a user gesture so iOS lets audio play later. */
export function unlockAudio(): void {
  audio();
}

function tone(
  freq: number,
  start: number,
  dur: number,
  opts: { type?: OscillatorType; gain?: number; endFreq?: number; attack?: number } = {},
): void {
  const c = ctx!;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = opts.type ?? 'sine';
  osc.frequency.setValueAtTime(freq, start);
  if (opts.endFreq) osc.frequency.exponentialRampToValueAtTime(opts.endFreq, start + dur);
  const peak = opts.gain ?? 0.2;
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(peak, start + (opts.attack ?? 0.005));
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(g).connect(master!);
  osc.start(start);
  osc.stop(start + dur + 0.05);
}

function noise(start: number, dur: number, gain: number, filterFreq: number, type: BiquadFilterType = 'bandpass'): void {
  const c = ctx!;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.value = filterFreq;
  f.Q.value = 1.2;
  const g = c.createGain();
  g.gain.value = gain;
  src.connect(f).connect(g).connect(master!);
  src.start(start);
}

export const sfx = {
  /** Sleigh bells: a cluster of bright jingles. */
  bells() {
    const c = audio();
    if (!c) return;
    const t = c.currentTime;
    for (let i = 0; i < 7; i++) {
      const at = t + i * 0.045 + Math.random() * 0.02;
      const f = 2400 + Math.random() * 1600;
      tone(f, at, 0.18, { type: 'triangle', gain: 0.05 });
      tone(f * 1.5, at, 0.12, { type: 'sine', gain: 0.03 });
      noise(at, 0.06, 0.05, 7000, 'highpass');
    }
  },
  /** Coal: a low thud. */
  thud() {
    const c = audio();
    if (!c) return;
    const t = c.currentTime;
    tone(140, t, 0.35, { type: 'sine', gain: 0.6, endFreq: 45 });
    noise(t, 0.12, 0.25, 300, 'lowpass');
  },
  /** Final bell: struck bell partials. */
  chime() {
    const c = audio();
    if (!c) return;
    const t = c.currentTime;
    for (const [mult, g, d] of [
      [1, 0.25, 2.2],
      [2.76, 0.12, 1.6],
      [5.4, 0.06, 1.1],
      [8.93, 0.03, 0.7],
    ] as const) {
      tone(523.25 * mult, t, d, { gain: g, attack: 0.002 });
      tone(659.25 * mult, t + 0.35, d, { gain: g * 0.8, attack: 0.002 });
    }
  },
  pick() {
    const c = audio();
    if (!c) return;
    const t = c.currentTime;
    tone(880, t, 0.08, { type: 'triangle', gain: 0.12 });
    tone(1320, t + 0.05, 0.1, { type: 'triangle', gain: 0.1 });
  },
  tap() {
    const c = audio();
    if (!c) return;
    tone(1200, c.currentTime, 0.05, { type: 'sine', gain: 0.06 });
  },
  whoosh() {
    const c = audio();
    if (!c) return;
    noise(c.currentTime, 0.45, 0.35, 1200, 'bandpass');
  },
  pop() {
    const c = audio();
    if (!c) return;
    const t = c.currentTime;
    tone(300, t, 0.15, { type: 'square', gain: 0.08, endFreq: 900 });
    noise(t, 0.08, 0.2, 2500);
  },
  good() {
    const c = audio();
    if (!c) return;
    const t = c.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, t + i * 0.08, 0.3, { type: 'triangle', gain: 0.1 }));
  },
  alarm() {
    const c = audio();
    if (!c) return;
    const t = c.currentTime;
    tone(220, t, 0.25, { type: 'sawtooth', gain: 0.08, endFreq: 160 });
    tone(196, t + 0.22, 0.3, { type: 'sawtooth', gain: 0.08, endFreq: 140 });
  },
  tick() {
    const c = audio();
    if (!c) return;
    tone(1800, c.currentTime, 0.03, { type: 'square', gain: 0.03 });
  },
};
