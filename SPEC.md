# YuleCities: Build Spec

Dec 4, 2026 · @Timi

## Overview

**YuleCities** lets you gift someone a 1999-style personal homepage for the holidays. You describe the person and an AI builds their page: visitor counter, guestbook, sparkly art, a midi-style tune and a "best viewed in Netscape" badge. Every gift joins one live holiday webring that anyone can surf. It goes in for Week 1 (gifting) on Netlify Server, due Mon Dec 7, 11:59pm PT (Tue Dec 8, 8:59am Lagos).

Tagline: *Your corner of the 1999 internet, wrapped.*

### Why it fits the judges

- **Matt Biilmann loves the human, early web.** He built a toy himself that generates GeoCities-style pages with an LLM and streams them to the browser ([guide](https://developers.netlify.com/guides/generate-geocities-webpages-with-ai/)). His essays tie agents to creativity and "the web we want" ([blog](https://biilmann.blog/)).
- **Netlify celebrates milestones with personal, playful builds.** Capsules let developers launch a photo, song or note into orbit, and the praise was all about it being unique and human ([Product Hunt](https://www.producthunt.com/p/netlify/netlify-capsules)). YuleCities is the same spirit for the 25M builders moment.
- **Matt likes shared, live control.** He rebuilt a board-meeting deck so every presenter could advance slides from their own laptop ([Product Hunt](https://www.producthunt.com/posts/netlify-free)). Every YuleCities page is a live shared room.
- **Server is essential.** Live presence, the guestbook, the hit counter and the ring traffic all run on one long-lived server. Netlify pitches Server for exactly these realtime apps.

### Hard constraints

- New code only, written on or after Dec 1.
- No production deploys after submitting until Dec 18.
- Netlify Server is Early Access, free on credit-based plans; the Free plan gets 1 instance that scales to zero after 5 idle minutes ([changelog](https://www.netlify.com/changelog/2026-11-10-netlify-server-early-access/)).
- No Next.js, Astro or Nuxt on Server yet. Use Vite + React for the app shell and plain HTML for the gift pages.
- Gift pages are AI-written HTML, so they render in a sandboxed iframe with no scripts from the model.

## How it works

A gift takes under 2 minutes to make and lives at a tilde URL like `yulecities.netlify.app/~ada`, just like 90s homepages.

### Making a page (the giver)

1. **Describe them.** Name, 3 to 5 things they love, an inside joke and your relationship. Example: *"Ada, my sister, obsessed with plants, always late, loves suya."*
2. **Pick a neighborhood.** GeoCities grouped pages into neighborhoods; YuleCities has six holiday ones: Fireplace (cozy), Snowfield (calm), Tinsel Strip (loud and glittery), Gingerbread Lane (food), Workshop (makers and nerds) and Northern Lights (dreamy). The neighborhood sets the page style and where it sits in the ring.
3. **Watch it build live.** The page streams in piece by piece while you watch, like a 56k modem loading it: first the title, then the marquee, then the art.
4. **Tweak it.** Regenerate a section, edit any text, choose one of 8 pixel stamps (a cat, a wreath, a football and so on) and add a personal note that's hidden until they open it.
5. **Wrap it.** You get a link. Until the recipient opens it, visitors see an "Under Construction" gift box with a countdown.

### Opening it (the recipient)

The box shakes, the dial-up sound plays and the page unwraps. Your hidden note appears first, then the page. The recipient becomes its owner and can sign their own guestbook, change the tune and invite friends.

### The webring

Every page has the classic webring bar at the bottom: **Prev, Random, Next** and **Join the ring**. The ring order follows creation time inside each neighborhood, then loops through all six. The home page shows the whole ring as a glowing wreath of tiny page thumbnails, with the busiest pages twinkling brighter.

## Live features and the page generator

Every page is a live room on Netlify Server, so a static homepage feels inhabited. P0 must ship, P1 ships if Saturday goes well and P2 only with spare time.

| Priority | Feature | What visitors see |
| --- | --- | --- |
| P0 | Streaming page builder | The page types itself in live while the AI writes it |
| P0 | Live hit counter | The odometer ticks up the moment anyone, anywhere, lands on the page |
| P0 | Who's here now | Tiny pixel avatars along the page edge for everyone viewing right now, with their city |
| P0 | Live guestbook | Entries pop in for everyone instantly, with moderation |
| P0 | Webring bar | Prev, Random and Next, plus a live count of people surfing the ring |
| P0 | Gift wrap and unwrap | Under Construction box, countdown, dial-up unwrap and hidden note |
| P1 | Snowball throw | Click any visitor's avatar to throw a snowball; it splats on their screen |
| P1 | Ring wreath map | Home page wreath of all pages, twinkling by live traffic |
| P1 | Shared cursor sparkles | Every visitor leaves a short glitter trail others can see, like the 90s cursor trails |
| P2 | Webring tour | One click auto-surfs the ring every 10s like a screensaver |
| P2 | Neighborhood chat | A tiny 90s chatroom per neighborhood |

### The page generator

The server calls the Netlify AI Gateway and streams the result to the giver's browser, the same approach as Matt's GeoCities demo.

- **Output is structured, not raw HTML.** The model returns JSON blocks: title, marquee text, welcome paragraph, "cool links" list of fake sites, "about me" facts, a top-5 list, a guestbook prompt and a palette. Our own templates render them. This stops broken layouts and blocks script injection.
- **The art comes from us.** A library of original pixel stamps, tiled backgrounds and "under construction" GIFs that the model picks from by name. No AI images, so pages load fast and look right.
- **Each neighborhood has its own template.** Six hand-built themes keep the quality high.
- **Moderation.** Guestbook entries and page text pass a short AI Gateway check before they show. Capsules did the same ([Lee Martin](https://hn.jakechampion.name/reader/https://www.leemartin.com/netlify-capsules/)).
- **Fallback.** If the AI call fails, a fill-in-the-blanks template still makes a good page, so a demo never breaks.

## Architecture

One Netlify Server process holds a live room per open page, streams new pages from the AI Gateway and writes everything durable to Netlify Blobs. Server supports WebSockets and SSE ([changelog](https://www.netlify.com/changelog/2026-11-10-netlify-server-early-access/)).

&#91;embedded content: YuleCities architecture · 1 server, 4 parts\]

The Free plan runs one instance, so in-memory presence stays consistent. Presence and snowballs are in memory only; pages, guestbooks and hit counts write to Blobs right away, so scale-to-zero after 5 idle minutes loses nothing that matters.

### Messages

| Direction | Message | Payload |
| --- | --- | --- |
| Client to server | `enter` | page slug, visitor name, avatar |
| Client to server | `sign` | guestbook text |
| Client to server | `snowball` | target visitor id |
| Client to server | `sparkle` | cursor x, y (throttled to 10 per second) |
| Server to client | `room` | who's here, hit count, latest guestbook entries |
| Server to client | `presence` | visitor joined or left |
| Server to client | `guestbook` | a new approved entry |
| Server to client | `ring` | live surfer count and the busiest pages |
| SSE (maker only) | `build` | page JSON blocks as they stream in |

### Data model

```ts
type Page = {
  slug: string; neighborhood: 'fireplace' | 'snowfield' | 'tinsel' | 'gingerbread' | 'workshop' | 'aurora';
  blocks: { title: string; marquee: string; welcome: string; about: string[]; top5: string[];
            coolLinks: { label: string; blurb: string }[]; guestbookPrompt: string };
  stamps: string[]; palette: string; tune: string;
  hiddenNote: string; wrapped: boolean; createdAt: string; hits: number; ringIndex: number;
};
type GuestbookEntry = { slug: string; name: string; text: string; city?: string; at: string };
```

Check first: the exact WebSocket API and whether request geo (for visitor cities) is available on Netlify Server. Prompt 1 does this. If geo isn't there, drop cities and keep avatars.

## Look and feel

There are two looks: a clean modern app shell for making and surfing, and gift pages that are lovingly, deliberately 1999.

**The app shell** (home, maker, wreath map) is dark winter night with one warm accent and crisp modern type. That contrast makes the retro pages pop when they load inside it, like opening a time capsule.

**The gift pages** go full 1999 on purpose:

- Tiled backgrounds, Times New Roman and Comic-style headings, `<marquee>`-style scrolling text, a beveled hit counter, tables with visible borders and "under construction" signs
- A play/pause button for a short original chiptune loop. Nothing autoplays, because browsers block it and judges hate it
- "Best viewed in Netscape at 800x600" and "Sign my guestbook!" badges, all original art
- Each of the six neighborhood themes gets its own palette and stamps

**Rules**

- Mobile first. Gift pages scale to 390px wide without breaking the retro look.
- Retro on the surface, fast underneath. Pages load in under 1s, with no real GIF bloat.
- Respect `prefers-reduced-motion`: marquees stop and sparkles switch off.
- Original art only: no real brand logos, no Netscape logo, no copyrighted characters.
- Credit line in the footer: built by you, with your X handle.

## Build plan and Claude Code prompts

The plan gets a gift page live with presence by Saturday morning, then spends Sunday on the retro polish that wins "polish". Save this doc as `SPEC.md` at the repo root.

| Day | Goal | Done when |
| --- | --- | --- |
| Fri Dec 4 | Scaffold, Server WebSocket, page data model, one theme rendering from fixed JSON | A hard-coded page shows live presence on the deployed URL |
| Sat Dec 5 | AI generator with streaming, maker flow, wrap and unwrap, guestbook, hit counter, webring bar | Make a page from a description and open it as the recipient |
| Sun Dec 6 | All six themes, stamps, chiptune, snowballs, wreath map, moderation, 20 seed pages | A stranger can surf the ring and it feels alive |
| Mon Dec 7 | Bug bash, demo video, submit by 6pm PT | Submitted with hours to spare, then deploy freeze |

### Prompt 1: scaffold (Fri)

```
Read SPEC.md. Scaffold YuleCities: a Vite + React + TypeScript app shell in /src and a Netlify Server backend at netlify/server/index.ts. No Next.js, Astro or Nuxt. First read the current Netlify Server docs (docs.netlify.com/build/server) and confirm the WebSocket API and whether request geo (city) is available. Build: a Page type stored in Netlify Blobs, one 1999-style theme (Fireplace) that renders a Page from JSON at /~:slug, and a WebSocket room per page showing who's here now. Deploy and confirm two browsers see each other on the live URL.
```

### Prompt 2: the generator and gifting (Sat)

```
Read SPEC.md sections How it works and Live features. Build the maker flow: describe the person, pick a neighborhood, stream page JSON from the Netlify AI Gateway through the server so the page builds in live, then tweak, add a hidden note and wrap. The model returns structured JSON blocks only, never HTML; our templates render them and the page sits in a sandboxed iframe. Add the Under Construction state, the unwrap moment, a live hit counter, a live moderated guestbook and the webring bar with Prev, Random and Next. Add a template fallback if the AI call fails.
```

### Prompt 3: make it feel alive (Sun)

```
Read SPEC.md section Look and feel. Build the other five neighborhood themes with original pixel stamps and tiled backgrounds, a play-button chiptune loop, snowball throws between live visitors, shared cursor sparkles and the home page wreath map of all pages twinkling by live traffic. Respect prefers-reduced-motion. Write a seed script that creates 20 varied demo pages across all neighborhoods so the ring is never empty. Test at 390px and 1440px.
```

### Prompt 4: judge pass (Mon)

```
Act as a hackathon judge opening the live URL alone on a phone with no context. Make a gift, open it as the recipient, sign the guestbook and surf the ring for 2 minutes. List every bug, slow moment and confusing step, and fix them in order of impact. Confirm a server restart or scale-to-zero never loses a page or guestbook entry.
```

## Submission checklist

Submit before Mon Dec 7, 11:59pm PT; aim for 6pm PT (Tue 3am Lagos) for a buffer ([rules](https://www.netlify.com/unwrapped/rules/)).

- [ ] Live Netlify URL works logged out and stays free to use
- [ ] Ring has at least 20 seed pages so a judge alone still finds it alive
- [ ] One-liner: *Gift someone a 1999 homepage. Every page is live and joins one holiday webring.*
- [ ] Theme: Gifting. Primitive: Netlify Server
- [ ] How it uses the primitive: *Netlify Server runs every page as a live room over WebSockets: who's here now, the live hit counter, the guestbook, snowballs and ring traffic. It also streams each page from the AI Gateway as it's built. Pages persist in Netlify Blobs.*
- [ ] Public GitHub repo link
- [ ] 45 to 60s demo video on X with #NetlifyUnwrapped, tagging @Netlify: make a page, unwrap it, two phones on one page, surf the ring
- [ ] Make a YuleCities page for Netlify's 25M builders and put it first in the ring
- [ ] No production deploys after submitting until Dec 18
- [ ] Email community@netlify.com to confirm Nigeria is eligible
- [ ] Have a W-8BEN ready in case you win
