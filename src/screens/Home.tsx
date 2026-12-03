import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { AVATARS, type DailyEntry } from '../../shared/types.ts';
import { Avatar, KrampusFace } from '../components/Avatar.tsx';
import { Logo } from '../components/Logo.tsx';
import { TickerTape } from '../components/TickerTape.tsx';
import { loadProfile, saveProfile, suggestName } from '../lib/identity.ts';
import { joinRoom } from '../lib/net.ts';
import { navigate } from '../lib/router.ts';
import { unlockAudio } from '../lib/sound.ts';
import { useGame } from '../lib/store.ts';

export function Home() {
  const [profile, setProfile] = useState(loadProfile);
  const [editing, setEditing] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<null | 'playnow' | 'create' | 'join'>(null);
  const [daily, setDaily] = useState<DailyEntry[] | null>(null);
  const toast = useGame((s) => s.toast);

  useEffect(() => {
    fetch('/api/daily')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setDaily(d?.entries ?? []))
      .catch(() => setDaily([]));
  }, []);

  const update = (name: string, avatar: string) => {
    setProfile({ name, avatar });
    saveProfile(name, avatar);
  };

  const go = async (mode: 'playnow' | 'create' | 'join') => {
    unlockAudio();
    if (mode === 'join' && code.length !== 5) {
      toast('Room codes are 5 letters', 'error');
      return;
    }
    saveProfile(profile.name.trim() || suggestName(profile.avatar), profile.avatar);
    setBusy(mode);
    try {
      const w = await joinRoom(mode, mode === 'join' ? code : undefined);
      navigate(`/r/${w.room.code}`);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not connect', 'error');
      setBusy(null);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <TickerTape />
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-5 pb-10 pt-8 sm:pt-14 lg:grid lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:gap-14">
        <section>
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
            <Logo size="lg" />
            <h1 className="mt-6 text-[34px] font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
              Draft the rally.
              <br />
              <span className="text-ink-dim">Gift the coal.</span>
            </h1>
            <p className="mt-4 max-w-md text-base text-ink-dim">
              A live holiday market for 2 to 8 players. Draft five festive stocks, crown a captain, send rivals mystery gifts and beat
              The Krampus before the final bell.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.08 }}
            className="mt-7 flex flex-col gap-3"
          >
            <button
              onClick={() => go('playnow')}
              disabled={busy !== null}
              className="candy group relative h-16 w-full rounded-2xl text-xl font-extrabold tracking-tight text-white transition active:scale-[0.98] disabled:opacity-70 sm:max-w-md"
            >
              {busy === 'playnow' ? 'Filling the room with elves…' : 'Play now'}
              <span className="absolute bottom-1.5 left-0 right-0 text-[11px] font-semibold tracking-wide text-white/80">
                You vs 2 elves and The Krampus · 7 min
              </span>
            </button>

            <div className="flex w-full gap-2 sm:max-w-md">
              <button
                onClick={() => go('create')}
                disabled={busy !== null}
                className="glass h-12 flex-1 rounded-xl text-sm font-bold text-ink transition hover:border-line-strong active:scale-[0.98]"
              >
                {busy === 'create' ? 'Creating…' : 'Create room'}
              </button>
              <form
                className="glass flex h-12 flex-1 items-center rounded-xl pl-3 pr-1"
                onSubmit={(e) => {
                  e.preventDefault();
                  void go('join');
                }}
              >
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/[^a-z]/gi, '').toUpperCase().slice(0, 5))}
                  placeholder="CODE"
                  aria-label="Room code"
                  autoCapitalize="characters"
                  className="num w-full min-w-0 bg-transparent text-sm font-bold tracking-[0.3em] text-ink placeholder:text-ink-faint focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={busy !== null || code.length !== 5}
                  className="h-10 shrink-0 rounded-lg bg-frost/15 px-3 text-sm font-bold text-frost transition disabled:opacity-40"
                >
                  Join
                </button>
              </form>
            </div>

            <div className="mt-1 flex items-center gap-3 sm:max-w-md">
              <Avatar avatar={profile.avatar} size={36} />
              {editing ? (
                <input
                  autoFocus
                  value={profile.name}
                  maxLength={16}
                  onChange={(e) => update(e.target.value, profile.avatar)}
                  onBlur={() => setEditing(false)}
                  onKeyDown={(e) => e.key === 'Enter' && setEditing(false)}
                  aria-label="Your name"
                  className="h-9 flex-1 rounded-lg border border-line-strong bg-panel px-3 text-sm font-semibold text-ink focus:outline-none"
                />
              ) : (
                <button onClick={() => setEditing(true)} className="flex-1 text-left text-sm text-ink-dim">
                  Playing as <span className="font-bold text-ink">{profile.name}</span> <span className="text-frost">· edit</span>
                </button>
              )}
            </div>
            <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 sm:max-w-md" role="radiogroup" aria-label="Avatar">
              {AVATARS.map((a) => (
                <button
                  key={a}
                  role="radio"
                  aria-checked={profile.avatar === a}
                  onClick={() => update(profile.name, a)}
                  className={`flex size-10 shrink-0 items-center justify-center rounded-xl text-xl transition ${
                    profile.avatar === a ? 'bg-frost/20 ring-2 ring-frost' : 'bg-panel/70 hover:bg-panel-2'
                  }`}
                >
                  {a}
                </button>
              ))}
            </div>
          </motion.div>
        </section>

        <motion.aside
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.15 }}
          className="mt-10 flex flex-col gap-4 lg:mt-0"
        >
          <div className="glass relative overflow-hidden rounded-2xl p-5">
            <div className="flex items-start gap-3">
              <div className="shrink-0 rounded-full bg-krampus/20 p-1">
                <KrampusFace size={52} />
              </div>
              <div>
                <div className="label !text-loss">Your rival</div>
                <div className="text-lg font-extrabold">The Krampus</div>
                <p className="mt-0.5 text-sm text-ink-dim">
                  An AI agent running on the server. It drafts, it targets the leader with gifts, and it will not shut up.
                </p>
              </div>
            </div>
            <div className="mt-4 rounded-xl rounded-tl-sm bg-krampus/15 px-3 py-2 text-sm italic text-ink">
              “Your portfolio smells like wet reindeer.”
            </div>
          </div>

          <div className="glass rounded-2xl p-5">
            <div className="label">How it works</div>
            <ol className="mt-3 space-y-3 text-sm">
              {[
                ['🎯', 'Draft', 'Snake draft five stocks from 24 fictional holiday companies. 8 seconds a pick.'],
                ['🦌', 'Captain', 'The antler armband doubles one pick. You can move it once.'],
                ['🎁', 'Gift', 'You get sealed gifts to give away unopened. Coal? Or a backfiring Golden Star?'],
                ['🔔', 'Final bell', 'Five minutes of live market, holiday events and chaos. Top score wins.'],
              ].map(([e, t, d]) => (
                <li key={t} className="flex gap-3">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-panel-2 text-base">{e}</span>
                  <span>
                    <span className="font-bold text-ink">{t}.</span> <span className="text-ink-dim">{d}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>

          <div className="glass rounded-2xl p-5">
            <div className="flex items-center justify-between">
              <div className="label">Today&apos;s best matches</div>
              <span className="text-[11px] text-ink-faint">All rooms</span>
            </div>
            {daily === null ? (
              <div className="mt-3 h-16 animate-pulse rounded-lg bg-panel-2/60" />
            ) : daily.length === 0 ? (
              <p className="mt-3 text-sm text-ink-dim">No scores yet today. The top spot is yours to take.</p>
            ) : (
              <ol className="mt-2 divide-y divide-line">
                {daily.slice(0, 5).map((e, i) => (
                  <li key={`${e.code}-${e.name}-${i}`} className="flex items-center gap-3 py-2 text-sm">
                    <span className="num w-5 text-ink-faint">{i + 1}</span>
                    <span>{e.avatar}</span>
                    <span className="flex-1 truncate font-semibold">{e.name}</span>
                    <span className={`num font-bold ${e.score >= 0 ? 'text-gain' : 'text-loss'}`}>
                      {e.score > 0 ? '+' : ''}
                      {e.score.toLocaleString('en-US')}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </div>
          <p className="text-center text-[11px] text-ink-faint">
            Fictional companies on a simulated market. Not investment advice. Runs on Netlify Server.
          </p>
        </motion.aside>
      </main>
    </div>
  );
}
