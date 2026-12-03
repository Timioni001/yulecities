import type { Timings } from '../shared/types.ts';

export const MIN_SEATS = 4;
export const MAX_SEATS = 8;
export const ROUNDS = 5;
export const PRICE_FLOOR = 50;
export const PRICE_CEIL = 200;
export const KICKOFF_PRICE = 100;
export const PRE_HISTORY_POINTS = 40;
/** Shared per-tick shock for each sector. Adds correlation inside a sector. */
export const SECTOR_VOL = 0.0012;
/** Tiny upward drift so the average stock ends a match slightly green. */
export const BASE_DRIFT = 0.00003;
export const FEED_LIMIT = 40;

export const DEFAULT_TIMINGS: Timings = {
  lobbyMs: 60_000,
  playNowLobbyMs: 5_000,
  rematchLobbyMs: 15_000,
  pickMs: 8_000,
  captainMs: 10_000,
  tickMs: 1_000,
  liveTicks: 300,
  eventTicks: [40, 100, 160, 220, 280],
  giftDealTicks: [15, 90, 165, 240],
  giftHoldMs: 20_000,
  unwrapMs: 3_000,
  botPickMinMs: 900,
  botPickMaxMs: 2_000,
  krampusLoopTicks: 10,
};

/** A 90-second match for local testing (SLEIGH_FAST=1). */
export const FAST_TIMINGS: Timings = {
  ...DEFAULT_TIMINGS,
  lobbyMs: 20_000,
  playNowLobbyMs: 3_000,
  rematchLobbyMs: 5_000,
  pickMs: 5_000,
  captainMs: 6_000,
  liveTicks: 90,
  eventTicks: [12, 35, 58, 80],
  giftDealTicks: [6, 40, 70],
  botPickMinMs: 400,
  botPickMaxMs: 900,
};

export function timingsFromEnv(env: Record<string, string | undefined>): Timings {
  return env.SLEIGH_FAST === '1' ? FAST_TIMINGS : DEFAULT_TIMINGS;
}
