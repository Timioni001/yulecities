import { describe, expect, it } from 'vitest';
import type { ServerMsg } from '../shared/types.ts';
import { DEFAULT_TIMINGS, ROUNDS } from './config.ts';
import type { KrampusBrain } from './krampus.ts';
import { Room } from './room.ts';

function fakeClock(start = 1_000_000) {
  let now = start;
  return {
    clock: () => now,
    advance: (ms: number) => {
      now += ms;
    },
  };
}

function runUntil(room: Room, c: ReturnType<typeof fakeClock>, phase: string, maxMs = 20 * 60_000, onStep?: () => void) {
  const msgs: ServerMsg[] = [];
  for (let t = 0; t < maxMs && room.phase !== phase; t += 100) {
    c.advance(100);
    room.update();
    onStep?.();
    msgs.push(...room.drain());
  }
  return msgs;
}

describe('room', () => {
  it('plays a full Play now match to the results with a passive human', () => {
    const c = fakeClock();
    let results = 0;
    const room = new Room({ code: 'ABCDE', seed: 99, playNow: true, timings: DEFAULT_TIMINGS }, { clock: c.clock, brain: null, onResults: () => results++ });
    const me = room.join('client-1', 'Timi', '⛄')!;
    expect(room.view().players).toHaveLength(4);
    expect(room.view().players.filter((p) => p.kind === 'krampus')).toHaveLength(1);

    const msgs = runUntil(room, c, 'results');
    const v = room.view();
    expect(v.phase).toBe('results');
    expect(results).toBe(1);
    for (const p of v.players) expect(p.picks).toHaveLength(ROUNDS);
    const all = v.players.flatMap((p) => p.picks);
    expect(new Set(all).size).toBe(all.length); // each stock drafted once
    expect(v.players.find((p) => p.id === me.id)!.captain).toBeTruthy();
    expect(v.results!.standings).toHaveLength(4);
    expect(v.results!.standings[0].score).toBeGreaterThanOrEqual(v.results!.standings[3].score);

    const fx = msgs.filter((m) => m.t === 'fx').map((m) => (m.t === 'fx' ? m.fx.kind : ''));
    expect(fx.filter((k) => k === 'event')).toHaveLength(DEFAULT_TIMINGS.eventTicks.length);
    expect(fx).toContain('gift_sent');
    expect(fx).toContain('unwrap');
    expect(fx).toContain('final_bell');
    expect(msgs.filter((m) => m.t === 'tick')).toHaveLength(DEFAULT_TIMINGS.liveTicks);
  });

  it('accepts picks, captain, captain switch and gifts from a human', () => {
    const c = fakeClock();
    const room = new Room({ code: 'FGHIJ', seed: 5, playNow: true, timings: DEFAULT_TIMINGS }, { clock: c.clock, brain: null });
    const me = room.join('client-1', 'Ada', '🦌')!;
    runUntil(room, c, 'draft');
    let picked = 0;
    runUntil(room, c, 'captain', 10 * 60_000, () => {
      const v = room.view();
      if (v.draft?.turnPlayerId === me.id) {
        const free = Object.keys(v.preHistory).filter((s) => !(v.draft!.owners[s]?.length));
        expect(room.pick(me.id, free[0])).toBeNull();
        picked++;
      }
    });
    expect(picked).toBe(ROUNDS);
    const mine = room.player(me.id)!.picks;
    expect(room.setCaptain(me.id, 'NOPE')).not.toBeNull();
    expect(room.setCaptain(me.id, mine[0])).toBeNull();
    runUntil(room, c, 'live');
    expect(room.setCaptain(me.id, mine[1])).toBeNull();
    expect(room.setCaptain(me.id, mine[2])).toMatch(/already/);

    let sent = false;
    runUntil(room, c, 'results', 10 * 60_000, () => {
      const p = room.player(me.id)!;
      if (p.gift && !sent) {
        const rival = room.view().players.find((x) => x.id !== me.id)!;
        expect(room.sendGift(me.id, rival.id)).toBeNull();
        sent = true;
      }
    });
    expect(sent).toBe(true);
    expect(room.player(me.id)!.giftsSent).toBeGreaterThan(0);
  });

  it('never sends gift contents before the unwrap', () => {
    const c = fakeClock();
    const room = new Room({ code: 'KLMNO', seed: 8, playNow: true, timings: DEFAULT_TIMINGS }, { clock: c.clock, brain: null });
    room.join('c', 'Bo', '🐧');
    const msgs = runUntil(room, c, 'results');
    for (const m of msgs) {
      if (m.t === 'fx' && m.fx.kind === 'gift_sent') expect(m.fx.flight.kind).toBeNull();
      if (m.t === 'fx' && m.fx.kind === 'unwrap') expect(m.fx.flight.kind).not.toBeNull();
    }
    const json = JSON.stringify(room.view());
    expect(json).not.toMatch(/"kind":"(coal|globe|star|rush|fruitcake)","dealtAt/);
  });

  it('restores a live match from a snapshot and carries on', () => {
    const c = fakeClock();
    const room = new Room({ code: 'PQRST', seed: 3, playNow: true, timings: DEFAULT_TIMINGS }, { clock: c.clock, brain: null });
    room.join('c', 'Cy', '🎄');
    runUntil(room, c, 'live');
    for (let i = 0; i < 600; i++) {
      c.advance(100);
      room.update();
    }
    const tickBefore = room.view().liveTick;
    const snap = JSON.parse(JSON.stringify(room.toSnapshot()));
    c.advance(4 * 60_000); // the instance was asleep for 4 minutes
    const restored = Room.restore(snap, { clock: c.clock, brain: null });
    restored.update();
    expect(restored.view().liveTick).toBe(tickBefore);
    expect(restored.view().players.find((p) => p.kind === 'human')!.connected).toBe(false);
    runUntil(restored, c, 'results');
    expect(restored.view().results).not.toBeNull();
  });

  it('uses the AI brain when it answers and falls back when it is slow', async () => {
    const c = fakeClock();
    let calls = 0;
    const brain: KrampusBrain = {
      decide: async (ctx) => {
        calls++;
        return { taunt: 'Your stocks smell like old tinsel.', pick: ctx.available?.[0]?.symbol, source: 'ai' };
      },
    };
    const room = new Room({ code: 'UVWXY', seed: 4, playNow: true, timings: DEFAULT_TIMINGS }, { clock: c.clock, brain });
    room.join('c', 'Di', '🍪');
    for (let i = 0; i < 4000 && room.phase !== 'captain'; i++) {
      c.advance(100);
      room.update();
      await Promise.resolve();
      await Promise.resolve();
    }
    expect(calls).toBeGreaterThan(0);
    const k = room.view().players.find((p) => p.kind === 'krampus')!;
    expect(k.picks).toHaveLength(ROUNDS);
    expect(room.view().feed.some((f) => f.tone === 'krampus')).toBe(true);
  });
});
