# YuleCities

**Gift someone a homepage. Run Secret Santa for your whole family. Our server keeps every secret.**

Describe someone you love and YuleCities builds them a 1999 style homepage, live, in about 20 seconds. You wrap it and send the link. Friends gather on the wrapped box and watch it open together. Then the page becomes theirs: a guestbook, a hit counter, a tune, and a **secret wishlist** that friends claim live, so nobody buys the same present twice and nobody knows who is getting what until the reveal.

For groups there are **gift circles**: Secret Santa where the server draws the names, keeps every pair hidden (the organiser included), relays anonymous questions between you and your person, and reveals who had who on every screen at the same second.

It reaches real life: paste a shop link and the server reads the product, name, picture and price, with a Buy button for whoever claims it. Split a big gift with **chip in**, where friends pay the organiser directly in PayPal, Monzo, Cash App and others with the amount already filled in. Get **real push alerts** on your phone when your gift is opened, names are drawn or your santa asks something, and add reveal days to your calendar.

Every page is a live room on **Netlify Server**, and every page joins one holiday webring.

Live: https://yulecities.netlify.app · Built for Netlify Unwrapped, Week 1 (Gifting or games, primitive: Netlify Server).

## Why it needs a server

The fun parts only work if someone neutral keeps score. In YuleCities that referee is one long-running Netlify Server process (`netlify/server/index.ts`):

| Moment | What the server decides |
|---|---|
| The gift is wrapped | Contents, the hidden note, the gift key and the owner token never leave the server before the unwrap. Strangers get an Under Construction box. |
| Friends wait on the box | Who is here, live, over one WebSocket each. The opener sees "3 friends are here to watch you open it". |
| The unwrap | Only the right key opens it, and not before its date. Everyone watching sees the box shake and open at the same moment. |
| A friend claims a wish | The first claim wins. A second claim gets "Too slow!". The owner sees that a wish is taken, never by whom, and cannot remove a claimed wish (that would give the claimer away). |
| The reveal | At the date the owner picks (or "Reveal now"), the server tells every visitor in the room who got what, live, with confetti. |
| Hits and the guestbook | One hit per visitor per page every 10 minutes. Guestbook entries and wishes are moderated, then reach everyone at once. |
| Names are drawn in a circle | The server draws with a randomised search that honours "not my partner" rules. Each member streams their own view over SSE, so a browser only ever holds the one name it may see. |
| A santa asks a question | The server relays it to their person without a name, and the answer comes back the same way. |
| Someone marks a wish bought | Their person never sees it. Neither does anyone else. |
| Friends chip in | The pot, the pledges and the payment link stay hidden from the page owner. Only payment links on known services are accepted. |
| A gift is opened | The server sends a real Web Push notification to the giver's phone, with VAPID keys it made itself and keeps in Blobs. |
| The maker's console | Edit and delete are only allowed while the page is wrapped. After that the page belongs to the recipient. |

## Netlify primitives used

- **Netlify Server:** HTTP API, server-sent events for the streaming builder, WebSockets for every live room, and `getContext()` for the visitor city in Who's here plus the region, deploy and request id. Lifecycle hooks: `onStart` marks when the instance is ready, `onHealthCheck` reports open sockets, rooms and pages to the platform every 5 seconds, and `onShutdown` flushes hit counts and closes sockets on a deploy.
- **Netlify Image CDN:** product pictures from shop links are resized through `/.netlify/images`, so visitors never load them straight from the shop.
- **Netlify Blobs:** pages, guestbooks, wishlists, gift circles, push subscriptions and the VAPID keys. The server keeps a memory cache and writes through.
- **Netlify AI Gateway:** the page writer and the moderation check. The model writes validated JSON blocks, never HTML. A template writer fills in if the model is off or slow, so the demo never breaks.

**See it live at [/proof](https://yulecities.netlify.app/proof).** Every number on that page comes from the running server through `GET /api/proof`: open sockets, rooms, pages in Blobs, blob reads and writes, health checks answered, what `getContext()` saw for your request, and a feed of what the server just decided (page addresses only, never names, wishes or keys).

## What is in it

- **Streaming builder.** Pick an occasion (Christmas, New Year, birthday, Valentine's, thank you, congrats, just because), describe them, and watch the page type itself in block by block. Tap any text to edit it, redo a section, pick colours, stamps and a tune.
- **Custom link.** Claim `/~your-pick` with a live availability check.
- **Wrap, watch party, unwrap.** A gift link for them, a watch party link for friends, an optional opening date, a hidden note that shows first, and a printable QR gift card.
- **Pages designed for them.** The writer picks colours, fonts, background, layout, section order and up to three extra sections from the description. Validated JSON, contrast fixed on the server.
- **Secret wishlist.** Live claims, no doubles, hidden claimers, a timed or instant reveal. Paste a shop link and get the product card and a Buy button.
- **Chip in.** Start a group gift on any wish. Friends pledge, the pot fills live, and each Pay button opens the real payment app with their share filled in. We never touch the money.
- **Gift circles** (`/circle`). Secret Santa with a secret draw, exclusions, wishlists with shop links, bought marks only the santa sees, anonymous questions and a live reveal.
- **Alerts and calendars.** Web Push for a gift opened, guestbook notes, claims, names drawn, questions and reveals. `.ics` files for opening and reveal days.
- **Builder console** (`/console`). Every page you made or unwrapped, with visitors, guestbook notes, wishes claimed and who is here now. Copy links, print the gift card, edit while wrapped, delete, and move a page to another device with a manage link. It cheers when your gift gets opened.
- **The webring.** Prev, Random, Next, a searchable ring, an auto-surfing tour, snowballs between visitors and shared cursor sparkles.

## Built with

Vite 8, React 19, TypeScript, Tailwind CSS 4, Motion, Zustand, Sonner, Vaul, Lucide, canvas-confetti, Zod, ws and the Anthropic SDK through Netlify AI Gateway. Fonts: Outfit, Geist, Pacifico, VT323 and Comic Neue via Fontsource. No images: every sprite, tree and tile is drawn in code.


## Safety

- Gift contents never leave the server while wrapped. The gift key and owner token never leave it at all. Wishlist claimers stay hidden from everyone, the owner included, until the reveal.
- Pages are rendered by our own React templates from validated, length-capped plain text. No model markup or script ever reaches a page.
- Page text, guestbook entries, wishes, circle names and questions pass a moderation check (AI with a local fallback).
- Shop links are fetched with guards: http(s) only, public addresses only (checked at every redirect), 4 seconds and 600 KB at most. Push subscriptions are only accepted from real push services. Payment links are only accepted on an allowlist and are rebuilt from the handle, so a Pay button can never point somewhere unexpected.
- Fictional, original art only: every sprite, stamp, tile and badge is drawn in code. Chiptunes are our own loops in WebAudio, and never autoplay.
- `prefers-reduced-motion` stops marquees, shaking, sparkles, snowballs and confetti.

## Pages

| Route | What |
|---|---|
| `/` | Festive landing: live hero carousel, fresh pages, neighborhoods, the ring map, the tour |
| `/make` | Pick an occasion (Christmas, New Year, birthday, Valentine's, thank you, congrats, just because), describe them, watch it build, tweak, claim a custom `/~link` with a live availability check, wrap and share |
| `/~slug` | A gift page: the wrapped box with its watch party, the unwrap, or the live 1999 homepage with its secret wishlist |
| `/ring` | Every page on the ring. Search, filter by neighborhood, sort by live, hits or newest |
| `/tour` | The webring tour: auto-surfs the ring, one page every 9 seconds |
| `/about` | How it works, what is live, safety and FAQ |
| `/proof` | Live proof: real numbers from the running Netlify Server, the primitives in use with links to the source, and a live event feed |
| `/console` | Builder console: every page you made or unwrapped, live stats, gift and public links, a printable QR gift card, edit while wrapped, delete, and manage links to move a page to another device |

## Deploy to Netlify

1. Push this repo to GitHub, then in Netlify choose **Add new site, Import an existing project** and pick it. Everything else is in `netlify.toml` (build `npm run build`, publish `dist`, Node 24).
2. Deploy. Netlify Server picks up `netlify/server/index.ts` and routes `/api/*` and `/ws` to it. Netlify Blobs needs no setup.
3. Optional: set `VITE_X_HANDLE` for the footer credit, and `YULE_MODEL` if you want a different model. AI Gateway credentials arrive automatically once the site has a production deploy. Until then, pages are written by the house templates.
4. Open `/api/health` on your site. It shows the page count, live surfers, whether AI is on and which storage is in use.

CI runs `npm run check` on every push (`.github/workflows/check.yml`).

## Run it

```bash
npm install
npm run dev          # Vite on :5173 and the server on :8787
YULE_DISABLE_AI=1 npm run dev   # templates only, no network
npm run check        # lint, typecheck, tests, build
```

Copy `.env.example` to `.env` for local settings. Environment:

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
- `src/`: the Vite and React app. `src/screens` has one file per page, `src/retro` holds the 1999 templates, pixel art, palettes and sound, `src/components/festive` the tree, pines and snowfall
