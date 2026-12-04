# YuleCities: working notes

Gift someone a 1999 style homepage. Live rooms on Netlify Server, one holiday webring. Built for Netlify Unwrapped (Week 1, Gifting or games, primitive: Netlify Server). Spec: `SPEC.md`.

## Hard rules
- New code only (written on or after Dec 1). Ideas from BULL-XI are fine, its code is not.
- No Next.js, Astro or Nuxt. Vite + React client, plain Netlify Server entry at `netlify/server/index.ts`.
- The server is authoritative for hits, presence, guestbook, wrap state and ownership.
- Model output is structured JSON validated in `shared/validate.ts`, rendered as text by our templates. Never render model HTML or run model scripts.
- Gift contents, gift keys and owner tokens never leave the server before the unwrap.
- Original art only. No real logos (no Netscape logo), no branded characters.
- No production deploys after submitting until Dec 18.

## Working on this repo
- Two looks. The app shell is a holiday night: zinc neutrals, Outfit + Geist, pill buttons, mono dot tags. Holly red (`--holly`) is for the main action and the festive bands, with Pacifico script for one highlighted word per heading. Gold (`--gold`) is for stars and highlights. Snowfall, pines and the tree live in `src/components/festive`. Gift pages are deliberately 1999 and live under `.y2k` with palettes in `src/retro/palettes.ts`.
- Polish beats feature count. Mobile first at 390px, check 1440px too.
- Honour `prefers-reduced-motion` everywhere. Tunes never autoplay.
- All shell copy lives in `src/lib/copy.ts`. No em dashes in UI copy. Short, plain sentences.
- Pure logic has unit tests (`server/*.test.ts`, `tests/`). Keep `rooms.ts` deterministic given a clock.
- Run `npm run check` (lint, typecheck, tests, build) before saying a task is done.
