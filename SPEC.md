# Sleigh Street: Build Spec

Dec 3, 2026 · @Timi

## Overview

**Sleigh Street** is a live multiplayer holiday market game built on BULL-XI's draft-and-captain DNA. Players join a room, draft five festive stocks, captain one and watch a simulated market move tick by tick. They also hand each other wrapped mystery gifts and face off against The Krampus, an AI rival running on the server. It goes in for Week 1 (games) on Netlify Server, and the deadline is Mon Dec 7, 11:59pm PT (Tue Dec 8, 8:59am Lagos).

Tagline: *Draft the rally. Gift the coal.*

Why this name: it's a play on Wall Street and Santa's sleigh. A search turned up no game or app called Sleigh Street. Backups: **Stocking Market** and **Jingle Bulls**. Jingle Bulls is the weaker pick because the pun is common.

### What the judges want (priority order)

Matt Biilmann (CEO) and Wade Wegner (SVP Product) score every app on three things: creativity, use of the Netlify primitive and polish ([Unwrapped](https://www.netlify.com/unwrapped/)). Everything below ranks features by those three.

1. **Make Netlify Server impossible to remove.** Netlify itself pitches Server for multiplayer games, realtime apps and long-running agents ([Netlify](https://www.producthunt.com/posts/netlify-free)). The server owns the room, the market clock, the gifts and the scoring. Without it there is no game.
2. **Put an AI agent in the game.** Matt has steered the whole company around agent experience since he coined AX in January 2025 ([podcast](https://danjcleary.substack.com/p/how-netlify-is-winning-the-age-of)). A Krampus agent that drafts, sends gifts and trash-talks from a loop on Server hits both of Server's headline use cases at once.
3. **Playable alone in 10 seconds.** Judges will open it with nobody else around. One tap on Play now fills the room with elf bots and The Krampus. The Gift Swap entry already does this with server-run elves ([repo](https://github.com/kingsyakur/gift-swap)), so treat it as the minimum.
4. **Avoid what's already been done.** At least two real-time White Elephant swap games are in Week 1 already ([YOINK](https://github.com/bO-05/yoink), [Gift Swap](https://github.com/kingsyakur/gift-swap)). The blind swap idea is dropped. Gifts here are mystery boxes you must give away unopened.
5. **Polish over breadth.** Five minutes from start to finish, smooth animations, sound and a results card people can post with #NetlifyUnwrapped. If you run short on time, cut a feature rather than ship a rough one.

### Hard constraints

- The app must be new code written on or after Dec 1. Reuse ideas from BULL-XI but no code.
- After the deadline there are no production deploys until winners are announced on Dec 18.
- Netlify Server is Early Access on credit-based plans and free to use during Early Access. The Free plan gets 1 instance, and instances scale to zero after 5 minutes without requests ([changelog](https://www.netlify.com/changelog/2026-11-10-netlify-server-early-access/)).
- Next.js, Astro and Nuxt don't run on Netlify Server yet. Use Vite + React for the client and a plain server file.
- Prices are fictional companies on a simulated market. No real tickers, so no data API and nothing that reads as investment advice.

## Game loop

A match runs about 7 minutes from lobby to results card, with 2 to 8 seats. Empty seats fill with elf bots and The Krampus always sits in one.

1. **Lobby (up to 60s).** Play now creates a room with bots straight away. Create room gives you a 5-letter code and an invite link. Players pick a name and a festive avatar. The host starts the match, or it auto-starts at 60s.
2. **Snake draft (about 75s).** There are 5 rounds and each stock can be drafted only once per room. Each pick has an 8s timer, and when it runs out the server auto-picks the best available stock. Everyone sees picks land live.
3. **Captain (10s).** Choose one pick to wear the antler armband, which doubles its score.
4. **Live market (5 min).** The server ticks prices every second. Every 60s a holiday market event fires. Every 75s each player is dealt one wrapped mystery gift to give away. You get one captain switch per match.
5. **Final bell and results (30s).** Confetti, a podium, each player's best and worst pick, and a shareable results card. Rematch keeps the same room and players.

## Features

The features are listed in build order. Everything marked P0 has to ship. P1 ships if Saturday goes well, and P2 only goes in if there's time to spare.

| Priority | Feature | What it does | Judge criterion |
| --- | --- | --- | --- |
| P0 | Live rooms | Server-run room with a code and invite link, plus live presence | Primitive |
| P0 | Play now with bots | Instant solo match against elf bots and The Krampus | Polish |
| P0 | Snake draft | 5 rounds, 8s timer, auto-pick, picks land live for everyone | Creativity |
| P0 | Live scoring | Score = % change since kickoff x 100 per pick, captain x2, leaderboard reorders live | Primitive |
| P0 | Wrapped mystery gifts | You're dealt a sealed gift and must give it to a rival unopened. It unwraps on their screen after 3s | Creativity |
| P0 | Holiday market events | Server-fired events that move a sector or the whole market | Creativity |
| P0 | The Krampus agent | AI rival that drafts, picks targets for gifts and posts taunts from a loop on Server | Primitive + creativity |
| P1 | Captain switch | Move the armband once per match. It only counts from that tick on | Creativity |
| P1 | Results card | Image with podium, your squad and room code, ready to post on X | Polish |
| P1 | Spectators | Watch a live room without a seat and send cheers that float over the leaderboard | Primitive |
| P2 | Daily leaderboard | Best single-match score of the day across all rooms | Polish |
| P2 | Sound pack | Sleigh bells on gains, a thud on coal, a final-bell chime, plus a mute toggle | Polish |

### Mystery gifts

Gifts come from a weighted sack, and the sender never sees what's inside. That's the twist: giving a gift is a gamble.

| Gift | Odds | Effect on the receiver |
| --- | --- | --- |
| Lump of Coal | 35% | One random pick of theirs is frozen at -4% for 20s |
| Snow Globe | 25% | Their whole squad is frozen for 15s and gains nothing |
| Golden Star | 20% | Their captain gets x3 instead of x2 for 20s, so the gift backfires |
| Reindeer Rush | 15% | One random pick of theirs gets +3% volatility for 20s |
| Fruitcake | 5% | Nothing happens, and the taunt text roasts the sender |

Gifts go to the player you choose. If you sit on a gift for more than 20s, the server gives it to a random rival for you. Effects apply to that player's score only and never to shared prices, so the market stays fair for everyone.

### Holiday market events

| Event | Effect |
| --- | --- |
| Santa Claus Rally | Every stock drifts upward for 20s |
| Krampus Crash | Every stock drops 3% to 6% straight away |
| Elf Strike | The Toys sector falls for 30s |
| Cocoa Shortage | The Food sector spikes for 20s |
| Boxing Day Frenzy | Volatility doubles for 30s |
| Silent Night | The market freezes for 10s. Only gifts move scores |

### The Krampus

The Krampus is a server-side agent with a 3-step loop: read the room state, decide, act. It runs every 10s and on draft turns. It uses the Netlify AI Gateway, which Server can call with no setup. It picks stocks, chooses who gets its gifts (always the leader) and writes one-line taunts of 12 words or fewer.

If the AI call fails or takes over 2s, a rule-based fallback plays instead, so the game never stalls. Rate limit: no more than 1 AI call per room every 10s.

The rival is called Krampus, not the Grinch. The Grinch is a copyrighted Dr. Seuss character, while Krampus comes from Alpine folklore and is free to use.

## Simulated market engine

One seeded engine per room ticks 24 fictional holiday stocks every second on the server. Clients only ever display prices; they never compute them, so nobody can cheat.

### Tickers (24 across 4 sectors)

| Sector | Tickers |
| --- | --- |
| Toys | $ELFW Elf Works, $TEDY Teddy Co, $DRUM Little Drummer, $KITE Kite & Co, $BLKS Block Party, $YOYO Yo-Yo Labs |
| Food | $COCO Cocoa Mills, $NOGG Eggnog Inc, $GING Gingerbread Hut, $CNDY Candy Cane Corp, $PUDN Plum Pudding, $JOLR Jollof Royale |
| Travel | $SLEI Sleigh Logistics, $REIN Reindeer Air, $CHIM Chimney Express, $POLE North Pole Rail, $SNOW Snowmobile Co, $SKAT Skate Rink |
| Decor | $TINS Tinsel Works, $LITE Fairy Lights, $WRTH Wreath & Co, $MIST Mistletoe Ltd, $STAR Tree Star, $GLBE Snow Globe Co |

$JOLR Jollof Royale is a small Naija nod. Each ticker gets a volatility tier (calm, normal or wild) and a color, so the draft involves an actual risk choice.

### Price model

- Every stock starts at 100.00 at kickoff, so % change reads cleanly.
- Each tick: `price *= 1 + drift + vol * gaussian()`, where `vol` is 0.15%, 0.3% or 0.6% per tick by tier.
- A sector factor shared across the sector adds correlation, so picking a whole sector is a real bet.
- Event modifiers add to drift or vol for their duration, then switch off.
- A seeded RNG per room (for example mulberry32) makes a match replayable from its seed and keeps tests deterministic.
- Prices are clamped between 50 and 200 so a single match can't break the scoreboard.

### Scoring

```
pick score = (price_now / price_at_kickoff - 1) * 10000   // 1% = 100 pts
player score = sum(pick scores) + captain pick score (x2 total) + gift effects
```

The server computes everything and broadcasts the full leaderboard every tick.

## Architecture

The whole game lives in one Netlify Server process. It holds rooms in memory, pushes state over WebSockets and snapshots to Netlify Blobs so a restart doesn't wipe a live match. Netlify Server supports both WebSockets and SSE ([changelog](https://www.netlify.com/changelog/2026-11-10-netlify-server-early-access/)).

&#91;embedded content: Sleigh Street architecture · 1 server, 4 parts\]

The Free plan runs a single instance, so in-memory rooms stay consistent with no shared cache needed. Open sockets keep the instance warm. When it scales to zero after 5 idle minutes, rooms restore from the Blobs snapshot on the next connection.

### Messages

| Direction | Message | Payload |
| --- | --- | --- |
| Client to server | `join` | room code, name, avatar, role (player or spectator) |
| Client to server | `pick` | ticker |
| Client to server | `captain` | ticker |
| Client to server | `gift` | target player id |
| Client to server | `cheer` | emoji |
| Server to client | `state` | full room snapshot, sent on join and reconnect |
| Server to client | `tick` | prices, leaderboard, clock (every 1s) |
| Server to client | `event` | market event or gift unwrap, plus Krampus taunts |

### Data model

```ts
type Room = {
  code: string; seed: number; phase: 'lobby' | 'draft' | 'captain' | 'live' | 'results';
  players: Player[]; spectators: number; prices: Record<string, number>;
  kickoff: Record<string, number>; clock: number; effects: Effect[]; log: FeedItem[];
};
type Player = {
  id: string; name: string; avatar: string; kind: 'human' | 'elf' | 'krampus';
  picks: string[]; captain: string; captainSwitched: boolean; gifts: Gift[]; score: number;
};
```

Watch out: confirm the exact WebSocket API in the Netlify Server docs before writing the room code (Prompt 1 does this). Early Access APIs may change.

## UX and visual direction

The look is a trading floor at night during a snowstorm: dark navy, candy-red and pine-green accents, gold for the captain, and soft falling snow behind everything. It should feel like a Bloomberg terminal threw a Christmas party.

**Screens**

1. **Home.** Logo, tagline, a big Play now button, Create room and Join with code. A short looping ticker tape of fictional prices runs across the top.
2. **Lobby.** Player cards with avatars, the room code in large type, a copy-invite button, and Krampus waiting in a corner with a taunt bubble.
3. **Draft board.** A grid of 24 stock cards grouped by sector, each with a mini sparkline and a volatility tag. Picks fly into each player's column, and the countdown ring shows whose turn it is.
4. **Live market.** Left: your 5 picks with live % and the captain's armband. Center: the leaderboard, with rows that slide when positions change. Right: the event feed and your gift sack. Event banners drop from the top.
5. **Gift moment.** A wrapped box flies across to the target's row, shakes for 3s, then pops open with its effect. This is the signature moment, so give it the most polish.
6. **Results.** Podium, confetti, best and worst pick, and Share card and Rematch buttons.

**Rules**

- Design mobile-first at 390px wide. Judges may test on desktop, so check 1440px too.
- Every number that changes animates (count-up and color flash). Nothing should jump.
- Keep one primary action per screen.
- Respect `prefers-reduced-motion`: turn off snow and confetti and keep the rest.
- Use original art only. No Rudolph, Grinch or other branded characters. Elves, reindeer and Krampus in your own style are fine.

## Build plan and Claude Code prompts

The plan gets a playable match deployed by Friday night and leaves all of Monday for polish and the deploy freeze. Save this doc as `SPEC.md` at the repo root so every prompt can point to it.

| Day | Goal | Done when |
| --- | --- | --- |
| Thu Dec 3 | Repo, Netlify Server hello world, WebSocket echo deployed | A live URL echoes messages over a socket |
| Fri Dec 4 | Rooms, bots, draft, market engine, live scoring | A solo Play now match runs start to finish on the live URL |
| Sat Dec 5 | Gifts, events, Krampus agent, captain switch | All P0 features work with 3 browser tabs |
| Sun Dec 6 | UX polish, results card, spectators, sound | A friend plays a full match on their phone without help |
| Mon Dec 7 | Bug bash, X demo video, submit by 6pm PT | Submitted with hours to spare, then freeze |

### Prompt 1: scaffold (Thu)

```
Read SPEC.md. Scaffold Sleigh Street: Vite + React + TypeScript client in /src, and a Netlify Server backend at netlify/server/index.ts. Do not use Next.js, Astro or Nuxt. First read the current Netlify Server docs (docs.netlify.com/build/server) and confirm how WebSockets work there. Build a WebSocket echo endpoint and a client page that connects and echoes. Add netlify.toml and make `netlify dev` work locally. Stop when it deploys and echoes on the live URL.
```

### Prompt 2: game core (Fri)

```
Read SPEC.md sections Game loop, Simulated market engine and Architecture. Build a server-authoritative room manager on Netlify Server: create/join by 5-letter code, Play now with bots, seats 2 to 8, snake draft of 5 rounds with 8s timers and auto-pick, captain pick, then a 5-minute market that ticks every second with a seeded RNG. Broadcast state diffs over WebSocket. Clients never compute prices or scores. Write unit tests for the price model and scoring with a fixed seed. Snapshot room state to Netlify Blobs every 10s.
```

### Prompt 3: holiday mechanics (Sat)

```
Read SPEC.md section Features. Add mystery gifts (weighted sack, sender never sees contents, 3s unwrap, 20s auto-give), the six holiday market events on a 60s cadence, the captain switch, and the Krampus agent. Krampus runs a read-decide-act loop every 10s and on its draft turns, calls the Netlify AI Gateway with a 2s timeout and falls back to rules on failure. Limit it to 1 AI call per room per 10s. Taunts are at most 12 words.
```

### Prompt 4: polish (Sun)

```
Read SPEC.md section UX and visual direction. Restyle every screen to match it. Animate every changing number, add the gift fly-and-unwrap moment, event banners, falling snow and confetti, and respect prefers-reduced-motion. Add the results page with a shareable PNG card, spectator mode with cheers and a sound pack with a mute toggle. Test at 390px and 1440px.
```

### Prompt 5: bug bash (Mon)

```
Act as a hackathon judge opening the live URL alone on a phone. Play 3 full matches via Play now and 1 with 3 tabs. List every bug, rough edge and confusing moment, fix them in order of impact, and confirm nothing crashes if a player disconnects mid-match or the server restarts.
```

## Submission checklist

Submit before Mon Dec 7, 11:59pm PT. Aim for 6pm PT (Tue 3am Lagos) to leave a buffer ([rules](https://www.netlify.com/unwrapped/rules/)).

- [ ] Live Netlify site URL works for logged-out visitors and stays free to use
- [ ] Play now works with no other humans online
- [ ] Name and email, app name, and the one-liner: *A live multiplayer holiday market: draft festive stocks, gift rivals mystery coal, beat Krampus.*
- [ ] Netlify team, theme (Games) and primitive (Netlify Server)
- [ ] How it uses the primitive: *Netlify Server runs every room over WebSockets: the market clock, the draft, gifts, scoring and the Krampus agent loop. Rooms snapshot to Netlify Blobs.*
- [ ] Public GitHub repo link (optional, but it helps judges trust the build)
- [ ] 45 to 60s demo video posted on X with #NetlifyUnwrapped, tagging @Netlify
- [ ] No production deploys after submitting until Dec 18
- [ ] Before submitting, email community@netlify.com to confirm Nigeria is eligible
- [ ] Have a W-8BEN ready, because winners have 10 business days to send tax forms
