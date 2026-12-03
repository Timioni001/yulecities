import { ArrowRight, Pencil } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { AVATARS, type DailyEntry } from '../../shared/types.ts';
import { Avatar, KrampusFace } from '../components/avatar.tsx';
import { Wordmark } from '../components/brand.tsx';
import { Button } from '../components/ui/button.tsx';
import { copy } from '../lib/copy.ts';
import { fmtPts, toneClass } from '../lib/format.ts';
import { loadProfile, saveProfile, suggestName } from '../lib/identity.ts';
import { joinRoom } from '../lib/net.ts';
import { navigate } from '../lib/router.ts';
import { unlockAudio } from '../lib/sound.ts';
import { useGame } from '../lib/store.ts';
import { cn } from '../lib/utils.ts';

const rise = (delay: number) => ({
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.25, delay, ease: [0.2, 0.8, 0.2, 1] as const },
});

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
      toast(copy.home.codeError, 'error');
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
      <div className="dot-grid pointer-events-none absolute inset-x-0 top-0 h-[520px] [mask-image:linear-gradient(to_bottom,black,transparent)]" aria-hidden="true" />
      <header className="relative mx-auto flex h-16 w-full max-w-6xl items-center px-5">
        <Wordmark size="sm" />
      </header>

      <main className="relative mx-auto flex w-full max-w-6xl flex-1 flex-col px-5 pb-10 pt-6 sm:pt-12 lg:grid lg:grid-cols-[1.15fr_0.85fr] lg:items-start lg:gap-16 lg:pt-16">
        <section>
          <motion.div {...rise(0)}>
            <span className="label">A live holiday market game</span>
            <h1 className="mt-3 font-display text-[44px] font-extrabold uppercase leading-[0.92] sm:text-[64px] lg:text-[76px]">
              Draft the rally.
              <br />
              <span className="text-faint">Gift the coal.</span>
            </h1>
            <p className="mt-5 max-w-md text-[15px] leading-relaxed text-muted">{copy.brand.pitch}</p>
          </motion.div>

          <motion.div {...rise(0.06)} className="mt-8 flex max-w-md flex-col gap-3">
            <Button variant="primary" size="lg" className="h-16 w-full justify-between rounded-2xl px-6 text-lg" onClick={() => go('playnow')} disabled={busy !== null}>
              <span className="font-display font-extrabold uppercase">{busy === 'playnow' ? copy.home.playNowBusy : copy.home.playNow}</span>
              <ArrowRight size={22} strokeWidth={2.4} />
            </Button>
            <p className="-mt-1 px-1 text-xs text-muted">{copy.home.playNowSub}</p>

            <div className="mt-1 flex gap-2">
              <Button className="flex-1" onClick={() => go('create')} disabled={busy !== null}>
                {busy === 'create' ? copy.home.creating : copy.home.create}
              </Button>
              <form
                className="panel flex h-11 flex-1 items-center rounded-xl pl-3 pr-1"
                onSubmit={(e) => {
                  e.preventDefault();
                  void go('join');
                }}
              >
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/[^a-z]/gi, '').toUpperCase().slice(0, 5))}
                  placeholder={copy.home.codePlaceholder}
                  aria-label={copy.home.codeLabel}
                  autoCapitalize="characters"
                  className="num w-full min-w-0 bg-transparent text-sm font-semibold uppercase tracking-[0.25em] placeholder:normal-case placeholder:tracking-normal placeholder:text-faint focus:outline-none"
                />
                <Button type="submit" size="sm" variant="ghost" className="h-9 text-foreground" disabled={busy !== null || code.length !== 5}>
                  {copy.home.join}
                </Button>
              </form>
            </div>

            <div className="mt-3 flex items-center gap-3">
              <Avatar avatar={profile.avatar} size={36} />
              {editing ? (
                <input
                  autoFocus
                  value={profile.name}
                  maxLength={16}
                  onChange={(e) => update(e.target.value, profile.avatar)}
                  onBlur={() => setEditing(false)}
                  onKeyDown={(e) => e.key === 'Enter' && setEditing(false)}
                  aria-label={copy.home.nameLabel}
                  className="h-9 flex-1 rounded-lg bg-surface-2 px-3 text-sm font-semibold shadow-[inset_0_0_0_1px_var(--hairline-strong)] focus:outline-none"
                />
              ) : (
                <button onClick={() => setEditing(true)} className="flex flex-1 items-center gap-1.5 text-left text-sm text-muted">
                  {copy.home.playingAs} <span className="font-semibold text-foreground">{profile.name}</span>
                  <Pencil size={13} className="text-faint" />
                </button>
              )}
            </div>
            <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="radiogroup" aria-label={copy.home.avatarLabel}>
              {AVATARS.map((a) => (
                <button
                  key={a}
                  role="radio"
                  aria-checked={profile.avatar === a}
                  onClick={() => update(profile.name, a)}
                  className={cn(
                    'flex size-10 shrink-0 items-center justify-center rounded-xl text-xl transition duration-150 active:scale-90',
                    profile.avatar === a ? 'bg-surface-3 shadow-[inset_0_0_0_1.5px_var(--brand)]' : 'bg-surface-1 hover:bg-surface-2',
                  )}
                >
                  {a}
                </button>
              ))}
            </div>
          </motion.div>
        </section>

        <motion.aside {...rise(0.12)} className="mt-12 flex flex-col gap-3 lg:mt-0">
          {/* The rival */}
          <div className="noise overflow-hidden rounded-2xl bg-stage p-5 shadow-[inset_0_0_0_1px_var(--hairline-strong)]">
            <div className="flex items-start gap-4">
              <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-surface-1">
                <KrampusFace size={52} />
              </span>
              <div>
                <div className="label">{copy.home.rivalLabel}</div>
                <div className="font-display text-xl font-extrabold uppercase">{copy.home.rivalName}</div>
                <p className="mt-1 text-sm leading-snug text-muted">{copy.home.rivalBody}</p>
              </div>
            </div>
            <div className="mt-4 rounded-xl rounded-tl-sm bg-surface-1 px-3 py-2 text-sm italic">“{copy.home.rivalQuote}”</div>
          </div>

          {/* How it works */}
          <div className="panel rounded-2xl p-5">
            <div className="label">{copy.home.howLabel}</div>
            <ol className="mt-4 space-y-4">
              {copy.home.steps.map(([title, body], i) => (
                <li key={title} className="flex gap-4">
                  <span className="num pt-0.5 text-xs font-semibold text-faint">0{i + 1}</span>
                  <span className="text-sm leading-snug">
                    <span className="font-semibold">{title}.</span> <span className="text-muted">{body}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>

          {/* Today's best */}
          <div className="panel rounded-2xl p-5">
            <div className="flex items-center justify-between">
              <div className="label">{copy.home.boardLabel}</div>
              <span className="text-[11px] text-faint">{copy.home.boardSub}</span>
            </div>
            {daily === null ? (
              <div className="mt-3 space-y-2">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-7 animate-pulse rounded-md bg-surface-2" />
                ))}
              </div>
            ) : daily.length === 0 ? (
              <p className="mt-3 text-sm text-muted">{copy.home.boardEmpty}</p>
            ) : (
              <ol className="mt-2 divide-y divide-hairline">
                {daily.slice(0, 5).map((e, i) => (
                  <li key={`${e.code}-${e.name}-${i}`} className="flex items-center gap-3 py-2 text-sm">
                    <span className={cn('num w-4 text-xs', i === 0 ? 'text-gold' : 'text-faint')}>{i + 1}</span>
                    <span>{e.avatar}</span>
                    <span className="flex-1 truncate font-medium">{e.name}</span>
                    <span className={cn('num font-semibold', toneClass(e.score))}>{fmtPts(e.score)}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
          <p className="px-1 text-center text-[11px] text-faint">{copy.brand.disclaimer} Runs on Netlify Server.</p>
        </motion.aside>
      </main>
    </div>
  );
}
