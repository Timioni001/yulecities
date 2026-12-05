// The page generator. It asks Claude through the Netlify AI Gateway for a
// page as JSON lines, checks each block as it arrives and streams it to the
// giver. The model never writes HTML: our templates render the blocks.
// Anything missing, slow or invalid is filled by the template writer.

import Anthropic from '@anthropic-ai/sdk';
import { ALL_PALETTES, HOOD_META, STAMPS, type Stamp } from '../shared/hoods.ts';
import { OCCASION_META, occasionOf } from '../shared/occasions.ts';
import type { BlockKey, Blocks, Brief, BuildEvent } from '../shared/types.ts';
import { BLOCK_ORDER } from '../shared/types.ts';
import { DESIGN_PROMPT, designSchema, type Design } from '../shared/design.ts';
import { blockSchemas } from '../shared/validate.ts';
import { templateArt, templateBlock, templateBlocks, templateDesign } from './fallback.ts';
import { sleep } from './util.ts';

export interface GeneratorOptions {
  env: Record<string, string | undefined>;
  log: (m: string) => void;
  /** Delay between template blocks, so the fallback still "types in". */
  paceMs?: number;
}

export interface Generator {
  readonly ai: boolean;
  stream(brief: Brief, emit: (e: BuildEvent) => void, signal: AbortSignal): Promise<void>;
  regen<K extends BlockKey>(brief: Brief, key: K, current: Blocks, salt: number): Promise<Blocks[K]>;
  regenDesign(brief: Brief, current: Blocks, salt: number): Promise<Design>;
}

const FIRST_BLOCK_MS = 12_000;
const TOTAL_MS = 50_000;
const REGEN_MS = 12_000;

function system(brief: Brief): string {
  const meta = HOOD_META[brief.hood];
  return [
    'You write personal homepages in the style of 1999 GeoCities, given as gifts.',
    `Occasion: ${OCCASION_META[occasionOf(brief.occasion)].label}. ${OCCASION_META[occasionOf(brief.occasion)].prompt}`,
    'Voice: warm, funny, a little cheesy, full of late 90s web charm (exclamation marks, "under construction", "sign my guestbook", ~*~ sparkles ~*~). Never mean. No real brands or celebrities. No links or URLs. No em dashes.',
    `Neighborhood: ${meta.name} (${meta.vibe}). ${meta.blurb}`,
    'Write in the third person about the recipient, as if their page is introducing them, with the giver mentioned once.',
    'The relationship line says who the recipient is to the giver. "Emily is Jack\'s sister" means Emily is the sister. Never flip it, and never guess a gender the brief does not give: use their name or "they".',
    'Output ONLY JSON Lines: one compact JSON object per line, in exactly this order, nothing else, no code fences:',
    DESIGN_PROMPT,
    'Then the words:',
    '{"key":"title","value":"page title, max 50 chars"}',
    '{"key":"marquee","value":"scrolling banner text, max 120 chars"}',
    '{"key":"welcome","value":"welcome paragraph, 2 to 4 sentences, max 380 chars"}',
    '{"key":"about","value":["4 or 5 short about-me facts, max 80 chars each"]}',
    '{"key":"top5","value":["exactly 5 short items for a top 5 list, max 60 chars each"]}',
    '{"key":"coolLinks","value":[{"label":"made-up fan site name","blurb":"one line, max 80 chars"}]}  (3 or 4 items, fictional sites, no URLs)',
    '{"key":"guestbookPrompt","value":"a fun line asking visitors to sign, max 90 chars"}',
    `{"key":"art","palette":"one of: ${meta.palettes.join(', ')}","stamps":["2 or 3 of: ${STAMPS.join(', ')}"]}`,
  ].join('\n');
}

function userPrompt(brief: Brief): string {
  return [
    `Recipient: ${brief.name}`,
    `Things they love: ${brief.loves.join('; ')}`,
    brief.joke ? `Inside joke: ${brief.joke}` : null,
    `Giver: ${brief.from || 'a secret friend'}`,
    brief.relation ? `Relationship: ${brief.name} is ${brief.from ? `${brief.from}'s` : 'the giver\'s'} ${brief.relation.replace(/^(my|our)\s+/i, '')}` : null,
  ]
    .filter(Boolean)
    .join('\n');
}

/** Validates one model line. Returns null when it is not usable. */
export function parseLine(raw: string): { key: BlockKey; value: Blocks[BlockKey] } | { key: 'art'; palette: string; stamps: Stamp[] } | { key: 'design'; design: Design } | null {
  const line = raw.trim().replace(/^```(?:json)?|```$/g, '').trim();
  if (!line.startsWith('{')) return null;
  let obj: { key?: string; value?: unknown; palette?: unknown; stamps?: unknown };
  try {
    obj = JSON.parse(line);
  } catch {
    return null;
  }
  if (obj.key === 'design') {
    const d = designSchema.safeParse(obj.value);
    return d.success ? { key: 'design', design: d.data } : null;
  }
  if (obj.key === 'art') {
    const palette = typeof obj.palette === 'string' && ALL_PALETTES.includes(obj.palette) ? obj.palette : null;
    const stamps = Array.isArray(obj.stamps) ? (obj.stamps.filter((s) => STAMPS.includes(s as Stamp)) as Stamp[]).slice(0, 3) : [];
    if (!palette) return null;
    return { key: 'art', palette, stamps };
  }
  const key = obj.key as BlockKey;
  if (!BLOCK_ORDER.includes(key)) return null;
  const parsed = blockSchemas[key].safeParse(obj.value);
  return parsed.success ? { key, value: parsed.data as Blocks[BlockKey] } : null;
}

export function createGenerator({ env, log, paceMs = 280 }: GeneratorOptions): Generator {
  const hasKey = !!(env.ANTHROPIC_API_KEY || env.NETLIFY_AI_GATEWAY_KEY);
  const ai = hasKey && env.YULE_DISABLE_AI !== '1';
  const model = env.YULE_MODEL || 'claude-sonnet-5-5';
  const client = ai ? new Anthropic({ maxRetries: 0 }) : null;

  async function streamTemplate(brief: Brief, have: Partial<Blocks>, look: { design?: Design }, emit: (e: BuildEvent) => void, signal: AbortSignal) {
    const t = templateBlocks(brief);
    if (!look.design) {
      look.design = templateDesign(brief);
      emit({ type: 'design', design: look.design });
    }
    for (const key of BLOCK_ORDER) {
      if (signal.aborted) return;
      if (have[key] !== undefined) continue;
      await sleep(paceMs, signal);
      (have as Record<string, unknown>)[key] = t[key];
      emit({ type: 'block', key, value: t[key] });
    }
  }

  return {
    ai,

    async stream(brief, emit, signal) {
      const have: Partial<Blocks> = {};
      const look: { design?: Design } = {};
      let art = templateArt(brief);
      let source: 'ai' | 'template' = 'template';

      if (client) {
        const ctrl = new AbortController();
        const stop = () => ctrl.abort();
        signal.addEventListener('abort', stop);
        let firstTimer: ReturnType<typeof setTimeout> | null = setTimeout(stop, FIRST_BLOCK_MS);
        const totalTimer = setTimeout(stop, TOTAL_MS);
        try {
          const stream = client.messages.stream(
            {
              model,
              max_tokens: 2600,
              system: system(brief),
              messages: [{ role: 'user', content: userPrompt(brief) }],
            },
            { signal: ctrl.signal },
          );
          let buf = '';
          const take = (line: string) => {
            const r = parseLine(line);
            if (!r) return;
            if (r.key === 'design') {
              if (look.design) return;
              look.design = r.design;
              if (firstTimer) {
                clearTimeout(firstTimer);
                firstTimer = null;
              }
              emit({ type: 'design', design: r.design });
              return;
            }
            if (r.key === 'art') {
              art = { palette: r.palette, stamps: r.stamps.length ? r.stamps : art.stamps };
              emit({ type: 'art', ...art });
              return;
            }
            if (have[r.key] !== undefined) return;
            (have as Record<string, unknown>)[r.key] = r.value;
            source = 'ai';
            if (firstTimer) {
              clearTimeout(firstTimer);
              firstTimer = null;
            }
            emit({ type: 'block', key: r.key, value: r.value });
          };
          for await (const ev of stream) {
            if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') {
              buf += ev.delta.text;
              let nl = buf.indexOf('\n');
              while (nl >= 0) {
                take(buf.slice(0, nl));
                buf = buf.slice(nl + 1);
                nl = buf.indexOf('\n');
              }
            }
          }
          take(buf);
        } catch (err) {
          if (!signal.aborted) log(`generator: AI failed, using template (${err instanceof Error ? err.message.split('\n')[0] : String(err)})`);
        } finally {
          if (firstTimer) clearTimeout(firstTimer);
          clearTimeout(totalTimer);
          signal.removeEventListener('abort', stop);
        }
      }

      if (signal.aborted) return;
      // Fill whatever the model did not give us.
      await streamTemplate(brief, have, look, emit, signal);
      if (signal.aborted) return;
      if (source === 'template') emit({ type: 'art', ...art });
      emit({ type: 'done', blocks: have as Blocks, palette: art.palette, stamps: art.stamps, design: look.design ?? templateDesign(brief), source });
    },

    async regen(brief, key, current, salt) {
      if (client) {
        try {
          const res = await client.messages.create(
            {
              model,
              max_tokens: 500,
              system: system(brief),
              messages: [
                {
                  role: 'user',
                  content: `${userPrompt(brief)}\n\nThe page so far:\n${JSON.stringify(current)}\n\nRewrite ONLY the "${key}" block with a fresh take. Output exactly one JSON line for it, in the same format.`,
                },
              ],
            },
            { timeout: REGEN_MS },
          );
          const text = res.content.map((c) => (c.type === 'text' ? c.text : '')).join('\n');
          for (const line of text.split('\n')) {
            const r = parseLine(line);
            if (r && r.key === key) return r.value as Blocks[typeof key];
          }
        } catch (err) {
          log(`generator: regen failed (${err instanceof Error ? err.message.split('\n')[0] : String(err)})`);
        }
      }
      return templateBlock(brief, key, salt);
    },

    async regenDesign(brief, current, salt) {
      if (client) {
        try {
          const res = await client.messages.create(
            {
              model,
              max_tokens: 1400,
              system: system(brief),
              messages: [
                {
                  role: 'user',
                  content: `${userPrompt(brief)}\n\nThe page so far:\n${JSON.stringify(current)}\n\nDesign the page again with a fresh, different look (salt ${salt}). Output exactly one JSON line: the "design" line.`,
                },
              ],
            },
            { timeout: REGEN_MS },
          );
          const text = res.content.map((c) => (c.type === 'text' ? c.text : '')).join('\n');
          for (const line of text.split('\n')) {
            const r = parseLine(line);
            if (r && r.key === 'design') return r.design;
          }
        } catch (err) {
          log(`generator: design regen failed (${err instanceof Error ? err.message.split('\n')[0] : String(err)})`);
        }
      }
      return templateDesign(brief, salt);
    },
  };
}
