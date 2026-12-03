import type { EventKind } from '../shared/types.ts';
import type { MarketModifier } from './market.ts';

export interface EventDef {
  kind: EventKind;
  title: string;
  blurb: string;
  emoji: string;
  ticks: number;
  modifier: Omit<MarketModifier, 'untilTick'> | null;
  /** Instant drop range for Krampus Crash. */
  shock?: [number, number];
}

export const EVENTS: Record<EventKind, EventDef> = {
  rally: {
    kind: 'rally',
    title: 'Santa Claus Rally',
    blurb: 'Every stock drifts up for 20s',
    emoji: '🎅',
    ticks: 20,
    modifier: { drift: 0.0012 },
  },
  crash: {
    kind: 'crash',
    title: 'Krampus Crash',
    blurb: 'Every stock drops 3% to 6% right now',
    emoji: '😈',
    ticks: 1,
    modifier: null,
    shock: [-0.06, -0.03],
  },
  strike: {
    kind: 'strike',
    title: 'Elf Strike',
    blurb: 'Toys sink for 30s',
    emoji: '🪧',
    ticks: 30,
    modifier: { sector: 'Toys', drift: -0.0016 },
  },
  cocoa: {
    kind: 'cocoa',
    title: 'Cocoa Shortage',
    blurb: 'Food spikes for 20s',
    emoji: '☕',
    ticks: 20,
    modifier: { sector: 'Food', drift: 0.0025 },
  },
  frenzy: {
    kind: 'frenzy',
    title: 'Boxing Day Frenzy',
    blurb: 'Volatility doubles for 30s',
    emoji: '🛍️',
    ticks: 30,
    modifier: { volMult: 2 },
  },
  silent: {
    kind: 'silent',
    title: 'Silent Night',
    blurb: 'The market freezes for 10s. Only gifts move scores',
    emoji: '🌙',
    ticks: 10,
    modifier: { freeze: true },
  },
};

export const EVENT_ORDER: EventKind[] = ['rally', 'crash', 'strike', 'cocoa', 'frenzy', 'silent'];
