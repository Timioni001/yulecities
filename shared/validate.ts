// Input and model-output schemas. Everything that crosses the wire is
// checked here, so templates only ever see clean, bounded text.
import { z } from 'zod/v4';
import { ALL_PALETTES, AVATARS, HOODS, STAMPS, TUNES } from './hoods.ts';
import { OCCASIONS } from './occasions.ts';

/** One line of plain text: no tags, no control chars, no em dashes. */
export function cleanText(s: unknown, max: number): string {
  if (typeof s !== 'string') return '';
  return s
    .replace(/<[^>]*>/g, '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/[–—]/g, ', ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

const line = (max: number) => z.string().transform((s) => cleanText(s, max));

export const blockSchemas = {
  title: line(60).pipe(z.string().min(1)),
  marquee: line(140).pipe(z.string().min(1)),
  welcome: line(420).pipe(z.string().min(1)),
  about: z.array(line(90)).transform((a) => a.filter(Boolean).slice(0, 5)).pipe(z.array(z.string()).min(1)),
  top5: z.array(line(70)).transform((a) => a.filter(Boolean).slice(0, 5)).pipe(z.array(z.string()).min(1)),
  coolLinks: z
    .array(z.object({ label: line(40), blurb: line(90) }))
    .transform((a) => a.filter((l) => l.label).slice(0, 5))
    .pipe(z.array(z.object({ label: z.string(), blurb: z.string() })).min(1)),
  guestbookPrompt: line(100).pipe(z.string().min(1)),
};

export const blocksSchema = z.object(blockSchemas);

export const briefSchema = z.object({
  name: line(24).pipe(z.string().min(1, 'Add their name')),
  loves: z.array(line(40)).transform((a) => a.filter(Boolean).slice(0, 5)).pipe(z.array(z.string()).min(1, 'Add at least one thing they love')),
  joke: line(140),
  relation: line(40),
  from: line(24),
  hood: z.enum(HOODS),
  occasion: z.enum(OCCASIONS).catch('christmas'),
});

export const draftSchema = z.object({
  brief: briefSchema,
  blocks: blocksSchema,
  palette: z.enum(ALL_PALETTES as [string, ...string[]]),
  stamps: z.array(z.enum(STAMPS)).max(4),
  tune: z.enum(TUNES),
  hiddenNote: line(400),
  opensAt: z.string().datetime().nullable(),
  slug: z.string().max(40).optional(),
});

export const avatarSchema = z.enum(AVATARS);
export const stampSchema = z.enum(STAMPS);
