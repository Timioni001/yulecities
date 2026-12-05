// A gift page, rendered from validated JSON blocks into our own 1999
// templates. Model output is only ever text here, never markup or script.

import { RotateCcw } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Hood, Stamp, Tune } from '../../shared/hoods.ts';
import { OCCASION_META, occasionOf, type Occasion } from '../../shared/occasions.ts';
import type { Design, Extra, SectionKey } from '../../shared/design.ts';
import type { BlockKey, Blocks } from '../../shared/types.ts';
import { cn } from '../lib/utils.ts';
import { paletteStyle } from './palettes.ts';
import { StampArt } from './pixels.tsx';
import { Badges, EditableText, HitCounter, Marquee, TunePlayer, Typed, UnderConstruction } from './widgets.tsx';

export type PageMode = 'live' | 'build' | 'edit';

export interface RetroPageProps {
  name: string;
  from: string;
  hood: Hood;
  occasion?: Occasion;
  palette: string;
  stamps: Stamp[];
  tune: Tune;
  blocks: Partial<Blocks>;
  /** The writer's design. Without one the page uses the classic layout. */
  design?: Design;
  onDesign?: (d: Design) => void;
  mode: PageMode;
  /** Blocks that just streamed in and should type themselves. */
  fresh?: ReadonlySet<BlockKey>;
  onEdit?: <K extends BlockKey>(key: K, value: Blocks[K]) => void;
  onRegen?: (key: BlockKey) => void;
  regenBusy?: BlockKey | null;
  hits?: number;
  updatedAt?: string;
  top?: ReactNode;
  whosHere?: ReactNode;
  wishlist?: ReactNode;
  guestbook?: ReactNode;
  canChangeTune?: boolean;
  onTune?: (t: Tune) => void;
  className?: string;
  innerRef?: React.Ref<HTMLDivElement>;
}

const LABEL: Record<BlockKey, string> = {
  title: 'title',
  marquee: 'scrolling banner',
  welcome: 'welcome',
  about: 'about me',
  top5: 'top 5',
  coolLinks: 'cool links',
  guestbookPrompt: 'guestbook prompt',
};

function Loading({ label }: { label: string }) {
  return (
    <div className="y-loading" aria-label={`Loading ${label}`}>
      <span className="y-blink">Loading {label}...</span>
    </div>
  );
}

export function RetroPage(p: RetroPageProps) {
  const b = p.blocks;
  const edit = p.mode === 'edit';
  const isFresh = (k: BlockKey) => p.fresh?.has(k) ?? false;

  const text = (k: 'title' | 'marquee' | 'welcome' | 'guestbookPrompt', max: number, multiline = false) => {
    const v = b[k];
    if (v === undefined) return null;
    if (edit && p.onEdit) return <EditableText value={v} max={max} label={LABEL[k]} multiline={multiline} onChange={(x) => p.onEdit!(k, x)} />;
    return <Typed text={v} animate={isFresh(k)} />;
  };

  const list = (k: 'about' | 'top5', max: number) => {
    const v = b[k] ?? [];
    return v.map((item, i) => (
      <li key={i}>
        {edit && p.onEdit ? (
          <EditableText
            value={item}
            max={max}
            label={`${LABEL[k]} line ${i + 1}`}
            onChange={(x) => {
              const next = [...v];
              next[i] = x;
              p.onEdit!(k, next);
            }}
          />
        ) : (
          <Typed text={item} animate={isFresh(k)} />
        )}
      </li>
    ));
  };

  const redo = (k: BlockKey) =>
    edit && p.onRegen ? (
      <button type="button" className="y-btn y-redo" onClick={() => p.onRegen!(k)} disabled={p.regenBusy === k} aria-label={`Redo the ${LABEL[k]}`}>
        <RotateCcw size={13} className={p.regenBusy === k ? 'animate-spin' : undefined} />
        {p.regenBusy === k ? '...' : 'Redo'}
      </button>
    ) : null;

  const stampAt = (i: number, size: number) => (p.stamps[i] ? <StampArt stamp={p.stamps[i]} size={size} className="y-stamp" /> : null);

  return (
    <div
      ref={p.innerRef}
      className={cn('y2k', `hood-${p.hood}`, p.palette === 'custom' && p.design && 'y-designed', p.className)}
      style={paletteStyle(p.palette, p.hood, p.design)}
      data-panel={p.palette === 'custom' ? p.design?.panel : undefined}
    >
      {p.top}
      <div className="y-wrap">
        {p.name ? <OccasionBanner occasion={p.occasion} name={p.name} /> : null}
        {/* Title */}
        <div className="y-block relative flex items-center justify-center gap-3">
          {stampAt(0, 44)}
          <h1 className="y-title min-w-0 flex-1">{b.title !== undefined ? text('title', 60) : <Loading label="title" />}</h1>
          {stampAt(1, 44)}
          {redo('title')}
        </div>

        <div className="y-block relative mt-2">
          {b.marquee !== undefined ? edit ? <div className="y-marquee is-static">{text('marquee', 140)}</div> : <Marquee text={b.marquee} /> : <Loading label="banner" />}
          {redo('marquee')}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center">
          <span className="y-small">You are visitor number</span>
          <HitCounter hits={p.hits ?? 0} />
        </div>

        <Sections p={p} text={text} list={list} redo={redo} isFresh={isFresh} />

        {p.stamps.length > 2 ? (
          <div className="mt-4 flex justify-center gap-4" aria-hidden="true">
            {p.stamps.slice(2).map((s, i) => (
              <StampArt key={`${s}-${i}`} stamp={s} size={36} className="y-stamp" />
            ))}
          </div>
        ) : null}

        <hr className="y-hr" />

        <div className="flex flex-col gap-3">
          {p.wishlist}
          <TunePlayer tune={p.tune} canChange={p.canChangeTune} onChange={p.onTune} />
          {p.whosHere}
          {p.guestbook ?? (
            <div className="y-panel y-block relative">
              <h3 className="y-h" style={{ color: 'inherit' }}>
                Guestbook
              </h3>
              {b.guestbookPrompt !== undefined ? <p className="m-0 italic">{text('guestbookPrompt', 100)}</p> : <Loading label="guestbook" />}
              {redo('guestbookPrompt')}
              <p className="y-small mb-0 mt-2 opacity-70">Opens for signatures once the page is unwrapped.</p>
            </div>
          )}
        </div>

        {p.mode !== 'live' ? <UnderConstruction /> : null}

        <div className="mt-6">
          <Badges />
        </div>
        <p className="y-small mt-4 text-center opacity-90">
          This homepage was made with love{p.from ? ` by ${p.from}` : ''} for {p.name}.
          <br />
          {p.updatedAt ? `Last updated ${new Date(p.updatedAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}. ` : ''}
          Part of the YuleCities holiday webring.
        </p>
      </div>
    </div>
  );
}

/** A ribbon over the page that says what it celebrates. */
export function OccasionBanner({ occasion, name }: { occasion?: Occasion; name: string }) {
  const m = OCCASION_META[occasionOf(occasion)];
  return (
    <div className="y-occasion" data-occasion={m.id}>
      <span aria-hidden="true">*</span>
      <span>{m.banner.replace('{Name}', name)}</span>
      <span aria-hidden="true">*</span>
    </div>
  );
}

type TextFn = (k: 'title' | 'marquee' | 'welcome' | 'guestbookPrompt', max: number, multiline?: boolean) => ReactNode;
type ListFn = (k: 'about' | 'top5', max: number) => ReactNode;

const SIDE: SectionKey[] = ['about', 'top5', 'coolLinks'];
const WIDE_EXTRAS: Extra['kind'][] = ['quote', 'shrine', 'timeline'];

/** The page body: base sections and extras, in the order and layout the writer picked. */
function Sections({ p, text, list, redo, isFresh }: { p: RetroPageProps; text: TextFn; list: ListFn; redo: (k: BlockKey) => ReactNode; isFresh: (k: BlockKey) => boolean }) {
  const b = p.blocks;
  const edit = p.mode === 'edit';
  const d = p.design;
  const layout = d?.layout ?? 'classic';
  const order: SectionKey[] = d?.order ?? ['welcome', 'about', 'top5', 'coolLinks'];

  const setExtra = (i: number, x: Extra) => d && p.onDesign?.({ ...d, extras: d.extras.map((e, j) => (j === i ? x : e)) });
  const ed = (value: string, max: number, label: string, set: (v: string) => void, multiline = false) =>
    edit && p.onDesign ? <EditableText value={value} max={max} label={label} multiline={multiline} onChange={set} /> : <>{value}</>;

  const panel = (key: string, title: string, body: ReactNode, opts: { wide?: boolean; redoKey?: BlockKey; className?: string } = {}) => (
    <div key={key} className={cn('y-panel y-block relative', opts.wide && 'y-wide', opts.className)}>
      <h2 className="y-h" style={{ color: 'inherit' }}>
        {title}
      </h2>
      {body}
      {opts.redoKey ? redo(opts.redoKey) : null}
    </div>
  );

  const extra = (i: number) => {
    const x = d?.extras[i];
    if (!x) return null;
    const wide = layout !== 'sidebar' && WIDE_EXTRAS.includes(x.kind);
    switch (x.kind) {
      case 'nowPlaying':
        return panel(`x${i}`, 'Now playing', (
          <div className="y-now">
            <span className="y-disc" aria-hidden="true" />
            <div className="min-w-0">
              <b>{ed(x.title, 60, 'song', (v) => setExtra(i, { ...x, title: v }))}</b>
              {x.artist ? <div className="y-small">by {ed(x.artist, 50, 'artist', (v) => setExtra(i, { ...x, artist: v }))}</div> : null}
              {x.note ? <div className="y-small italic">{ed(x.note, 100, 'note', (v) => setExtra(i, { ...x, note: v }))}</div> : null}
            </div>
          </div>
        ), { wide });
      case 'quote':
        return panel(`x${i}`, 'Words to live by', (
          <>
            <p className="y-quote">&ldquo;{ed(x.text, 160, 'quote', (v) => setExtra(i, { ...x, text: v }), true)}&rdquo;</p>
            {x.by ? <p className="y-small m-0">~ {ed(x.by, 40, 'quote by', (v) => setExtra(i, { ...x, by: v }))}</p> : null}
          </>
        ), { wide });
      case 'facts':
        return panel(`x${i}`, x.title, (
          <table className="y-facts">
            <tbody>
              {x.items.map((it, j) => (
                <tr key={j}>
                  <td>{ed(it.label, 40, `fact ${j + 1}`, (v) => setExtra(i, { ...x, items: x.items.map((y, k) => (k === j ? { ...y, label: v } : y)) }))}</td>
                  <td>{ed(it.value, 30, `fact ${j + 1} value`, (v) => setExtra(i, { ...x, items: x.items.map((y, k) => (k === j ? { ...y, value: v } : y)) }))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ), { wide });
      case 'timeline':
        return panel(`x${i}`, x.title, (
          <ul className="y-timeline">
            {x.items.map((it, j) => (
              <li key={j}>
                <b>{ed(it.when, 20, `moment ${j + 1}`, (v) => setExtra(i, { ...x, items: x.items.map((y, k) => (k === j ? { ...y, when: v } : y)) }))}</b>
                {ed(it.text, 90, `moment ${j + 1} text`, (v) => setExtra(i, { ...x, items: x.items.map((y, k) => (k === j ? { ...y, text: v } : y)) }))}
              </li>
            ))}
          </ul>
        ), { wide });
      case 'shrine':
        return panel(`x${i}`, x.title, (
          <div className="y-shrine">
            <div className="y-candles" aria-hidden="true">i i i</div>
            <p className="m-0">{ed(x.text, 260, 'shrine', (v) => setExtra(i, { ...x, text: v }), true)}</p>
          </div>
        ), { wide });
    }
  };

  const section = (k: SectionKey): ReactNode => {
    switch (k) {
      case 'welcome':
        return panel('welcome', 'Welcome!!', b.welcome !== undefined ? <p className="m-0">{text('welcome', 420, true)}</p> : <Loading label="welcome" />, { redoKey: 'welcome', wide: layout === 'scrapbook' });
      case 'about':
        return panel('about', 'About me', b.about ? <ul className="y-list">{list('about', 90)}</ul> : <Loading label="about me" />, { redoKey: 'about' });
      case 'top5':
        return panel('top5', 'My Top 5', b.top5 ? <ol className="y-list">{list('top5', 70)}</ol> : <Loading label="top 5" />, { redoKey: 'top5' });
      case 'coolLinks':
        return panel('coolLinks', 'Cool Links', b.coolLinks ? <CoolLinks p={p} isFresh={isFresh('coolLinks')} /> : <Loading label="links" />, { redoKey: 'coolLinks' });
      default:
        return extra(Number(k.slice(1)));
    }
  };

  if (layout === 'sidebar') {
    const isSide = (k: SectionKey) => SIDE.includes(k) || (k.startsWith('x') && ['facts', 'nowPlaying'].includes(d?.extras[Number(k.slice(1))]?.kind ?? ''));
    return (
      <div className="y-sections lay-sidebar mt-3">
        <div className="y-col">{order.filter(isSide).map(section)}</div>
        <div className="y-col">{order.filter((k) => !isSide(k)).map(section)}</div>
      </div>
    );
  }
  return <div className={cn('y-sections mt-3', `lay-${layout}`)}>{order.map(section)}</div>;
}

function CoolLinks({ p, isFresh }: { p: RetroPageProps; isFresh: boolean }) {
  const links = p.blocks.coolLinks ?? [];
  const edit = p.mode === 'edit' && p.onEdit;
  return (
    <ul className="y-list">
      {links.map((l, i) => (
        <li key={i}>
          {edit ? (
            <>
              <span className="y-link">
                <EditableText value={l.label} max={40} label={`link ${i + 1}`} onChange={(x) => p.onEdit!('coolLinks', links.map((c, j) => (j === i ? { ...c, label: x } : c)))} />
              </span>
              {': '}
              <EditableText value={l.blurb} max={90} label={`link ${i + 1} note`} onChange={(x) => p.onEdit!('coolLinks', links.map((c, j) => (j === i ? { ...c, blurb: x } : c)))} />
            </>
          ) : (
            <>
              <span className="y-link">
                <Typed text={l.label} animate={isFresh} />
              </span>
              {l.blurb ? (
                <>
                  {': '}
                  <Typed text={l.blurb} animate={isFresh} />
                </>
              ) : null}
            </>
          )}
        </li>
      ))}
    </ul>
  );
}
