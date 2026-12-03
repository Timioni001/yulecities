import { AnimatePresence, motion } from 'motion/react';
import { CHEERS, type RoomView } from '../../shared/types.ts';
import {
  AllSquads,
  CheerLayer,
  Feed,
  GiftFlightLayer,
  GiftSack,
  KrampusBubble,
  Leaderboard,
  MarketBoard,
  MySquad,
  UnwrapCard,
} from '../components/LiveParts.tsx';
import { Num } from '../components/Num.tsx';
import { TopBar } from '../components/TopBar.tsx';
import { fmtClock, ordinal, toneClass } from '../lib/format.ts';
import { useServerNow } from '../lib/hooks.ts';
import { send } from '../lib/net.ts';
import { useGame } from '../lib/store.ts';

const EVENT_EMOJI: Record<string, string> = { rally: '🎅', crash: '😈', strike: '🪧', cocoa: '☕', frenzy: '🛍️', silent: '🌙' };

export function Live({ room }: { room: RoomView }) {
  const you = useGame((s) => s.you);
  const role = useGame((s) => s.role);
  const history = useGame((s) => s.history);
  const now = useServerNow(200);
  const me = room.players.find((p) => p.id === you);
  const left = (room.phaseEndsAt ?? now) - now;
  const total = room.timings.liveTicks * room.timings.tickMs;
  const ranked = room.players.slice().sort((a, b) => b.score - a.score);
  const myRank = me ? ranked.findIndex((p) => p.id === me.id) + 1 : 0;
  const canGift = !!me?.gift;
  const mine = new Set(me?.picks ?? []);
  const event = room.events[room.events.length - 1];

  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar
        room={room}
        right={
          <div className="flex items-center gap-2">
            <span className="hidden text-xs text-ink-dim sm:inline">Final bell</span>
            <span className={`num rounded-lg px-2 py-1 text-sm font-extrabold ${left < 30_000 ? 'bg-loss/20 text-loss' : 'bg-panel text-ink'}`}>
              {fmtClock(left)}
            </span>
          </div>
        }
      />
      {/* Match progress */}
      <div className="h-1 w-full bg-panel">
        <div className="h-full bg-gradient-to-r from-pine via-gain to-gold transition-[width] duration-1000 ease-linear" style={{ width: `${Math.min(100, (1 - left / total) * 100)}%` }} />
      </div>

      {/* Event banner */}
      <div className="sticky top-14 z-30">
        <AnimatePresence>
          {event && (
            <motion.div
              key={event.id}
              initial={{ y: -70, opacity: 0, scale: 0.95 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: -40, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 380, damping: 24 }}
              className="mx-auto max-w-7xl px-4 pt-2"
            >
              <div
                className={`relative overflow-hidden rounded-2xl border px-4 py-3 shadow-xl ${
                  event.kind === 'crash' || event.kind === 'strike'
                    ? 'border-loss/60 bg-[#3a0d18]/95'
                    : event.kind === 'silent'
                      ? 'border-frost/50 bg-[#0d1f3a]/95'
                      : 'border-gold/60 bg-[#33280c]/95'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="text-3xl">{EVENT_EMOJI[event.kind]}</span>
                  <div className="min-w-0 flex-1">
                    <div className="text-base font-extrabold leading-tight">{event.title}</div>
                    <div className="text-xs text-ink-dim">{event.blurb}</div>
                  </div>
                  <span className="num text-xs text-ink-dim">{Math.max(0, Math.ceil((event.endsAt - now) / 1000))}s</span>
                </div>
                <div className="absolute inset-x-0 bottom-0 h-0.5 bg-white/10">
                  <div
                    className="h-full bg-white/60 transition-[width] duration-200 ease-linear"
                    style={{ width: `${Math.max(0, Math.min(100, ((event.endsAt - now) / Math.max(1, event.endsAt - event.startedAt)) * 100))}%` }}
                  />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <main className="mx-auto grid w-full max-w-7xl flex-1 gap-4 px-4 pb-32 pt-4 lg:grid-cols-[320px_1fr_320px] lg:grid-rows-[auto_1fr] lg:items-start">
        {/* Leaderboard: first on mobile, center column on desktop */}
        <section className="lg:col-start-2 lg:row-start-1">
          {me && (
            <div className="mb-3 flex items-end justify-between gap-3 px-1">
              <div>
                <div className="label">Your score</div>
                <Num value={me.score} className={`text-4xl font-extrabold ${toneClass(me.score)}`} signed format={{ maximumFractionDigits: 0 }} />
              </div>
              <div className="text-right">
                <div className="label">Rank</div>
                <div className="num text-2xl font-extrabold">
                  {ordinal(myRank)}
                  <span className="text-sm text-ink-faint">/{room.players.length}</span>
                </div>
              </div>
            </div>
          )}
          <div className="mb-2 flex items-center justify-between px-1">
            <h2 className={`label ${canGift ? '!text-gold' : ''}`}>{canGift ? 'Pick who gets your gift' : 'Leaderboard'}</h2>
            <span className="text-[11px] text-ink-faint">
              {room.nextEventAt ? <>Next event {fmtClock(room.nextEventAt - now)}</> : 'No more events'}
            </span>
          </div>
          <Leaderboard room={room} you={you} canGift={canGift} now={now} />
          <div className="mt-4">
            <KrampusBubble room={room} />
          </div>
        </section>

        {/* Your squad: left column on desktop */}
        <section className="lg:col-start-1 lg:row-span-2 lg:row-start-1">
          {me ? (
            <>
              <h2 className="mb-2 px-1 label">Your squad</h2>
              <MySquad room={room} me={me} history={history} />
            </>
          ) : (
            <>
              <h2 className="mb-2 px-1 label">Every squad</h2>
              <AllSquads room={room} />
            </>
          )}
        </section>

        {/* Market heatmap */}
        <section className="lg:col-start-2 lg:row-start-2">
          <div className="mb-2 px-1 label">Market · all 24 stocks</div>
          <MarketBoard room={room} mine={mine} />
        </section>

        {/* Feed: right column on desktop */}
        <section className="lg:col-start-3 lg:row-span-2 lg:row-start-1">
          <h2 className="mb-2 px-1 label">Market wire</h2>
          <Feed items={room.feed} limit={14} />
        </section>
      </main>

      {/* Bottom bar: the gift sack, or cheers for spectators */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-night/90 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md">
        <div className="mx-auto max-w-3xl">
          {me ? (
            <GiftSack me={me} now={now} room={room} />
          ) : role === 'spectator' ? (
            <div className="flex items-center justify-between gap-1">
              {CHEERS.map((e) => (
                <button
                  key={e}
                  onClick={() => send({ t: 'cheer', emoji: e })}
                  className="flex size-11 items-center justify-center rounded-xl bg-panel text-2xl transition active:scale-90"
                  aria-label={`Cheer ${e}`}
                >
                  {e}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      <GiftFlightLayer />
      <UnwrapCard room={room} />
      <CheerLayer />
    </div>
  );
}
