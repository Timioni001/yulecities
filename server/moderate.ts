// Moderation for guestbook entries and page text. A quick local screen runs
// first; then, if the AI Gateway is on, a short Claude check. If that check
// is slow or fails, the local screen decides, so signing never hangs.

import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod/v4';

export interface Verdict {
  ok: boolean;
  reason?: string;
}

/** What is being checked. Wishes are gift ideas, so naming products or tickets is normal there. */
export type Kind = 'guestbook' | 'page' | 'wish';

export interface Moderator {
  check(text: string, kind: Kind): Promise<Verdict>;
}

const AI_MS = 3_000;

// Strong profanity and common abuse. Slurs and subtler harm are left to the
// AI check; this list only needs to catch the obvious when it is off.
const BLOCK = [
  /\bf+u+c+k+/i,
  /\bs+h+i+t+\b/i,
  /\bc+u+n+t+/i,
  /\bbitch/i,
  /\bwhore/i,
  /\bslut/i,
  /\bnazi/i,
  /\bkill\s+(yo)?u(rself)?\b/i,
  /\bkys\b/i,
  /\brape/i,
];
const LINKS = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|io|xyz|ru|ly|gg|me)\b)/i;

export function localCheck(text: string, kind: Kind): Verdict {
  if (BLOCK.some((r) => r.test(text))) return { ok: false, reason: 'Keep it friendly. That one did not get past the elves.' };
  if (kind !== 'page' && LINKS.test(text)) return { ok: false, reason: kind === 'wish' ? 'No links in wishes, just describe it.' : 'No links in the guestbook, please.' };
  if (/(.)\1{11,}/.test(text)) return { ok: false, reason: 'That looks like keyboard mashing.' };
  return { ok: true };
}

const LABEL: Record<Kind, string> = { guestbook: 'Guestbook entry', page: 'Page text', wish: 'Wishlist item' };

const verdictSchema = z.object({ ok: z.boolean(), reason: z.string() });

export function createModerator(env: Record<string, string | undefined>, log: (m: string) => void): Moderator {
  const ai = !!(env.ANTHROPIC_API_KEY || env.NETLIFY_AI_GATEWAY_KEY) && env.YULE_DISABLE_AI !== '1';
  const client = ai ? new Anthropic({ maxRetries: 0 }) : null;
  const model = env.YULE_MOD_MODEL || 'claude-haiku-5-5';

  return {
    async check(text, kind) {
      const local = localCheck(text, kind);
      if (!local.ok || !client) return local;
      try {
        const res = await client.messages.parse(
          {
            model,
            max_tokens: 120,
            system:
              'You moderate a friendly holiday guestbook, gift pages and wishlists. Reject harassment, hate, sexual content, threats, doxxing (addresses, phone numbers), spam or ads. Allow teasing between friends, jokes and mild cheek. Wishlist items are gift ideas: naming products, brands, shops, tickets, gift cards or prices is normal, not an ad. Short or vague items are fine. Reply with ok and a short, kind reason (under 12 words) when rejecting.',
            messages: [{ role: 'user', content: `${LABEL[kind]}:\n${text}` }],
            output_config: { format: zodOutputFormat(verdictSchema) },
          },
          { timeout: AI_MS },
        );
        const v = res.parsed_output;
        if (!v) return local;
        return v.ok ? { ok: true } : { ok: false, reason: v.reason || 'That one did not get past the elves.' };
      } catch (err) {
        log(`moderation: AI check skipped (${err instanceof Error ? err.message.split('\n')[0] : String(err)})`);
        return local;
      }
    },
  };
}
