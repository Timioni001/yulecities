import type { RoomView } from '../../shared/types.ts';
import { CheerBar, CheerLayer, Feed, KrampusLine } from '../components/live/feed.tsx';
import { GiftDock, GiftFlightLayer, UnwrapCard } from '../components/live/gifts.tsx';
import { Leaderboard } from '../components/live/leaderboard.tsx';
import { EventBanner, MarketBoard } from '../components/live/market.tsx';
import { AllSquads, MySquad } from '../components/live/squad.tsx';
import { Num } from '../components/num.tsx';
import { Armband } from '../components/stock.tsx';
import { TopBar } from '../components/top-bar.tsx';
import { copy } from '../lib/copy.ts';
import { fmtClock, ordinal, toneClass } from '../lib/format.ts';
import { useServerNow } from '../lib/hooks.ts';
import { useGame } from '../lib/store.ts';
import { cn } from '../lib/utils.ts';

function SectionHead({ title, aside, className }: { title: string; aside?: React.ReactNode; className?: string }) {
  return (
    <div className={cn('mb-2 flex items-center justify-between gap-2 px-1', className)}>
      <h2 className="label">{title}</h2>
      {aside ? <span className="text-[11px] text-faint">{aside}</span> : null}
    </div>
  );
}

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
  const urgent = left < 30_000;

  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar
        room={room}
        right={
          <span className="flex items-center gap-2">
            <span className="hidden text-xs text-muted sm:inline">{copy.live.finalBell}</span>
            <span className={cn('num rounded-lg bg-surface-2 px-2 py-1 text-sm font-semibold text-brand', urgent && 'animate-urgent text-foreground')}>{fmtClock(left)}</span>
          </span>
        }
      />
      {/* Match clock as a line */}
      <div className="h-[2px] w-full bg-surface-2">
        <div className="h-full bg-foreground/70 transition-[width] duration-1000 ease-linear" style={{ width: `${Math.min(100, (1 - left / total) * 100)}%` }} />
      </div>

      <div className="sticky top-14 z-30">
        <EventBanner event={event} now={now} />
      </div>

      <main className="mx-auto grid w-full max-w-7xl flex-1 gap-5 px-4 pb-32 pt-4 lg:grid-cols-[320px_1fr_300px] lg:grid-rows-[auto_1fr] lg:items-start">
        {/* Scoreboard and table: first on phones, center on desktop */}
        <section className="lg:col-start-2 lg:row-start-1">
          {me && (
            <div className="noise mb-4 overflow-hidden rounded-2xl bg-stage px-4 py-4 shadow-[inset_0_0_0_1px_var(--hairline-strong)]">
              <div className="flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <div className="label">{copy.live.yourScore}</div>
                  <Num value={me.score} className={cn('-ml-0.5 mt-1 font-display text-5xl font-extrabold leading-none', toneClass(me.score))} signed format={{ maximumFractionDigits: 0 }} />
                </div>
                <div className="text-right">
                  <div className="label">{copy.live.rank}</div>
                  <div className="mt-1 font-display text-3xl font-extrabold leading-none">
                    <span className={myRank === 1 ? 'text-gold' : undefined}>{ordinal(myRank)}</span>
                    <span className="num text-sm font-normal text-faint">/{room.players.length}</span>
                  </div>
                </div>
              </div>
              {me.captain && (
                <div className="mt-3 flex items-center gap-2 border-t border-hairline pt-3 text-xs text-muted">
                  <Armband size={16} x3={me.effects.some((e) => e.kind === 'star')} />
                  <span className="num text-foreground">{me.captain}</span>
                  <span>·</span>
                  <Num value={me.pickScores[me.captain] ?? 0} className={cn('text-xs', toneClass(me.pickScores[me.captain] ?? 0))} signed format={{ maximumFractionDigits: 0 }} flash={false} />
                  <span>{copy.common.pts}</span>
                </div>
              )}
            </div>
          )}
          <SectionHead
            title={canGift ? copy.live.pickGiftTarget : copy.live.table}
            aside={room.nextEventAt ? copy.live.nextEvent(fmtClock(room.nextEventAt - now)) : copy.live.noEvents}
            className={canGift ? '[&_h2]:!text-brand' : undefined}
          />
          <Leaderboard room={room} you={you} canGift={canGift} now={now} />
          <div className="mt-4">
            <KrampusLine room={room} />
          </div>
        </section>

        {/* Squad: left column on desktop */}
        <section className="lg:col-start-1 lg:row-span-2 lg:row-start-1">
          {me ? (
            <>
              <SectionHead title={copy.live.squad} />
              <MySquad room={room} me={me} history={history} />
            </>
          ) : (
            <>
              <SectionHead title={copy.live.everySquad} />
              <AllSquads room={room} />
            </>
          )}
        </section>

        {/* Market heatmap */}
        <section className="lg:col-start-2 lg:row-start-2">
          <SectionHead title={copy.live.market} aside={copy.live.marketSub} />
          <MarketBoard room={room} mine={mine} />
        </section>

        {/* Feed: right column on desktop */}
        <section className="lg:col-start-3 lg:row-span-2 lg:row-start-1">
          <SectionHead title={copy.live.wire} />
          <Feed items={room.feed} limit={14} />
        </section>
      </main>

      {/* Bottom dock: your gift, or cheers for spectators */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-hairline bg-background/90 px-3 pt-3 pb-safe backdrop-blur-xl">
        <div className="mx-auto max-w-3xl">{me ? <GiftDock me={me} now={now} room={room} /> : role === 'spectator' ? <CheerBar /> : null}</div>
      </div>

      <GiftFlightLayer />
      <UnwrapCard room={room} />
      <CheerLayer />
    </div>
  );
}
