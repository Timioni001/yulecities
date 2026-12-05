import { ArrowLeft, ArrowRight, Check, RotateCcw, Sparkles, Copy, Gift, LayoutGrid, Link2, Loader2, Pause, Play, Plus, QrCode, Share2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { HOOD_META, HOODS, STAMPS, TUNE_NAMES, TUNES, type Hood, type Stamp, type Tune } from '../../shared/hoods.ts';
import { OCCASION_META, OCCASIONS, occasionOf, type Occasion } from '../../shared/occasions.ts';
import type { Design } from '../../shared/design.ts';
import type { BlockKey, Blocks, Brief, Draft } from '../../shared/types.ts';
import { BrowserFrame } from '../components/BrowserFrame.tsx';
import { GiftCardSheet } from '../components/GiftCard.tsx';
import { TopBar } from '../components/Shell.tsx';
import { Button } from '../components/ui/button.tsx';
import { api, ApiError } from '../lib/api.ts';
import { celebrate } from '../lib/confetti.ts';
import { copy } from '../lib/copy.ts';
import { addMine, EDIT_HANDOFF, manageLink, rememberGift } from '../lib/identity.ts';
import { room } from '../lib/net.ts';
import { absolute, navigate, pageUrl } from '../lib/router.ts';
import { cn } from '../lib/utils.ts';
import { paletteStyle, swatch } from '../retro/palettes.ts';
import { STAMP_LABEL, StampArt } from '../retro/pixels.tsx';
import { RetroPage } from '../retro/RetroPage.tsx';
import { player } from '../retro/sound.ts';

const c = copy.maker;
type Step = 'describe' | 'build' | 'done';

interface State {
  step: Step;
  brief: Brief;
  blocks: Partial<Blocks>;
  palette: string;
  /** The writer's design. Used while palette is "custom". */
  design?: Design;
  stamps: Stamp[];
  tune: Tune;
  hiddenNote: string;
  opensAt: string;
  source: 'ai' | 'template' | null;
  result: { slug: string; giftKey: string; editKey?: string } | null;
  /** The custom address the giver typed. Empty means pick one from the name. */
  slugWanted: string;
  /** Set when the console sent a wrapped page here to edit. */
  editing: { slug: string; key: string } | null;
}

/** A datetime-local value for an ISO time, in the browser's zone. */
function localInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

/** Takes the page the console handed over for editing, once. */
function fromHandoff(): State | null {
  try {
    const raw = sessionStorage.getItem(EDIT_HANDOFF);
    if (!raw) return null;
    sessionStorage.removeItem(EDIT_HANDOFF);
    const h = JSON.parse(raw) as { slug: string; key: string; draft: Draft };
    const d = h.draft;
    return {
      step: 'build',
      brief: { ...d.brief, occasion: occasionOf(d.brief.occasion) },
      blocks: d.blocks,
      palette: d.palette,
      design: d.design,
      stamps: d.stamps,
      tune: d.tune,
      hiddenNote: d.hiddenNote,
      opensAt: localInput(d.opensAt),
      source: 'ai',
      result: null,
      slugWanted: h.slug,
      editing: { slug: h.slug, key: h.key },
    };
  } catch {
    return null;
  }
}

const SAVE_KEY = 'yc:maker';

function initial(): State {
  const handoff = fromHandoff();
  if (handoff) return handoff;
  const params = new URLSearchParams(location.search);
  const hoodParam = params.get('hood') as Hood | null;
  const hood = hoodParam && HOODS.includes(hoodParam) ? hoodParam : 'fireplace';
  const occasion = occasionOf(params.get('occasion'));
  try {
    const saved = JSON.parse(sessionStorage.getItem(SAVE_KEY) ?? 'null') as State | null;
    if (saved) {
      saved.slugWanted ??= '';
      saved.editing ??= null;
      saved.brief.occasion = params.get('occasion') ? occasion : occasionOf(saved.brief.occasion);
    }
    if (saved && saved.step !== 'build') return { ...saved, brief: { ...saved.brief, hood: hoodParam ? hood : saved.brief.hood } };
    if (saved?.step === 'build' && saved.source) return saved;
  } catch {
    // start fresh
  }
  return {
    step: 'describe',
    brief: { name: '', loves: [], joke: '', relation: '', from: '', hood, occasion },
    blocks: {},
    palette: HOOD_META[hood].palettes[0],
    stamps: [...HOOD_META[hood].stamps],
    tune: HOOD_META[hood].tune,
    hiddenNote: '',
    opensAt: '',
    source: null,
    result: null,
    slugWanted: '',
    editing: null,
  };
}

export function Maker() {
  const [s, setS] = useState<State>(initial);
  const [fresh, setFresh] = useState<Set<BlockKey>>(new Set());
  const [regenBusy, setRegenBusy] = useState<BlockKey | null>(null);
  const [designBusy, setDesignBusy] = useState(false);
  const [wrapping, setWrapping] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const set = (p: Partial<State>) => setS((x) => ({ ...x, ...p }));

  useEffect(() => {
    room.enter(null);
    return () => abort.current?.abort();
  }, []);
  useEffect(() => {
    try {
      sessionStorage.setItem(SAVE_KEY, JSON.stringify(s));
    } catch {
      // fine
    }
  }, [s]);

  const startBuild = async () => {
    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    const meta = HOOD_META[s.brief.hood];
    setS((x) => ({ ...x, step: 'build', blocks: {}, source: null, result: null, palette: meta.palettes[0], design: undefined, stamps: [...meta.stamps], tune: meta.tune }));
    setFresh(new Set());
    window.scrollTo({ top: 0 });
    try {
      await api.build(
        s.brief,
        (e) => {
          if (e.type === 'block') {
            setS((x) => ({ ...x, blocks: { ...x.blocks, [e.key]: e.value } }));
            setFresh((f) => new Set(f).add(e.key));
          } else if (e.type === 'design') set({ design: e.design, palette: 'custom' });
          else if (e.type === 'art') setS((x) => ({ ...x, stamps: e.stamps, palette: x.design ? 'custom' : e.palette }));
          else if (e.type === 'done') setS((x) => ({ ...x, blocks: e.blocks, design: e.design, palette: 'custom', stamps: e.stamps, source: e.source }));
          else if (e.type === 'error') toast.error(e.message);
        },
        ctrl.signal,
      );
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : copy.errors.network);
      set({ step: 'describe' });
    }
  };

  const regen = async (key: BlockKey) => {
    if (!isComplete(s.blocks)) return;
    setRegenBusy(key);
    try {
      const { value } = await api.regen(s.brief, key, s.blocks);
      setS((x) => ({ ...x, blocks: { ...x.blocks, [key]: value } }));
      setFresh((f) => new Set(f).add(key));
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : copy.errors.network);
    } finally {
      setRegenBusy(null);
    }
  };

  const redesign = async () => {
    if (!isComplete(s.blocks) || designBusy) return;
    setDesignBusy(true);
    try {
      const { value } = await api.regenDesign(s.brief, s.blocks);
      set({ design: value, palette: 'custom' });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : copy.errors.network);
    } finally {
      setDesignBusy(false);
    }
  };

  const wrap = async () => {
    if (!isComplete(s.blocks) || wrapping) return;
    setWrapping(true);
    player.stop();
    const draft: Draft = {
      brief: s.brief,
      blocks: s.blocks,
      palette: s.palette === 'custom' && !s.design ? HOOD_META[s.brief.hood].palettes[0] : s.palette,
      design: s.design,
      stamps: s.stamps,
      tune: s.tune,
      hiddenNote: s.hiddenNote,
      opensAt: s.opensAt ? new Date(s.opensAt).toISOString() : null,
    };
    try {
      if (s.editing) {
        const v = await api.saveEdit(s.editing.slug, s.editing.key, draft);
        set({ step: 'done', result: { slug: v.slug, giftKey: v.giftKey ?? '', editKey: s.editing.key } });
        toast.success(c.saved);
        window.scrollTo({ top: 0 });
        return;
      }
      const res = await api.wrap({ ...draft, slug: s.slugWanted.trim() || undefined });
      rememberGift(res.slug, res.giftKey);
      addMine(res.slug, res.editKey);
      set({ step: 'done', result: res });
      celebrate();
      window.scrollTo({ top: 0 });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : copy.errors.network);
    } finally {
      setWrapping(false);
    }
  };

  const reset = () => {
    abort.current?.abort();
    try {
      sessionStorage.removeItem(SAVE_KEY);
    } catch {
      // fine
    }
    setS(initial());
  };

  const stepIndex = s.step === 'describe' ? 0 : s.step === 'build' ? 1 : 2;

  return (
    <div className="min-h-dvh">
      <TopBar
        minimal
        right={
          <ol className="flex items-center gap-1.5" aria-label="Steps">
            {c.steps.map((label, i) => (
              <li key={label} className={cn('flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.06em] transition-colors', i === stepIndex ? 'bg-bg-2 text-ink ring-1 ring-inset ring-line' : 'text-ink-3')} aria-current={i === stepIndex ? 'step' : undefined}>
                <span className={cn('size-1.5 rounded-full', i < stepIndex ? 'bg-ink-2' : i === stepIndex ? 'bg-accent' : 'bg-line-2')} />
                <span className={i === stepIndex ? '' : 'hidden sm:inline'}>{label}</span>
              </li>
            ))}
          </ol>
        }
      />
      <AnimatePresence mode="wait">
        {s.step === 'describe' ? (
          <motion.div key="d" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.25 }}>
            <Describe brief={s.brief} onChange={(brief) => set({ brief })} onSubmit={startBuild} />
          </motion.div>
        ) : s.step === 'build' ? (
          <motion.div key="b" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
            <Build
              s={s}
              fresh={fresh}
              regenBusy={regenBusy}
              wrapping={wrapping}
              set={set}
              onEdit={(key, value) => setS((x) => ({ ...x, blocks: { ...x.blocks, [key]: value } }))}
              onRegen={regen}
              onRedesign={redesign}
              designBusy={designBusy}
              onWrap={wrap}
              onBack={() => {
                abort.current?.abort();
                set({ step: 'describe' });
              }}
            />
          </motion.div>
        ) : (
          <motion.div key="w" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
            <Done s={s} onReset={reset} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function isComplete(b: Partial<Blocks>): b is Blocks {
  return !!(b.title && b.marquee && b.welcome && b.about && b.top5 && b.coolLinks && b.guestbookPrompt);
}

// ---------------------------------------------------------------------------

function Field({ label, hint, children, htmlFor }: { label: string; hint?: string; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={htmlFor} className="text-[14px] font-medium text-ink">
        {label}
      </label>
      {children}
      {hint ? <span className="text-[13px] text-ink-3">{hint}</span> : null}
    </div>
  );
}

const inputCls =
  'h-12 w-full rounded-[14px] border border-line bg-bg-2 px-4 text-[16px] text-ink placeholder:text-ink-3 outline-none transition-[border-color,box-shadow] focus:border-line-2 focus:shadow-[0_0_0_4px_rgb(246_185_79/0.12)]';

function Describe({ brief, onChange, onSubmit }: { brief: Brief; onChange: (b: Brief) => void; onSubmit: () => void }) {
  const [love, setLove] = useState('');
  const [tried, setTried] = useState(false);
  const up = (p: Partial<Brief>) => onChange({ ...brief, ...p });
  const addLove = () => {
    const v = love.trim().slice(0, 40);
    if (!v || brief.loves.length >= 5 || brief.loves.includes(v)) return setLove('');
    up({ loves: [...brief.loves, v] });
    setLove('');
  };
  const errName = tried && !brief.name.trim();
  const errLoves = tried && brief.loves.length === 0 && !love.trim();

  const submit = () => {
    setTried(true);
    let loves = brief.loves;
    if (love.trim() && loves.length < 5) {
      loves = [...loves, love.trim().slice(0, 40)];
      up({ loves });
      setLove('');
    }
    if (!brief.name.trim() || loves.length === 0) return;
    if (loves !== brief.loves) setTimeout(onSubmit, 0);
    else onSubmit();
  };

  return (
    <form
      className="mx-auto max-w-2xl px-5 pb-40 pt-10 sm:pt-14"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <span className="tag">{c.steps[0]}</span>
      <h1 className="h2 mt-4 text-[40px] sm:text-[56px]">{c.describeTitle}</h1>
      <p className="mt-3 text-[17px] text-ink-2">{c.describeLede}</p>

      <div className="mt-10 flex flex-col gap-7">
        <fieldset>
          <legend className="mb-3 text-[14px] font-medium">{c.occasion}</legend>
          <div className="flex flex-wrap gap-2">
            {OCCASIONS.map((o) => {
              const on = brief.occasion === o;
              return (
                <label key={o} className={cn('cursor-pointer select-none rounded-full px-4 py-2 text-[14px] ring-1 ring-inset transition-[background-color,color,transform] active:scale-95 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent', on ? 'bg-holly text-white ring-holly' : 'bg-bg-2 text-ink-2 ring-line hover:text-ink')}>
                  <input type="radio" name="occasion" value={o} checked={on} onChange={() => up({ occasion: o as Occasion })} className="sr-only" />
                  {OCCASION_META[o].label}
                </label>
              );
            })}
          </div>
          <p className="mt-2 text-[13px] text-ink-3">{c.occasionHint}</p>
        </fieldset>

        <Field label={c.name} htmlFor="f-name">
          <input id="f-name" className={cn(inputCls, errName && 'border-[#ea3943]')} value={brief.name} maxLength={24} placeholder={c.namePh} autoComplete="off" onChange={(e) => up({ name: e.target.value })} aria-invalid={errName || undefined} />
          {errName ? <span className="text-[13px] text-[#ff8a8f]">{c.errors.name}</span> : null}
        </Field>

        <Field label={c.loves} hint={c.lovesHint} htmlFor="f-love">
          <div className={cn('flex min-h-12 flex-wrap items-center gap-2 rounded-[14px] border border-line bg-bg-2 p-2 focus-within:border-line-2', errLoves && 'border-[#ea3943]')}>
            {brief.loves.map((l) => (
              <span key={l} className="inline-flex h-8 items-center gap-1 rounded-full bg-card pl-3 pr-1 text-[14px] ring-1 ring-inset ring-line">
                {l}
                <button type="button" className="grid size-6 place-items-center rounded-full text-ink-3 hover:bg-bg-2 hover:text-ink" onClick={() => up({ loves: brief.loves.filter((x) => x !== l) })} aria-label={`Remove ${l}`}>
                  <X className="size-3.5" />
                </button>
              </span>
            ))}
            {brief.loves.length < 5 ? (
              <span className="flex min-w-[140px] flex-1 items-center">
                <input
                  id="f-love"
                  className="h-8 w-full bg-transparent px-2 text-[16px] text-ink outline-none placeholder:text-ink-3"
                  value={love}
                  maxLength={40}
                  placeholder={brief.loves.length ? 'and...' : c.lovesPh}
                  autoComplete="off"
                  onChange={(e) => setLove(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ',') {
                      e.preventDefault();
                      addLove();
                    } else if (e.key === 'Backspace' && !love && brief.loves.length) up({ loves: brief.loves.slice(0, -1) });
                  }}
                />
                {love.trim() ? (
                  <button type="button" onClick={addLove} className="grid size-8 shrink-0 place-items-center rounded-full text-ink-2 hover:bg-card" aria-label="Add">
                    <Plus className="size-4" />
                  </button>
                ) : null}
              </span>
            ) : null}
          </div>
          {errLoves ? <span className="text-[13px] text-[#ff8a8f]">{c.errors.loves}</span> : null}
        </Field>

        <Field label={c.joke} htmlFor="f-joke">
          <input id="f-joke" className={inputCls} value={brief.joke} maxLength={140} placeholder={c.jokePh} autoComplete="off" onChange={(e) => up({ joke: e.target.value })} />
        </Field>

        <div className="grid gap-7 sm:grid-cols-2">
          <Field label={c.relation} htmlFor="f-rel">
            <input id="f-rel" className={inputCls} value={brief.relation} maxLength={40} placeholder={c.relationPh} autoComplete="off" onChange={(e) => up({ relation: e.target.value })} />
          </Field>
          <Field label={c.from} htmlFor="f-from">
            <input id="f-from" className={inputCls} value={brief.from} maxLength={24} placeholder={c.fromPh} autoComplete="off" onChange={(e) => up({ from: e.target.value })} />
          </Field>
        </div>

        <fieldset>
          <legend className="mb-3 text-[14px] font-medium">{c.hood}</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {HOODS.map((h) => {
              const m = HOOD_META[h];
              const on = brief.hood === h;
              return (
                <label key={h} className={cn('group relative flex cursor-pointer flex-col overflow-hidden rounded-[18px] border bg-card p-1.5 transition-[border-color,transform] active:scale-[0.98]', on ? 'border-accent' : 'border-line hover:border-line-2')}>
                  <input type="radio" name="hood" value={h} checked={on} onChange={() => up({ hood: h })} className="sr-only" />
                  <div className={`y2k hood-${h} flex h-20 items-center justify-center rounded-[13px]`} style={paletteStyle(m.palettes[0], h)}>
                    <StampArt stamp={m.stamps[0]} size={34} />
                  </div>
                  <span className="px-2 pb-1.5 pt-2.5 text-[15px] font-medium leading-tight">{m.name}</span>
                  <span className="px-2 pb-2 text-[12px] leading-snug text-ink-3">{m.vibe}</span>
                  {on ? (
                    <span className="absolute right-3 top-3 grid size-6 place-items-center rounded-full bg-accent text-accent-ink">
                      <Check className="size-3.5" />
                    </span>
                  ) : null}
                </label>
              );
            })}
          </div>
          <p className="mt-3 text-[14px] text-ink-2">{HOOD_META[brief.hood].blurb}</p>
        </fieldset>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg/85 backdrop-blur-md pb-safe">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-5 pt-3">
          <span className="hidden text-[14px] text-ink-3 sm:block">{brief.name.trim() ? `A homepage for ${brief.name.trim()}` : 'Takes about 20 seconds.'}</span>
          <Button type="submit" variant="primary" size="lg" className="w-full sm:w-auto">
            {c.build}
            <ArrowRight />
          </Button>
        </div>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------

function Build({
  s,
  fresh,
  regenBusy,
  wrapping,
  set,
  onEdit,
  onRegen,
  onRedesign,
  designBusy,
  onWrap,
  onBack,
}: {
  s: State;
  fresh: Set<BlockKey>;
  regenBusy: BlockKey | null;
  wrapping: boolean;
  set: (p: Partial<State>) => void;
  onEdit: <K extends BlockKey>(key: K, value: Blocks[K]) => void;
  onRegen: (k: BlockKey) => void;
  onRedesign: () => void;
  designBusy: boolean;
  onWrap: () => void;
  onBack: () => void;
}) {
  const done = s.source !== null;
  const count = Object.keys(s.blocks).length;
  const meta = HOOD_META[s.brief.hood];
  const [playing, setPlaying] = useState<Tune | null>(null);
  useEffect(() => player.subscribe(() => setPlaying(player.playing ? player.tune : null)), []);

  return (
    <div className="mx-auto grid max-w-6xl gap-6 px-4 pb-32 pt-6 sm:px-5 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-8 lg:pb-12">
      <div className="min-w-0">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <span className={cn('tag', !done && 'tag-live')}>{s.editing ? c.editingTag : done ? c.tweakTitle : `${c.building} ${count}/7`}</span>
            <p className="mt-1.5 text-[14px] text-ink-2">{s.editing ? c.editingLede : done ? c.tweakLede : c.buildingSub}</p>
          </div>
          <Button size="sm" variant="ghost" onClick={onBack}>
            <ArrowLeft />
            {c.back}
          </Button>
        </div>
        <BrowserFrame address={`yulecities / ~${previewSlug(s.slugWanted || s.brief.name)}`} bodyClassName="lg:max-h-[calc(100dvh-170px)] lg:overflow-y-auto">
          <RetroPage
            name={s.brief.name}
            from={s.brief.from}
            hood={s.brief.hood}
            occasion={s.brief.occasion}
            palette={s.palette}
            design={s.design}
            onDesign={(design) => set({ design })}
            stamps={s.stamps}
            tune={s.tune}
            blocks={s.blocks}
            mode={done ? 'edit' : 'build'}
            fresh={fresh}
            onEdit={onEdit}
            onRegen={onRegen}
            regenBusy={regenBusy}
            hits={0}
          />
        </BrowserFrame>
        {done && s.source === 'template' ? <p className="mt-3 text-[13px] text-ink-3">{c.templateNote}</p> : null}
      </div>

      <aside className={cn('flex flex-col gap-6 transition-opacity lg:sticky lg:top-24 lg:self-start', !done && 'pointer-events-none opacity-40')} aria-disabled={!done}>
        <section>
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-[14px] font-medium">{c.palette}</h2>
            {s.design ? (
              <button type="button" onClick={onRedesign} disabled={designBusy} className="inline-flex items-center gap-1.5 text-[13px] text-ink-2 hover:text-ink disabled:opacity-50">
                <RotateCcw className={cn('size-3.5', designBusy && 'animate-spin')} />
                {designBusy ? c.redesigning : c.redesign}
              </button>
            ) : null}
          </div>
          {s.design ? <p className="mt-1 text-[13px] text-ink-3">{c.designHint}</p> : null}
          <div className="mt-3 flex gap-2">
            {(s.design ? ['custom', ...meta.palettes] : meta.palettes).map((p) => {
              const [bg, head, accent] = swatch(p, s.design);
              const on = s.palette === p;
              return (
                <button key={p} type="button" onClick={() => set({ palette: p })} aria-pressed={on} aria-label={p === 'custom' ? c.designSwatch : p} title={p === 'custom' ? c.designSwatch : undefined} className={cn('relative flex h-12 flex-1 overflow-hidden rounded-[14px] border-2 transition-[border-color,transform] active:scale-95', on ? 'border-accent' : 'border-line hover:border-line-2')}>
                  {p === 'custom' ? <Sparkles className="absolute left-1.5 top-1.5 size-3.5 text-white drop-shadow" aria-hidden="true" /> : null}
                  <span className="flex-[2]" style={{ background: bg }} />
                  <span className="flex-1" style={{ background: head }} />
                  <span className="flex-1" style={{ background: accent }} />
                </button>
              );
            })}
          </div>
        </section>

        <section>
          <div className="flex items-baseline justify-between">
            <h2 className="text-[14px] font-medium">{c.stamps}</h2>
            <span className="text-[13px] text-ink-3">{c.stampsHint}</span>
          </div>
          <div className="mt-3 grid grid-cols-4 gap-2">
            {STAMPS.map((st) => {
              const on = s.stamps.includes(st);
              return (
                <button
                  key={st}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    if (on) set({ stamps: s.stamps.filter((x) => x !== st) });
                    else if (s.stamps.length < 4) set({ stamps: [...s.stamps, st] });
                    else toast(c.stampsHint);
                  }}
                  className={cn('flex aspect-square flex-col items-center justify-center gap-1 rounded-[14px] border bg-card transition-[border-color,transform] active:scale-95', on ? 'border-accent' : 'border-line hover:border-line-2')}
                >
                  <StampArt stamp={st} size={30} />
                  <span className="text-[11px] text-ink-3">{STAMP_LABEL[st]}</span>
                </button>
              );
            })}
          </div>
        </section>

        <section>
          <h2 className="text-[14px] font-medium">{c.tune}</h2>
          <div className="mt-3 flex flex-col gap-1.5">
            {TUNES.map((t) => {
              const on = s.tune === t;
              const isPlaying = playing === t;
              return (
                <div key={t} className={cn('flex items-center gap-2 rounded-[14px] border bg-card p-1.5 pl-4 transition-colors', on ? 'border-accent' : 'border-line')}>
                  <button type="button" className="flex-1 py-1.5 text-left text-[15px]" onClick={() => set({ tune: t })} aria-pressed={on}>
                    {TUNE_NAMES[t]}
                  </button>
                  <button type="button" className="grid size-9 place-items-center rounded-full bg-bg-2 text-ink-2 hover:text-ink" onClick={() => (isPlaying ? player.stop() : player.play(t))} aria-label={isPlaying ? `Pause ${TUNE_NAMES[t]}` : `Play ${TUNE_NAMES[t]}`}>
                    {isPlaying ? <Pause className="size-4" /> : <Play className="size-4" />}
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        <Field label={c.note} hint={c.noteHint} htmlFor="f-note">
          <textarea id="f-note" className={cn(inputCls, 'h-auto min-h-24 py-3 leading-snug')} rows={3} maxLength={400} value={s.hiddenNote} placeholder={c.notePh} onChange={(e) => set({ hiddenNote: e.target.value })} />
        </Field>

        {s.editing ? null : <AddressField value={s.slugWanted} name={s.brief.name} onChange={(slugWanted) => set({ slugWanted })} />}

        <Field label={c.opensAt} hint={c.opensAtHint} htmlFor="f-open">
          <input id="f-open" type="datetime-local" className={cn(inputCls, '[color-scheme:dark]')} value={s.opensAt} onChange={(e) => set({ opensAt: e.target.value })} />
        </Field>

        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg/85 px-4 pt-3 backdrop-blur-md pb-safe lg:static lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
          <div className="flex gap-2">
            <Button variant="primary" size="lg" className="w-full" onClick={onWrap} disabled={!done || wrapping || !isComplete(s.blocks)}>
              <Gift />
              {s.editing ? (wrapping ? c.saving : c.save) : wrapping ? c.wrapping : c.wrap}
            </Button>
          </div>
        </div>
      </aside>
    </div>
  );
}

/** Mirrors the server's slugify, for the address preview only. */
function previewSlug(raw: string): string {
  return (
    raw
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 20)
      .replace(/-+$/g, '') || 'friend'
  );
}

type SlugCheck = { state: 'idle' } | { state: 'checking' } | { state: 'ok'; slug: string } | { state: 'bad'; slug: string; reason: string };

/** The custom link, checked with the server as they type. */
function AddressField({ value, name, onChange }: { value: string; name: string; onChange: (v: string) => void }) {
  const [check, setCheck] = useState<SlugCheck>({ state: 'idle' });
  useEffect(() => {
    if (!value.trim()) return setCheck({ state: 'idle' });
    setCheck({ state: 'checking' });
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      api
        .slug(value, ctrl.signal)
        .then((r) => setCheck(r.available ? { state: 'ok', slug: r.slug } : { state: 'bad', slug: r.slug, reason: r.reason ?? '' }))
        .catch(() => !ctrl.signal.aborted && setCheck({ state: 'idle' }));
    }, 280);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [value]);

  const status =
    check.state === 'checking' ? (
      <span className="flex items-center gap-1.5 text-ink-3">
        <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
        {c.addressChecking}
      </span>
    ) : check.state === 'ok' ? (
      <span className="flex items-center gap-1.5 text-[#7fe0b0]">
        <Check className="size-3.5" aria-hidden="true" />
        {c.addressFree}
      </span>
    ) : check.state === 'bad' ? (
      <span className="text-[#ff8a8f]">{check.reason}</span>
    ) : (
      <span className="text-ink-3">{c.addressAuto}</span>
    );

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="f-slug" className="text-[14px] font-medium text-ink">
        {c.address}
      </label>
      <div className={cn('flex h-12 items-center rounded-[14px] border bg-bg-2 pl-3 transition-[border-color,box-shadow] focus-within:shadow-[0_0_0_4px_rgb(246_185_79/0.12)]', check.state === 'bad' ? 'border-[#ea3943]' : check.state === 'ok' ? 'border-[#16c784]/60' : 'border-line focus-within:border-line-2')}>
        <Link2 className="mr-2 size-4 shrink-0 text-ink-3" aria-hidden="true" />
        <span className="shrink-0 font-mono text-[13px] text-ink-3">/~</span>
        <input
          id="f-slug"
          className="h-full min-w-0 flex-1 bg-transparent pr-3 font-mono text-[15px] text-ink outline-none placeholder:text-ink-3"
          value={value}
          maxLength={24}
          placeholder={previewSlug(name) === 'friend' ? c.addressPh : previewSlug(name)}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          onChange={(e) => onChange(e.target.value.toLowerCase().replace(/\s+/g, '-'))}
          aria-describedby="f-slug-status"
        />
      </div>
      <span id="f-slug-status" className="text-[13px]" aria-live="polite">
        {status}
      </span>
      <span className="text-[12px] text-ink-3">{c.addressHint}</span>
    </div>
  );
}

// ---------------------------------------------------------------------------

function CopyRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  const [done, setDone] = useState(false);
  return (
    <div className="flex flex-col gap-2">
      <span className="text-[13px] text-ink-3">{label}</span>
      <div className={cn('flex items-center gap-2 rounded-full border bg-bg-2 p-1.5 pl-4', strong ? 'border-accent/60' : 'border-line')}>
        <span className="min-w-0 flex-1 truncate font-mono text-[13px] text-ink">{value}</span>
        <Button
          size="sm"
          variant={strong ? 'light' : 'secondary'}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(value);
              setDone(true);
              setTimeout(() => setDone(false), 1600);
            } catch {
              toast(value);
            }
          }}
        >
          {done ? <Check /> : <Copy />}
          {done ? c.copied : c.copy}
        </Button>
      </div>
    </div>
  );
}

function Done({ s, onReset }: { s: State; onReset: () => void }) {
  const [cardOpen, setCardOpen] = useState(false);
  if (!s.result) return null;
  const gift = absolute(`${pageUrl(s.result.slug)}?gift=${s.result.giftKey}`);
  const pub = absolute(pageUrl(s.result.slug));
  const canShare = typeof navigator !== 'undefined' && 'share' in navigator;
  const manage = s.result.editKey ? manageLink(s.result.slug, s.result.editKey) : null;
  return (
    <div className="mx-auto max-w-2xl px-5 pb-20 pt-10 sm:pt-16">
      <div className={`y2k hood-${s.brief.hood} mb-8 flex h-40 items-center justify-center gap-4 rounded-[26px]`} style={paletteStyle(s.palette, s.brief.hood)}>
        {s.stamps.slice(0, 3).map((st, i) => (
          <motion.span key={st} initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.1 + i * 0.08, type: 'spring', stiffness: 300, damping: 18 }}>
            <StampArt stamp={st} size={56} />
          </motion.span>
        ))}
      </div>
      <span className="tag">{c.doneTag}</span>
      <h1 className="h2 mt-4 text-[38px] sm:text-[52px]">{s.editing ? c.savedTitle(s.brief.name) : c.doneTitle(s.brief.name)}</h1>
      <p className="mt-3 text-[17px] text-ink-2">{c.doneLede}</p>
      <div className="mt-8 flex flex-col gap-5">
        <CopyRow label={c.giftLink} value={gift} strong />
        <div className="flex flex-col gap-1">
          <CopyRow label={c.publicLink} value={pub} />
          <span className="text-[13px] text-ink-3">{c.publicHint}</span>
        </div>
        {manage ? (
          <div className="flex flex-col gap-1">
            <CopyRow label={c.manageLink} value={manage} />
            <span className="text-[13px] text-ink-3">{c.manageHint}</span>
          </div>
        ) : null}
      </div>
      <div className="mt-8 flex flex-wrap gap-3">
        {canShare ? (
          <Button
            variant="primary"
            size="lg"
            onClick={() => navigator.share({ title: `A homepage for ${s.brief.name}`, text: `I made you something. Open it here:`, url: gift }).catch(() => {})}
          >
            <Share2 />
            {c.share}
          </Button>
        ) : null}
        <Button size="lg" onClick={() => setCardOpen(true)}>
          <QrCode />
          {c.giftCard}
        </Button>
        <Button size="lg" onClick={() => navigate('/console')}>
          <LayoutGrid />
          {c.console}
        </Button>
        <Button size="lg" variant="ghost" onClick={() => navigate(pageUrl(s.result!.slug))}>
          {c.view}
          <ArrowRight />
        </Button>
        <Button size="lg" variant="ghost" onClick={onReset}>
          {c.startOver}
        </Button>
      </div>
      <GiftCardSheet
        open={cardOpen}
        onOpenChange={setCardOpen}
        info={cardOpen ? { slug: s.result.slug, name: s.brief.name, from: s.brief.from, palette: s.palette, occasion: s.brief.occasion, url: gift } : null}
      />
    </div>
  );
}
