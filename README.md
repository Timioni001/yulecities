# Sleigh Street

**Draft the rally. Gift the coal.**

A live multiplayer holiday market game for Netlify Unwrapped (Week 1, Games). Players join a room, snake-draft five fictional festive stocks, crown a captain and watch a simulated market tick by tick on the server. They hand each other sealed mystery gifts, and they try to beat **The Krampus**, an AI rival that runs as an agent loop on Netlify Server.

One tap on **Play now** fills a room with elf bots and The Krampus, so a judge can play alone in 10 seconds.

The full product spec is in [SPEC.md](SPEC.md).

## How Netlify Server is used

The whole game lives in one long-running Netlify Server process (`netlify/server/index.ts`):

- **Rooms over WebSockets.** The server owns every room: lobby, draft clock, captain phase, the 1-second market tick, gifts, scoring and results. Clients only send intents (`pick`, `captain`, `gift`, `cheer`) and render what the server broadcasts. Clients never compute prices or scores.
- **The Krampus agent loop.** Every 10 seconds, and on its draft turns, The Krampus reads the room, decides, then acts. It asks Claude through the Netlify AI Gateway (no API key setup) with a 2-second timeout and at most one call per room every 10 seconds. If the call fails or is slow, a rules engine plays instead, so the game never stalls.
- **Netlify Blobs snapshots.** Every room snapshots to Blobs every 10 seconds and on shutdown. When the instance restarts or scales to zero, rooms restore on the next connection and the match resumes where it stopped. A daily leaderboard (best single match of the day across all rooms) lives in Blobs too.
- **Graceful restarts.** `onShutdown` saves every room and closes sockets with code `1012`, and the client reconnects straight away and reclaims its seat.

The entry file default-exports a Node `http.Server` without calling `listen()`. Netlify Server routes requests to it and hands WebSocket upgrades to its `upgrade` event. Its `config` export limits the server to `/api/*` and `/ws`, so the Vite client is served from the CDN.

## Game rules

| Phase | What happens |
| --- | --- |
| Lobby | Play now starts in 5 seconds. Created rooms auto-start at 60 seconds, or when the host starts. Empty seats fill with elves (4 seats minimum, 8 maximum). The Krampus always sits in one. |
| Draft | 5-round snake draft, 8 seconds a pick, auto-pick on timeout. Each stock can be drafted once (twice in rooms of 5 or more, since 24 stocks cannot fill 8 squads). |
| Captain | 10 seconds to pick one stock for the antler armband (x2). |
| Live | 5 minutes. Prices tick every second. A holiday market event fires about every 60 seconds. Every 75 seconds each player is dealt a sealed gift to give away. One captain switch per match, counted from that tick on. |
| Results | Podium, best and worst pick, a shareable PNG card, and Rematch. |

Scoring: `pick score = (price_now / price_at_kickoff - 1) * 10000` (1% = 100 pts). The captain's pick counts twice. Gift effects change only the receiver's score, never the shared prices.

**Mystery gifts:** Lump of Coal (35%, a pick drops 4% and freezes for 20s), Snow Globe (25%, no gains for 15s), Golden Star (20%, backfires: captain x3 for 20s), Reindeer Rush (15%, a pick goes wild for 20s), Fruitcake (5%, nothing, and the sender gets roasted). Nobody sees what is inside until it unwraps on the receiver's row 3 seconds after it lands. Holding a gift longer than 20 seconds sends it to a random rival.

**Market events:** Santa Claus Rally, Krampus Crash, Elf Strike, Cocoa Shortage, Boxing Day Frenzy, Silent Night.

**Market engine:** 24 fictional tickers in 4 sectors, with calm, normal or wild volatility. Each tick: `price *= 1 + drift + vol * gaussian() + sectorShock`, clamped to 50..200. The market path depends only on the room seed (mulberry32), so a match is replayable from its seed.

## Project layout

```
shared/            types and the 24 tickers, used by server and client
game/              server-authoritative engine (pure TypeScript, unit tested)
  room.ts          one room's state machine: lobby, draft, captain, live, results
  market.ts        seeded price model, events and shocks
  scoring.ts       tick-by-tick scoring, captain switch and gift effects
  draft.ts         snake order, availability, auto-pick
  gifts.ts events.ts bots.ts
  krampus.ts       the Krampus agent: Claude via AI Gateway plus rules fallback
  manager.ts       rooms in memory, sockets, broadcast, Blobs snapshots, daily board
  app.ts           http.Server + WebSocket upgrade
netlify/server/    Netlify Server entry
scripts/           local dev server
src/               Vite + React client (Tailwind v4, lucide, sonner, vaul, motion, NumberFlow)
```

## Run locally

```bash
npm install
npm run dev          # game server on :8787 and Vite on :5173
```

Open http://localhost:5173. Without Netlify context, persistence falls back to memory and The Krampus uses its rules engine. `SLEIGH_FAST=1 npm run dev` plays a 90-second match for quick testing.

With Netlify CLI 27.17 or later on Node 24, `netlify dev` runs `netlify/server/index.ts` directly.

```bash
npm run check        # lint, typecheck, unit + server tests, build
```

## Deploy

1. Create a Netlify site from this repo (Netlify Server is Early Access on credit-based plans).
2. The build uses `netlify.toml`: `npm run build`, publish `dist`, Node 24.
3. Netlify detects `netlify/server/` and deploys the server with the site. AI Gateway and Blobs need no setup; the AI Gateway activates after the first production deploy.

Optional environment variables:

| Variable | Default | Purpose |
| --- | --- | --- |
| `KRAMPUS_MODEL` | `claude-opus-5-5` | Model The Krampus calls through the AI Gateway |
| `SLEIGH_DISABLE_AI` | unset | `1` turns the AI off and uses rules only |
| `SLEIGH_FAST` | unset | `1` runs short matches (testing only) |

## Notes

- Fictional companies on a simulated market. No real tickers, no data API, nothing that reads as investment advice.
- All art is original: the Krampus face, logo and presents are hand-written SVG, and every sound is synthesized with Web Audio.
- Design: a monochrome trading-floor look. Green and red only show moves, gold only marks the captain and winners, and frost blue is the single accent for the primary action. Geist and Geist Mono for UI and numbers, Archivo for display.
- `prefers-reduced-motion` turns off snow and confetti and keeps the rest.
