# Sleigh Street: working notes

Live multiplayer holiday market game for Netlify Unwrapped (Week 1, Games, primitive: Netlify Server). Deadline Mon Dec 7, 11:59pm PT. Spec: `SPEC.md`.

## Hard rules
- New code only (written on or after Dec 1). Ideas from BULL-XI are fine, its code is not.
- No Next.js, Astro or Nuxt. Vite + React client, plain Netlify Server entry at `netlify/server/index.ts`.
- The server is authoritative. Clients never compute prices or scores; they render server views.
- Gift contents never leave the server before the unwrap.
- Fictional tickers only. Nothing that reads as investment advice.
- Original art only. No Rudolph, Grinch or other branded characters.
- No production deploys after submitting until Dec 18.

## Working on this repo
- Game rules live in pure modules under `game/` with unit tests. Keep `room.ts` deterministic given a clock.
- Polish beats feature count. Mobile first at 390px, check 1440px too.
- Every changing number animates (`Num`). One primary action per screen (`Button variant="primary"`).
- Monochrome base. Colours mean something: green gains, red losses, gold captain and winners, frost is the one brand accent (primary action, your turn, countdowns). Never colour a non-move green or red.
- All UI copy lives in `src/lib/copy.ts`. Tokens live in `src/index.css`. Primitives in `src/components/ui` (cva, vaul sheet), icons from lucide-react, toasts via sonner.
- No em dashes in UI copy. Short, plain sentences.
- Run `npm run check` (lint, typecheck, tests, build) before saying a task is done.
