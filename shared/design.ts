// A page's design, picked by the writer from the description: colours, fonts,
// background, layout, section order and a few extra sections. It is plain
// validated data. The browser maps every value onto our own templates.

import { z } from 'zod/v4';
import { cleanText } from './text.ts';

export const HEAD_FONTS = ['times', 'comic', 'impact', 'courier', 'pixel', 'script', 'georgia'] as const;
export const BODY_FONTS = ['times', 'verdana', 'comic', 'courier', 'georgia'] as const;
export const MOTIFS = ['flakes', 'stars', 'bricks', 'grid', 'checks', 'dots', 'stripes', 'hearth', 'waves', 'hearts', 'notes', 'plain'] as const;
export const LAYOUTS = ['classic', 'single', 'sidebar', 'scrapbook'] as const;
export const PANELS = ['ridge', 'dashed', 'double', 'glow'] as const;
export const BASE_SECTIONS = ['welcome', 'about', 'top5', 'coolLinks'] as const;
export const EXTRA_KINDS = ['nowPlaying', 'quote', 'facts', 'timeline', 'shrine'] as const;
export const EXTRA_MAX = 3;

export type HeadFont = (typeof HEAD_FONTS)[number];
export type BodyFont = (typeof BODY_FONTS)[number];
export type Motif = (typeof MOTIFS)[number];
export type Layout = (typeof LAYOUTS)[number];
export type PanelStyle = (typeof PANELS)[number];
/** A base section, or an extra by its index: "x0", "x1", "x2". */
export type SectionKey = (typeof BASE_SECTIONS)[number] | `x${number}`;

export type Extra =
  | { kind: 'nowPlaying'; title: string; artist: string; note: string }
  | { kind: 'quote'; text: string; by: string }
  | { kind: 'facts'; title: string; items: { label: string; value: string }[] }
  | { kind: 'timeline'; title: string; items: { when: string; text: string }[] }
  | { kind: 'shrine'; title: string; text: string };

export interface DesignColors {
  bg: string;
  pattern: string;
  panel: string;
  panelInk: string;
  ink: string;
  head: string;
  link: string;
  accent: string;
  border: string;
}

export interface Design {
  colors: DesignColors;
  motif: Motif;
  headFont: HeadFont;
  bodyFont: BodyFont;
  layout: Layout;
  panel: PanelStyle;
  order: SectionKey[];
  extras: Extra[];
}

// --- colour checks -------------------------------------------------------

const HEX = /^#[0-9a-f]{6}$/i;

function lum(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

/** WCAG contrast ratio between two #rrggbb colours. */
export function contrast(a: string, b: string): number {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

/** The colour if it reads on the background, else black or white, whichever reads better. */
function readable(fg: string, bg: string, min: number): string {
  if (contrast(fg, bg) >= min) return fg;
  return contrast('#000000', bg) >= contrast('#ffffff', bg) ? '#111111' : '#ffffff';
}

/** Makes any colour set legible: body text 4.5:1, headings and links 3:1. */
export function fixColors(c: DesignColors): DesignColors {
  return {
    ...c,
    panelInk: readable(c.panelInk, c.panel, 4.5),
    ink: readable(c.ink, c.bg, 4.5),
    head: readable(c.head, c.bg, 3),
    link: readable(c.link, c.panel, 3),
  };
}

// --- schema --------------------------------------------------------------

const line = (max: number) => z.string().transform((s) => cleanText(s, max));
const hex = z.string().transform((s) => s.trim().toLowerCase()).pipe(z.string().regex(HEX));

const extraSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('nowPlaying'), title: line(60).pipe(z.string().min(1)), artist: line(50), note: line(100) }),
  z.object({ kind: z.literal('quote'), text: line(160).pipe(z.string().min(1)), by: line(40) }),
  z.object({
    kind: z.literal('facts'),
    title: line(40).pipe(z.string().min(1)),
    items: z.array(z.object({ label: line(40), value: line(30) })).transform((a) => a.filter((i) => i.label && i.value).slice(0, 5)).pipe(z.array(z.any()).min(1)),
  }),
  z.object({
    kind: z.literal('timeline'),
    title: line(40).pipe(z.string().min(1)),
    items: z.array(z.object({ when: line(20), text: line(90) })).transform((a) => a.filter((i) => i.when && i.text).slice(0, 5)).pipe(z.array(z.any()).min(1)),
  }),
  z.object({ kind: z.literal('shrine'), title: line(50).pipe(z.string().min(1)), text: line(260).pipe(z.string().min(1)) }),
]);

const colorsSchema = z.object({ bg: hex, pattern: hex, panel: hex, panelInk: hex, ink: hex, head: hex, link: hex, accent: hex, border: hex });

export const designSchema = z
  .object({
    colors: colorsSchema,
    motif: z.enum(MOTIFS).catch('dots'),
    headFont: z.enum(HEAD_FONTS).catch('times'),
    bodyFont: z.enum(BODY_FONTS).catch('times'),
    layout: z.enum(LAYOUTS).catch('classic'),
    panel: z.enum(PANELS).catch('ridge'),
    order: z.array(z.string()).catch([]),
    // Drop the extras that do not validate instead of failing the whole design.
    extras: z
      .array(z.unknown())
      .catch([])
      .transform((a) => a.map((x) => extraSchema.safeParse(x)).flatMap((r) => (r.success ? [r.data as Extra] : [])).slice(0, EXTRA_MAX)),
  })
  .transform((d) => ({ ...d, colors: fixColors(d.colors), order: normalOrder(d.order, d.extras.length) }) as Design);

/** Every base section and extra exactly once: the writer's order first, missing ones after. */
export function normalOrder(order: string[], extras: number): SectionKey[] {
  const all: SectionKey[] = [...BASE_SECTIONS, ...Array.from({ length: extras }, (_, i) => `x${i}` as SectionKey)];
  const seen = new Set<string>();
  const out: SectionKey[] = [];
  for (const k of order) {
    if (!all.includes(k as SectionKey) || seen.has(k)) continue;
    seen.add(k);
    out.push(k as SectionKey);
  }
  for (const k of all) if (!seen.has(k)) out.push(k);
  return out;
}

/** All the words in a design, for moderation. */
export function designText(d: Design | undefined): string[] {
  if (!d) return [];
  return d.extras.flatMap((x) => {
    switch (x.kind) {
      case 'nowPlaying':
        return [x.title, x.artist, x.note];
      case 'quote':
        return [x.text, x.by];
      case 'facts':
        return [x.title, ...x.items.flatMap((i) => [i.label, i.value])];
      case 'timeline':
        return [x.title, ...x.items.flatMap((i) => [i.when, i.text])];
      case 'shrine':
        return [x.title, x.text];
    }
  });
}

/** The JSON shape we ask the writer for, as a prompt line. */
export const DESIGN_PROMPT = [
  'First, design the page to fit this person. Make it feel like theirs, not a template.',
  `{"key":"design","value":{"colors":{"bg":"#rrggbb page background","pattern":"#rrggbb pattern colour, close to bg","panel":"#rrggbb box background","panelInk":"#rrggbb text in boxes","ink":"#rrggbb text on the background","head":"#rrggbb big title colour","link":"#rrggbb link colour on panel","accent":"#rrggbb bright accent","border":"#rrggbb box border"},"motif":"one of: ${MOTIFS.join(', ')}","headFont":"one of: ${HEAD_FONTS.join(', ')}","bodyFont":"one of: ${BODY_FONTS.join(', ')}","layout":"one of: ${LAYOUTS.join(', ')}","panel":"one of: ${PANELS.join(', ')}","order":["welcome","about","top5","coolLinks","x0","x1"],"extras":[up to 3 extra sections]}}`,
  'Extra section shapes (pick the ones that suit them, x0 is the first extra, x1 the second):',
  '{"kind":"nowPlaying","title":"a made-up song or record","artist":"made-up artist","note":"one line"}',
  '{"kind":"quote","text":"a quote they would say, max 140 chars","by":"who said it"}',
  '{"kind":"facts","title":"box title","items":[{"label":"funny stat name","value":"short value"}]}  (3 to 5 items)',
  '{"kind":"timeline","title":"box title","items":[{"when":"year or moment","text":"what happened"}]}  (3 to 5 items)',
  '{"kind":"shrine","title":"a dedication to something they love","text":"2 sentences"}',
  'Colours: pick a palette that matches their loves and the occasion. Text must be easy to read on its background.',
].join('\n');
