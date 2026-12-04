// A gift page, rendered from validated JSON blocks into our own 1999
// templates. Model output is only ever text here, never markup or script.

import { RotateCcw } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Hood, Stamp, Tune } from '../../shared/hoods.ts';
import { OCCASION_META, occasionOf, type Occasion } from '../../shared/occasions.ts';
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
    <div ref={p.innerRef} className={cn('y2k', `hood-${p.hood}`, p.className)} style={paletteStyle(p.palette, p.hood)}>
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

        <table className="y-table mt-3">
          <tbody>
            <tr>
              <td style={{ width: '60%' }}>
                <div className="y-panel y-block relative">
                  <h2 className="y-h" style={{ color: 'inherit' }}>
                    Welcome!!
                  </h2>
                  {b.welcome !== undefined ? <p className="m-0">{text('welcome', 420, true)}</p> : <Loading label="welcome" />}
                  {redo('welcome')}
                </div>
              </td>
              <td>
                <div className="y-panel y-block relative">
                  <h2 className="y-h" style={{ color: 'inherit' }}>
                    About me
                  </h2>
                  {b.about ? <ul className="y-list">{list('about', 90)}</ul> : <Loading label="about me" />}
                  {redo('about')}
                </div>
              </td>
            </tr>
          </tbody>
        </table>

        <hr className="y-hr" />

        <table className="y-table">
          <tbody>
            <tr>
              <td style={{ width: '50%' }}>
                <div className="y-panel y-block relative">
                  <h2 className="y-h" style={{ color: 'inherit' }}>
                    My Top 5
                  </h2>
                  {b.top5 ? <ol className="y-list">{list('top5', 70)}</ol> : <Loading label="top 5" />}
                  {redo('top5')}
                </div>
              </td>
              <td>
                <div className="y-panel y-block relative">
                  <h2 className="y-h" style={{ color: 'inherit' }}>
                    Cool Links
                  </h2>
                  {b.coolLinks ? (
                    <ul className="y-list">
                      {b.coolLinks.map((l, i) => (
                        <li key={i}>
                          {edit && p.onEdit ? (
                            <>
                              <span className="y-link">
                                <EditableText
                                  value={l.label}
                                  max={40}
                                  label={`link ${i + 1}`}
                                  onChange={(x) => p.onEdit!('coolLinks', b.coolLinks!.map((c, j) => (j === i ? { ...c, label: x } : c)))}
                                />
                              </span>
                              {': '}
                              <EditableText
                                value={l.blurb}
                                max={90}
                                label={`link ${i + 1} note`}
                                onChange={(x) => p.onEdit!('coolLinks', b.coolLinks!.map((c, j) => (j === i ? { ...c, blurb: x } : c)))}
                              />
                            </>
                          ) : (
                            <>
                              <span className="y-link">
                                <Typed text={l.label} animate={isFresh('coolLinks')} />
                              </span>
                              {l.blurb ? (
                                <>
                                  {': '}
                                  <Typed text={l.blurb} animate={isFresh('coolLinks')} />
                                </>
                              ) : null}
                            </>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <Loading label="links" />
                  )}
                  {redo('coolLinks')}
                </div>
              </td>
            </tr>
          </tbody>
        </table>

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
