# YuleCities

Gift someone a 1999 style homepage. Describe a person you love, watch their page type itself in, wrap it, and send the link. They open it live: the box shakes, the modem sings, a hidden note shows first, then the page. Every page is a live room on Netlify Server, and all pages join one holiday webring.

Built for Netlify Unwrapped, Week 1 (Games, primitive: Netlify Server).

## What is live

- **Streaming builder.** `POST /api/build` streams blocks over server-sent events as the AI Gateway writes them. The model writes structured JSON blocks, never HTML. If the model is off or slow, our template writer fills the gaps.
- **Hit counter, who's here, guestbook.** One WebSocket per visitor (`/ws`). Hits are counted once per visitor per page every 10 minutes. Guestbook entries are moderated, then reach everyone in the room at once.
- **Webring bar.** Prev, Random, Next and Join the ring, with a live surfer count.
- **Wrap and unwrap.** Strangers see an Under Construction box. Only the gift link opens it, optionally not before a date. The recipient becomes the owner: their name in the room, their own guestbook entries, the tune.
- **Extras.** Snowballs between visitors, shared cursor sparkles, and a home page wreath map whose lights twinkle with live traffic.

## Safety

- Gift contents never leave the server while wrapped. The gift key and owner token never leave it at all.
- Pages are rendered by our own React templates from validated, length-capped plain text. No model markup or script ever reaches a page.
- Page text and guestbook entries pass a moderation check (AI with a local fallback).
- Fictional, original art only: every sprite, stamp, tile and badge is drawn in code. Chiptunes are our own loops in WebAudio, and never autoplay.
- `prefers-reduced-motion` stops marquees, shaking, sparkles, snowballs and confetti.

## Run it

```bash
npm install
npm run dev          # Vite on :5173 and the server on :8787
YULE_DISABLE_AI=1 npm run dev   # templates only, no network
npm run check        # lint, typecheck, tests, build
```

Environment:

| Variable | What |
|---|---|
| `YULE_MODEL` / `YULE_MOD_MODEL` | Models for writing and moderation (AI Gateway) |
| `YULE_DISABLE_AI=1` | Use the template writer and local moderation only |
| `VITE_X_HANDLE` | Your X handle for the footer credit |

On Netlify, the AI Gateway credentials are injected automatically after the first production deploy. Pages and guestbooks persist in Netlify Blobs (`yulecities` store), with an in-memory store locally.

## Layout

- `netlify/server/index.ts`: the Netlify Server entry (HTTP, SSE and WebSocket)
- `server/`: app routes, live rooms, store, generator, moderation, seed pages
- `shared/`: types, neighborhoods, ring order and validation used by both sides
- `src/`: the Vite and React app. `src/retro` holds the 1999 templates, pixel art, palettes and sound
