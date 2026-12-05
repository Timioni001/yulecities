// Gift circles: Secret Santa where the server keeps the secret. Each member
// streams their own view, so the page only ever holds what they may see.
import { ArrowRight, Check, Copy, Gift, Lock, Send, Share2, ShoppingBag, Sparkles, Trash2, Users, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import QRCode from 'qrcode';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import type { CircleOp, CircleView, ThreadMsg } from '../../shared/circle.ts';
import { AVATARS, type Avatar } from '../../shared/hoods.ts';
import type { Product } from '../../shared/types.ts';
import { Pines } from '../components/festive/Pines.tsx';
import { Snowfall } from '../components/festive/Snowfall.tsx';
import { FestiveHeading, Footer, TopBar } from '../components/Shell.tsx';
import { CalendarLink, NotifyButton } from '../components/NotifyButton.tsx';
import { Button } from '../components/ui/button.tsx';
import { ApiError, circleApi } from '../lib/api.ts';
import { celebrate } from '../lib/confetti.ts';
import { copy } from '../lib/copy.ts';
import { countdown, useNow } from '../lib/hooks.ts';
import { loadProfile } from '../lib/identity.ts';
import { room } from '../lib/net.ts';
import { absolute, navigate } from '../lib/router.ts';
import { cn } from '../lib/utils.ts';
import { AvatarArt } from '../retro/pixels.tsx';

const c = copy.circle;
const inputCls =
  'h-12 w-full rounded-[14px] border border-line bg-bg-2 px-4 text-[16px] text-ink placeholder:text-ink-3 outline-none transition-[border-color,box-shadow] focus:border-line-2 focus:shadow-[0_0_0_4px_rgb(246_185_79/0.12)]';

// --- This device's circles ---------------------------------------------------

interface Saved {
  id: string;
  name: string;
}
const tokenKey = (id: string) => `yc:circle:${id}`;
function read<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, v: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    // private mode
  }
}
const savedToken = (id: string) => read<string | null>(tokenKey(id), null);
const myCircles = () => read<Saved[]>('yc:circles', []);
function remember(id: string, token: string, name: string): void {
  write(tokenKey(id), token);
  write('yc:circles', [{ id, name }, ...myCircles().filter((x) => x.id !== id)].slice(0, 12));
}

const errText = (err: unknown) => (err instanceof ApiError ? err.message : copy.errors.network);

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}
function localInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}
function defaultReveal(): string {
  const d = new Date();
  d.setDate(d.getDate() + 14);
  d.setHours(18, 0, 0, 0);
  return localInput(d.toISOString());
}

// --- Screen ------------------------------------------------------------------

export function Circle({ id }: { id: string | null }) {
  useEffect(() => room.enter(null), []);
  useEffect(() => {
    document.title = `${c.tag} · ${copy.brand}`;
  }, []);
  return (
    <div className="min-h-dvh">
      <TopBar />
      <main>{id ? <CircleRoom key={id} id={id} /> : <Start />}</main>
      <Footer />
    </div>
  );
}

function Band({ children }: { children: ReactNode }) {
  return (
    <section className="px-3 pt-3 sm:px-5 sm:pt-5">
      <div className="holly-band relative mx-auto max-w-6xl overflow-hidden rounded-[36px] px-6 pb-20 pt-12 sm:px-12 sm:pb-24 sm:pt-16">
        <Snowfall />
        <Pines className="h-28 sm:h-36" />
        <div className="relative">{children}</div>
      </div>
    </section>
  );
}

// --- Start a circle -----------------------------------------------------------

function AvatarPick({ value, onChange }: { value: Avatar; onChange: (a: Avatar) => void }) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={c.avatarLabel}>
      {AVATARS.map((a) => (
        <button
          key={a}
          type="button"
          role="radio"
          aria-checked={value === a}
          aria-label={a}
          onClick={() => onChange(a)}
          className={cn('grid size-12 place-items-center rounded-[14px] border-2 bg-bg-2 transition-[border-color,transform] active:scale-95', value === a ? 'border-gold' : 'border-line hover:border-line-2')}
        >
          <AvatarArt avatar={a} size={30} />
        </button>
      ))}
    </div>
  );
}

function Field({ label, hint, htmlFor, children }: { label: string; hint?: string; htmlFor: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={htmlFor} className="text-[14px] font-medium">
        {label}
      </label>
      {children}
      {hint ? <p className="text-[13px] text-ink-3">{hint}</p> : null}
    </div>
  );
}

const splitLoves = (s: string) =>
  s
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, 5);

function Start() {
  const profile = loadProfile();
  const [name, setName] = useState('');
  const [budget, setBudget] = useState('');
  const [reveal, setReveal] = useState(defaultReveal);
  const [you, setYou] = useState('');
  const [avatar, setAvatar] = useState<Avatar>(profile.avatar);
  const [loves, setLoves] = useState('');
  const [busy, setBusy] = useState(false);
  const mine = myCircles();

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const r = await circleApi.create({ name, budget, revealAt: reveal ? new Date(reveal).toISOString() : null, you: { name: you, avatar, loves: splitLoves(loves) } });
      remember(r.id, r.token, name);
      navigate(`/circle/${r.id}`);
    } catch (err) {
      toast.error(errText(err));
      setBusy(false);
    }
  };

  return (
    <>
      <Band>
        <span className="tag text-white/75">{c.tag}</span>
        <h1 className="h2 mt-4 max-w-2xl text-[44px] text-white sm:text-[68px]">
          {c.title[0]} <span className="script text-gold [font-size:1.08em]">{c.title[1]}</span>
        </h1>
        <p className="mt-5 max-w-[46ch] text-[18px] text-white/85">{c.lede}</p>
      </Band>

      <section className="mx-auto grid max-w-6xl gap-10 px-5 py-14 lg:grid-cols-[1fr_1.1fr]">
        <ol className="flex flex-col gap-3">
          {c.how.map((h, i) => (
            <li key={h.t} className="card flex gap-4 rounded-[22px] p-5">
              <span className="script w-7 shrink-0 text-[30px] leading-none text-holly-3">{i + 1}</span>
              <div>
                <h3 className="text-[17px] font-semibold">{h.t}</h3>
                <p className="mt-1 text-[15px] text-ink-2">{h.d}</p>
              </div>
            </li>
          ))}
          {mine.length ? (
            <li className="mt-4">
              <h3 className="text-[14px] font-medium text-ink-2">{c.yours}</h3>
              <div className="mt-2 flex flex-wrap gap-2">
                {mine.map((m) => (
                  <Button key={m.id} size="sm" variant="secondary" onClick={() => navigate(`/circle/${m.id}`)}>
                    <Users />
                    {m.name}
                  </Button>
                ))}
              </div>
            </li>
          ) : null}
        </ol>

        <form
          className="card flex flex-col gap-5 rounded-[28px] p-6 sm:p-8"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <FestiveHeading parts={['Start a', 'circle']} className="text-[32px]" />
          <Field label={c.nameLabel} htmlFor="c-name">
            <input id="c-name" className={inputCls} value={name} maxLength={40} placeholder={c.namePh} onChange={(e) => setName(e.target.value)} required minLength={2} />
          </Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={c.budgetLabel} htmlFor="c-budget">
              <input id="c-budget" className={inputCls} value={budget} maxLength={20} placeholder={c.budgetPh} onChange={(e) => setBudget(e.target.value)} />
            </Field>
            <Field label={c.revealLabel} htmlFor="c-reveal">
              <input id="c-reveal" type="datetime-local" className={inputCls} value={reveal} onChange={(e) => setReveal(e.target.value)} />
            </Field>
          </div>
          <Field label={c.youLabel} htmlFor="c-you">
            <input id="c-you" className={inputCls} value={you} maxLength={24} placeholder={c.youPh} onChange={(e) => setYou(e.target.value)} required autoComplete="given-name" />
          </Field>
          <Field label={c.avatarLabel} htmlFor="c-av">
            <AvatarPick value={avatar} onChange={setAvatar} />
          </Field>
          <Field label={c.lovesLabel} hint={c.lovesHint} htmlFor="c-loves">
            <input id="c-loves" className={inputCls} value={loves} maxLength={200} placeholder={c.lovesPh} onChange={(e) => setLoves(e.target.value)} />
          </Field>
          <Button type="submit" variant="primary" size="lg" className="mt-1 w-full" disabled={busy || name.trim().length < 2 || !you.trim()}>
            {busy ? c.starting : c.start}
            <ArrowRight />
          </Button>
        </form>
      </section>
    </>
  );
}

// --- One circle ----------------------------------------------------------------

function useCircle(id: string, token: string | null) {
  const [view, setView] = useState<CircleView | null>(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    let es: EventSource | null = null;
    let alive = true;
    circleApi
      .get(id, token)
      .then((v) => {
        if (!alive) return;
        setView(v);
        es = new EventSource(`/api/circles/${id}/live${token ? `?token=${encodeURIComponent(token)}` : ''}`);
        es.onmessage = (e) => {
          try {
            setView(JSON.parse(e.data as string) as CircleView);
          } catch {
            // ignore
          }
        };
      })
      .catch((err) => {
        if (alive && err instanceof ApiError && err.status === 404) setMissing(true);
        else if (alive) toast.error(errText(err));
      });
    return () => {
      alive = false;
      es?.close();
    };
  }, [id, token]);
  return { view, setView, missing };
}

function CircleRoom({ id }: { id: string }) {
  const [token, setToken] = useState<string | null>(() => savedToken(id));
  const { view, setView, missing } = useCircle(id, token);
  const now = useNow(1000);
  const wasRevealed = useRef<boolean | null>(null);

  useEffect(() => {
    if (!view) return;
    if (wasRevealed.current === false && view.revealed) celebrate();
    wasRevealed.current = view.revealed;
  }, [view]);

  if (missing)
    return (
      <section className="mx-auto max-w-xl px-5 py-24 text-center">
        <p className="text-[18px] text-ink-2">{c.notFound}</p>
        <Button className="mt-6" variant="primary" onClick={() => navigate('/circle')}>
          {c.startTitle}
        </Button>
      </section>
    );
  if (!view) return <div className="mx-auto h-[60vh] max-w-6xl animate-pulse px-5 py-10" aria-busy="true" />;

  const act = async (op: CircleOp): Promise<boolean> => {
    if (!token) return false;
    try {
      setView(await circleApi.act(id, token, op));
      return true;
    } catch (err) {
      toast.error(errText(err));
      return false;
    }
  };

  const you = view.you;
  const revealLeft = view.revealAt ? Date.parse(view.revealAt) - now : null;

  return (
    <>
      <Band>
        <span className="tag text-white/75">{c.tag}</span>
        <h1 className="h2 mt-4 max-w-3xl text-[40px] text-white sm:text-[60px]">{view.name}</h1>
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[16px] text-white/85">
          <span className="inline-flex items-center gap-2">
            <Users className="size-4" />
            {c.members(view.members.length)}
          </span>
          {view.budget ? (
            <span className="inline-flex items-center gap-2">
              <Gift className="size-4" />
              {view.budget}
            </span>
          ) : null}
          {view.revealed ? null : revealLeft !== null && revealLeft > 0 ? <span className="num font-medium text-gold">{c.countdown(countdown(revealLeft))}</span> : null}
        </div>
      </Band>

      <section className="mx-auto grid max-w-6xl gap-6 px-5 py-10 lg:grid-cols-[1.35fr_1fr]">
        <div className="flex min-w-0 flex-col gap-6">
          {!you ? (
            <Join view={view} onJoined={(t) => setToken(t)} />
          ) : view.revealed ? (
            <Revealed view={view} />
          ) : view.drawnAt && view.person ? (
            <>
              <PersonCard view={view} act={act} />
              <Thread title={c.askTitle(view.person.name)} lede={c.askLede} msgs={view.toPerson ?? []} mine="santa" them={view.person.name} placeholder={c.askPh} onSend={(text) => act({ op: 'ask', text })} />
            </>
          ) : (
            <Lobby view={view} act={act} />
          )}
          {you && view.drawnAt && !view.revealed ? (
            <Thread title={c.santaTitle} lede={c.santaLede} msgs={view.toSanta ?? []} mine="person" them={c.fromSanta} placeholder={c.answerPh} empty={c.santaEmpty} onSend={(text) => act({ op: 'answer', text })} />
          ) : null}
        </div>

        <aside className="flex min-w-0 flex-col gap-6">
          {you && !view.revealed ? <MyWishes view={view} act={act} /> : null}
          {you ? (
            <div className="card flex flex-col gap-3 rounded-[24px] p-5">
              <p className="text-[15px] text-ink-2">{view.revealed ? c.revealedLede : view.revealAt ? c.revealOn(fmtDate(view.revealAt)) : c.revealNone}</p>
              <div className="flex flex-wrap items-center gap-3">
                <NotifyButton kind="circle" id={view.id} secret={token} />
                {view.revealAt && !view.revealed ? <CalendarLink href={`/api/circles/${view.id}/ics`} /> : null}
              </div>
            </div>
          ) : null}
          {!view.drawnAt ? <Invite view={view} /> : null}
          <Members view={view} act={act} />
        </aside>
      </section>
    </>
  );
}

// --- Join ----------------------------------------------------------------------

function Join({ view, onJoined }: { view: CircleView; onJoined: (token: string) => void }) {
  const profile = loadProfile();
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState<Avatar>(profile.avatar);
  const [loves, setLoves] = useState('');
  const [busy, setBusy] = useState(false);
  if (view.drawnAt) return <div className="card rounded-[28px] p-7 text-[16px] text-ink-2">{c.drawnClosed}</div>;
  return (
    <form
      className="card flex flex-col gap-5 rounded-[28px] p-6 sm:p-8"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        setBusy(true);
        try {
          const r = await circleApi.join(view.id, { name, avatar, loves: splitLoves(loves) });
          remember(view.id, r.token, view.name);
          onJoined(r.token);
        } catch (err) {
          toast.error(errText(err));
          setBusy(false);
        }
      }}
    >
      <h2 className="h2 text-[30px]">{c.joinTitle(view.name)}</h2>
      <p className="-mt-2 text-[15px] text-ink-2">{c.joinLede(view.organiser.name, view.budget)}</p>
      <Field label={c.youLabel} htmlFor="j-you">
        <input id="j-you" className={inputCls} value={name} maxLength={24} placeholder={c.youPh} onChange={(e) => setName(e.target.value)} required autoComplete="given-name" />
      </Field>
      <Field label={c.avatarLabel} htmlFor="j-av">
        <AvatarPick value={avatar} onChange={setAvatar} />
      </Field>
      <Field label={c.lovesLabel} hint={c.lovesHint} htmlFor="j-loves">
        <input id="j-loves" className={inputCls} value={loves} maxLength={200} placeholder={c.lovesPh} onChange={(e) => setLoves(e.target.value)} />
      </Field>
      <Button type="submit" variant="primary" size="lg" className="w-full" disabled={busy || !name.trim()}>
        {busy ? c.joining : c.join}
        <ArrowRight />
      </Button>
    </form>
  );
}

// --- Before the draw -------------------------------------------------------------

function Lobby({ view, act }: { view: CircleView; act: (op: CircleOp) => Promise<boolean> }) {
  const organiser = !!view.you?.organiser;
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [reveal, setReveal] = useState(localInput(view.revealAt));
  const [busy, setBusy] = useState(false);
  const short = Math.max(0, 3 - view.members.length);
  const name = (id: string) => view.members.find((m) => m.id === id)?.name ?? '?';

  if (!organiser)
    return (
      <div className="card flex items-center gap-4 rounded-[28px] p-7">
        <Lock className="size-6 shrink-0 text-gold" />
        <p className="text-[17px]">{c.waiting(view.organiser.name)}</p>
      </div>
    );

  return (
    <div className="card flex flex-col gap-6 rounded-[28px] p-6 sm:p-8">
      <div>
        <h2 className="h2 text-[28px]">{c.drawTitle}</h2>
        <p className="mt-2 text-[15px] text-ink-2">{short ? c.needMore(short) : c.drawLede}</p>
      </div>

      <div className="flex flex-col gap-3 border-t border-line pt-5">
        <div>
          <h3 className="text-[15px] font-semibold">{c.rulesTitle}</h3>
          <p className="text-[13px] text-ink-3">{c.rulesLede}</p>
        </div>
        {view.exclusions.length ? (
          <ul className="flex flex-col gap-2">
            {view.exclusions.map(([x, y]) => (
              <li key={`${x}-${y}`} className="flex items-center justify-between gap-2 rounded-[14px] bg-bg-2 px-4 py-2.5 text-[15px]">
                <span>
                  {name(x)} <span className="text-ink-3">{c.ruleNot}</span> {name(y)}
                </span>
                <Button size="icon" variant="ghost" aria-label={c.remove} onClick={() => void act({ op: 'unexclude', a: x, b: y })}>
                  <X />
                </Button>
              </li>
            ))}
          </ul>
        ) : null}
        {view.members.length >= 2 ? (
          <div className="flex flex-wrap items-center gap-2">
            <select className={cn(inputCls, 'h-11 w-auto min-w-0 flex-1')} value={a} onChange={(e) => setA(e.target.value)} aria-label={c.pick}>
              <option value="">{c.pick}</option>
              {view.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
            <span className="text-[14px] text-ink-3">{c.ruleNot}</span>
            <select className={cn(inputCls, 'h-11 w-auto min-w-0 flex-1')} value={b} onChange={(e) => setB(e.target.value)} aria-label={c.pick}>
              <option value="">{c.pick}</option>
              {view.members
                .filter((m) => m.id !== a)
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
            </select>
            <Button
              size="sm"
              disabled={!a || !b || a === b}
              onClick={async () => {
                if (await act({ op: 'exclude', a, b })) {
                  setA('');
                  setB('');
                }
              }}
            >
              {c.ruleAdd}
            </Button>
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-end gap-2 border-t border-line pt-5">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <label htmlFor="l-reveal" className="text-[15px] font-semibold">
            {c.revealLabel}
          </label>
          <input id="l-reveal" type="datetime-local" className={inputCls} value={reveal} onChange={(e) => setReveal(e.target.value)} />
        </div>
        <Button disabled={!reveal || localInput(view.revealAt) === reveal} onClick={() => void act({ op: 'reveal-at', at: new Date(reveal).toISOString() })}>
          {c.revealSet}
        </Button>
      </div>

      <Button
        variant="primary"
        size="lg"
        className="w-full"
        disabled={busy || short > 0}
        onClick={async () => {
          if (!window.confirm(c.drawConfirm)) return;
          setBusy(true);
          if (await act({ op: 'draw' })) celebrate();
          setBusy(false);
        }}
      >
        <Sparkles />
        {busy ? c.drawing : c.draw}
      </Button>
    </div>
  );
}

// --- After the draw -----------------------------------------------------------------

function ProductThumb({ product }: { product: Product }) {
  const [ok, setOk] = useState(true);
  if (!product.image || !ok) return null;
  return (
    <img
      src={`/.netlify/images?url=${encodeURIComponent(product.image)}&w=112&h=112&fit=cover`}
      alt=""
      width={56}
      height={56}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setOk(false)}
      className="size-14 shrink-0 rounded-[12px] border border-line bg-bg-2 object-cover"
    />
  );
}

function PersonCard({ view, act }: { view: CircleView; act: (op: CircleOp) => Promise<boolean> }) {
  const p = view.person!;
  const seenKey = `yc:seen:${view.id}`;
  const [shown, setShown] = useState(() => read<boolean>(seenKey, false));
  return (
    <div className="card relative overflow-hidden rounded-[28px] p-6 sm:p-8">
      <AnimatePresence mode="wait" initial={false}>
        {!shown ? (
          <motion.button
            key="hidden"
            type="button"
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            onClick={() => {
              setShown(true);
              write(seenKey, true);
              celebrate();
            }}
            className="holly-band flex w-full flex-col items-center gap-3 rounded-[22px] px-6 py-12 text-white transition-transform active:scale-[0.98]"
          >
            <Gift className="size-10 text-gold" />
            <span className="h2 text-[28px]">{c.drawnTitle}</span>
            <span className="text-[16px] text-white/85">{c.drawnTap}</span>
          </motion.button>
        ) : (
          <motion.div key="shown" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}>
            <p className="text-[15px] text-ink-2">{c.gotTitle}</p>
            <div className="mt-3 flex items-center gap-4">
              <div className="grid size-16 place-items-center rounded-[18px] bg-bg-2">
                <AvatarArt avatar={p.avatar} size={44} />
              </div>
              <h2 className="script text-[48px] leading-none text-gold">{p.name}</h2>
            </div>
            <p className="mt-3 inline-flex items-center gap-2 text-[13px] text-ink-3">
              <Lock className="size-3.5" />
              {c.gotSecret}
            </p>
            {p.loves.length ? (
              <div className="mt-6">
                <h3 className="text-[14px] font-medium text-ink-2">{c.theirLoves}</h3>
                <div className="mt-2 flex flex-wrap gap-2">
                  {p.loves.map((l) => (
                    <span key={l} className="rounded-full bg-bg-2 px-3 py-1.5 text-[14px] ring-1 ring-inset ring-line">
                      {l}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
            <div className="mt-6">
              <h3 className="text-[14px] font-medium text-ink-2">{c.theirWishes}</h3>
              {p.wishes.length ? (
                <ul className="mt-2 flex flex-col gap-2">
                  {p.wishes.map((w) => (
                    <li key={w.id} className={cn('flex items-center gap-3 rounded-[16px] bg-bg-2 p-3 ring-1 ring-inset', w.bought ? 'ring-gold/50' : 'ring-line')}>
                      {w.product ? <ProductThumb product={w.product} /> : null}
                      <div className="min-w-0 flex-1">
                        <p className={cn('text-[15px] font-medium', w.bought && 'text-ink-3 line-through')}>{w.text}</p>
                        {w.product ? (
                          <p className="mt-0.5 text-[13px] text-ink-3">
                            {w.product.price ? <span className="num font-medium text-ink-2">{w.product.price} · </span> : null}
                            {w.product.site}
                          </p>
                        ) : null}
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          {w.product ? (
                            <a href={w.product.url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-3.5 text-[13px] font-medium text-bg">
                              <ShoppingBag className="size-3.5" />
                              {copy.wish.buy(w.product.site)}
                            </a>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => void act({ op: 'bought', id: w.id, bought: !w.bought })}
                            aria-pressed={w.bought}
                            className={cn('inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium ring-1 ring-inset', w.bought ? 'bg-gold/15 text-gold ring-gold/40' : 'text-ink-2 ring-line hover:ring-line-2')}
                          >
                            <Check className="size-3.5" />
                            {w.bought ? c.bought : c.markBought}
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                  <li className="text-[12px] text-ink-3">{c.boughtHint}</li>
                </ul>
              ) : (
                <p className="mt-2 text-[15px] text-ink-3">{c.noWishes(p.name)}</p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Thread({
  title,
  lede,
  msgs,
  mine,
  them,
  placeholder,
  empty,
  onSend,
}: {
  title: string;
  lede: string;
  msgs: ThreadMsg[];
  mine: 'santa' | 'person';
  them: string;
  placeholder: string;
  empty?: string;
  onSend: (text: string) => Promise<boolean>;
}) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <div className="card flex flex-col gap-4 rounded-[28px] p-6 sm:p-8">
      <div>
        <h2 className="h2 text-[24px]">{title}</h2>
        <p className="mt-1 text-[14px] text-ink-2">{lede}</p>
      </div>
      {msgs.length ? (
        <ul className="flex flex-col gap-2" aria-live="polite">
          {msgs.map((m) => {
            const own = m.from === mine;
            return (
              <motion.li key={m.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={cn('max-w-[85%] rounded-[18px] px-4 py-2.5', own ? 'self-end bg-holly text-white' : 'self-start bg-bg-2 ring-1 ring-inset ring-line')}>
                <span className={cn('block text-[11px] font-medium uppercase tracking-wide', own ? 'text-white/70' : 'text-ink-3')}>{own ? c.fromYou : them}</span>
                <span className="text-[15px]">{m.text}</span>
              </motion.li>
            );
          })}
        </ul>
      ) : empty ? (
        <p className="text-[14px] text-ink-3">{empty}</p>
      ) : null}
      <form
        className="flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy || text.trim().length < 2) return;
          setBusy(true);
          if (await onSend(text.trim())) setText('');
          setBusy(false);
        }}
      >
        <input className={cn(inputCls, 'min-w-0 flex-1')} value={text} maxLength={200} placeholder={placeholder} aria-label={placeholder} onChange={(e) => setText(e.target.value)} />
        <Button type="submit" variant="primary" size="icon" className="size-12" disabled={busy || text.trim().length < 2} aria-label={c.send}>
          <Send />
        </Button>
      </form>
    </div>
  );
}

function MyWishes({ view, act }: { view: CircleView; act: (op: CircleOp) => Promise<boolean> }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const wishes = view.you!.wishes;
  return (
    <div className="card flex flex-col gap-4 rounded-[24px] p-5 sm:p-6">
      <div>
        <h2 className="text-[18px] font-semibold">{c.myWishes}</h2>
        <p className="mt-1 text-[13px] text-ink-3">{c.myWishesLede}</p>
      </div>
      {wishes.length ? (
        <ul className="flex flex-col gap-2">
          {wishes.map((w) => (
            <li key={w.id} className="flex items-center gap-3 rounded-[14px] bg-bg-2 p-2.5 ring-1 ring-inset ring-line">
              {w.product ? <ProductThumb product={w.product} /> : <Gift className="ml-1 size-5 shrink-0 text-ink-3" />}
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px]">{w.text}</p>
                {w.product ? <p className="truncate text-[12px] text-ink-3">{[w.product.price, w.product.site].filter(Boolean).join(' · ')}</p> : null}
              </div>
              <Button size="icon" variant="ghost" aria-label={`${c.remove}: ${w.text}`} onClick={() => void act({ op: 'wish-remove', id: w.id })}>
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      <form
        className="flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy || text.trim().length < 2) return;
          setBusy(true);
          if (await act({ op: 'wish-add', text: text.trim() })) setText('');
          setBusy(false);
        }}
      >
        <input className={cn(inputCls, 'min-w-0 flex-1')} value={text} maxLength={600} placeholder={c.wishPh} aria-label={c.wishPh} onChange={(e) => setText(e.target.value)} />
        <Button type="submit" disabled={busy || text.trim().length < 2}>
          {busy ? '...' : c.add}
        </Button>
      </form>
    </div>
  );
}

function Revealed({ view }: { view: CircleView }) {
  return (
    <div className="card rounded-[28px] p-6 sm:p-8">
      <FestiveHeading parts={['Who had', 'who']} className="text-[34px]" />
      <ul className="mt-6 flex flex-col gap-2">
        {(view.pairs ?? []).map((p, i) => (
          <motion.li
            key={`${p.giver.name}-${p.receiver.name}`}
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.12, duration: 0.3 }}
            className="flex flex-wrap items-center gap-3 rounded-[16px] bg-bg-2 px-4 py-3 ring-1 ring-inset ring-line"
          >
            <AvatarArt avatar={p.giver.avatar} size={26} />
            <span className="font-semibold">{p.giver.name}</span>
            <span className="text-[14px] text-ink-3">{c.gave}</span>
            <AvatarArt avatar={p.receiver.avatar} size={26} />
            <span className="font-semibold text-gold">{p.receiver.name}</span>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}

// --- Sidebar ---------------------------------------------------------------------

function Invite({ view }: { view: CircleView }) {
  const url = absolute(`/circle/${view.id}`);
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (canvas.current) void QRCode.toCanvas(canvas.current, url, { margin: 1, width: 132, color: { dark: '#18181b', light: '#ffffff' } });
  }, [url]);
  return (
    <div className="card flex flex-col gap-4 rounded-[24px] p-5 sm:p-6">
      <div>
        <h2 className="text-[18px] font-semibold">{c.invite}</h2>
        <p className="mt-1 text-[13px] text-ink-3">{c.inviteLede}</p>
      </div>
      <div className="flex items-center gap-4">
        <canvas ref={canvas} className="size-[132px] shrink-0 rounded-[12px]" aria-label={c.qr} />
        <div className="flex min-w-0 flex-col gap-2">
          <code className="truncate rounded-[10px] bg-bg-2 px-3 py-2 text-[13px] text-ink-2">{url.replace(/^https?:\/\//, '')}</code>
          <Button
            size="sm"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(url);
                toast.success(c.copied);
              } catch {
                toast.error(url);
              }
            }}
          >
            <Copy />
            {c.copy}
          </Button>
          {typeof navigator.share === 'function' ? (
            <Button size="sm" variant="ghost" onClick={() => void navigator.share({ title: view.name, text: c.shareText(view.name), url }).catch(() => {})}>
              <Share2 />
              {c.share}
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function Members({ view, act }: { view: CircleView; act: (op: CircleOp) => Promise<boolean> }) {
  const organiser = !!view.you?.organiser && !view.drawnAt;
  return (
    <div className="card rounded-[24px] p-5 sm:p-6">
      <h2 className="text-[18px] font-semibold">{c.members(view.members.length)}</h2>
      <ul className="mt-3 flex flex-col gap-1.5">
        <AnimatePresence initial={false}>
          {view.members.map((m) => (
            <motion.li key={m.id} layout initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex items-center gap-3 rounded-[12px] px-2 py-1.5">
              <AvatarArt avatar={m.avatar} size={26} />
              <span className="min-w-0 flex-1 truncate text-[15px]">
                {m.name}
                {m.id === view.you?.id ? <span className="text-ink-3"> ({c.you})</span> : null}
                {m.id === view.organiser.id ? <span className="ml-2 rounded-full bg-gold/15 px-2 py-0.5 text-[11px] font-medium text-gold">{c.organiser}</span> : null}
              </span>
              {m.wishes ? <span className="num text-[12px] text-ink-3">{m.wishes} ✦</span> : null}
              {organiser && m.id !== view.organiser.id ? (
                <Button size="icon" variant="ghost" className="size-8" aria-label={`${c.remove} ${m.name}`} onClick={() => void act({ op: 'kick', id: m.id })}>
                  <X />
                </Button>
              ) : null}
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      {view.you?.organiser && view.drawnAt && !view.revealed ? (
        <Button
          size="sm"
          variant="ghost"
          className="mt-3"
          onClick={() => {
            if (window.confirm(c.revealConfirm)) void act({ op: 'reveal-now' });
          }}
        >
          <Sparkles />
          {c.revealNow}
        </Button>
      ) : null}
    </div>
  );
}
