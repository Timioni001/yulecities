// Seed pages, so a judge who arrives alone still finds a living ring. They
// are written by the template writer (no AI, no network), created once when
// the store is empty, and look like gifts that were opened days ago.

import { HOOD_META, type Avatar, type Hood, type Tune } from '../shared/hoods.ts';
import type { Occasion } from '../shared/occasions.ts';
import type { Blocks, Brief, Draft, GuestbookEntry } from '../shared/types.ts';
import { templateArt, templateBlocks } from './fallback.ts';
import type { Store } from './store.ts';
import { hash, seeded, slugify, token } from './util.ts';

type Seed = Omit<Brief, 'hood' | 'occasion'> & { hood: Hood; occasion?: Occasion; note: string };

/** Sample wishlists, by seed slug. The numbers are wishes a guest already claimed. */
const SEED_WISHES: Record<string, { wishes: string[]; claimed: number[] }> = {
  emily: { wishes: ['A trailing pothos for the bathroom', 'Fancy mince pies from the market', 'A true crime book', 'A key finder, honestly'], claimed: [1, 3] },
  'grandma-rose': { wishes: ['A big crossword book', 'Rose bush for the garden', 'Scone cutters, the fluted kind'], claimed: [0] },
  chloe: { wishes: ['Karaoke microphone with lights', 'The loudest Christmas jumper you can find', 'Charity shop voucher'], claimed: [0, 1] },
  'uncle-pete': { wishes: ['A proper roasting tin', 'Box set of old Westerns', 'Gravy boat that does not drip'], claimed: [2] },
  hannah: { wishes: ['New skate laces', 'A hot chocolate sampler', 'Spare lens caps'], claimed: [] },
  poppy: { wishes: ['Glitter gel pens', 'Dance lessons', 'A cake shaped like a unicorn', 'Disco ball for her room'], claimed: [0, 3] },
  ben: { wishes: ['A banneton basket for Gerald', 'Cheese knife set', 'Any cookbook with pictures'], claimed: [1] },
  ruby: { wishes: ['A new lead for Biscuit', 'Sledge with brakes', 'Giant marshmallows'], claimed: [0] },
};

/** Bump when the seed list changes. Older seed pages are swapped out on boot. */
export const SEED_VERSION = 5;

export const SEEDS: Seed[] = [
  { name: 'Emily', loves: ['houseplants', 'mince pies', 'crime podcasts'], joke: 'always 15 minutes late, even to her own party', relation: 'my sister', from: 'Jack', hood: 'gingerbread', note: 'For the girl who keeps 40 plants alive and still forgets her keys.' },
  { name: 'James', loves: ['mechanical keyboards', 'retro games', 'hot sauce'], joke: 'owns more keycaps than socks', relation: 'my flatmate', from: 'Lucy', hood: 'workshop', note: 'Thanks for fixing my laptop. Twice.' },
  { name: 'Grandma Rose', loves: ['crosswords', 'her garden', 'baking scones'], joke: 'beats everyone at Scrabble and pretends she did not', relation: 'my grandma', from: 'Ellie', hood: 'fireplace', note: 'Your scone recipe lives on this page now.' },
  { name: 'Chloe', loves: ['karaoke', 'charity shops', 'Christmas jumpers'], joke: 'turns every car ride into a concert', relation: 'my best friend', from: 'Sophie', hood: 'tinsel', note: 'Never stop singing badly in the car.' },
  { name: 'Theo', loves: ['stargazing', 'poetry', 'long walks'], joke: 'names every cat he meets', relation: 'my partner', from: 'Sam', hood: 'aurora', occasion: 'valentine', note: 'You are my favourite constellation.' },
  { name: 'Harriet', loves: ['skiing', 'mountain sunrises', "builder's tea"], joke: 'packs a flask for a 10 minute walk', relation: 'my cousin', from: 'Imogen', hood: 'snowfield', note: 'Save me a seat on the first lift.' },
  { name: 'Coach Dan', loves: ['five-a-side football', 'whistles', 'orange slices'], joke: 'says "one more lap" and means five', relation: 'our coach', from: 'The Under 12s', hood: 'tinsel', occasion: 'thanks', note: 'From the whole team. We still hate laps.' },
  { name: 'Uncle Pete', loves: ['roast dinners', 'cooking for crowds', 'old Westerns'], joke: 'cooks for 20 when 4 people are coming', relation: 'my uncle', from: 'George', hood: 'gingerbread', note: 'The roast potato wars are over. You won.' },
  { name: 'Aunt Margaret', loves: ['knitting', 'rainy days', 'fantasy novels'], joke: 'has a scarf for every season, including summer', relation: 'my aunt', from: 'Alice', hood: 'fireplace', note: 'This page is warmer than your scarves. Almost.' },
  { name: 'Oscar', loves: ['robots', 'electronics', 'custard creams'], joke: 'once built a robot to water a single cactus', relation: 'my lab partner', from: 'Florence', hood: 'workshop', occasion: 'congrats', note: 'Dr Oscar. It has a ring to it.' },
  { name: 'Hannah', loves: ['ice skating', 'hot chocolate', 'winter photography'], joke: 'takes 300 photos of the same snowflake', relation: 'my friend', from: 'Grace', hood: 'snowfield', note: 'Snowflake number 301 is on me.' },
  { name: 'Henry', loves: ['vinyl records', 'jazz', 'midnight snacks'], joke: 'can name the album from one drum fill', relation: 'my brother', from: 'Isla', hood: 'aurora', occasion: 'birthday', note: 'Put a record on. You earned it.' },
  { name: 'Poppy', loves: ['dance', 'glitter', 'birthday cake'], joke: 'celebrates her birthday for the whole month', relation: 'my daughter', from: 'Mum', hood: 'tinsel', occasion: 'birthday', note: 'My little star, shining on the whole internet.' },
  { name: 'Felix', loves: ['board games', 'puns', 'fish and chips'], joke: 'brings a 4 hour board game to every party', relation: 'my colleague', from: 'Ruth', hood: 'workshop', occasion: 'thanks', note: 'You are the best pun-ishment.' },
  { name: 'Grandad Arthur', loves: ['storytelling', 'his allotment', 'a proper brew'], joke: 'every story starts with "in my day"', relation: 'my grandad', from: 'William', hood: 'fireplace', note: 'Your stories, now on the world wide web.' },
  { name: 'Oliver', loves: ['cross-country running', 'maps', 'porridge'], joke: 'runs in the snow on purpose', relation: 'my dad', from: 'Bea', hood: 'snowfield', occasion: 'newyear', note: "Slow down sometimes. Or don't. Love you." },
  { name: 'Charlotte', loves: ['calligraphy', 'the moon', 'Earl Grey'], joke: 'writes shopping lists in perfect calligraphy', relation: 'my friend', from: 'Amelia', hood: 'aurora', occasion: 'justbecause', note: 'Your handwriting deserves a museum.' },
  { name: 'Ben', loves: ['sourdough', 'cheese boards', 'cookbooks'], joke: 'named his sourdough starter Gerald', relation: 'my husband', from: 'Clara', hood: 'gingerbread', note: 'Gerald says merry Christmas too.' },
  { name: 'Lily', loves: ['coding', 'chess', 'sci-fi films'], joke: 'debugs her dreams', relation: 'my teammate', from: 'Tom', hood: 'workshop', occasion: 'congrats', note: 'Ship it. Then sleep.' },
  { name: 'Ruby', loves: ['her dog Biscuit', 'sledging', 'marshmallows'], joke: 'Biscuit has more friends than she does', relation: 'my neighbour', from: 'The Hendersons', hood: 'snowfield', note: 'From next door, with marshmallows.' },
];

/** The first seed list, as slug and giver, so the migration only removes what it made. */
const LEGACY_SEEDS: [string, string][] = [
  ['ada', 'Tunde'], ['marcus', 'Lena'], ['grandma-rose', 'Ellie'], ['kemi', 'Zara'], ['theo', 'Sam'], ['priya', 'Anika'],
  ['coach-dan', 'The Under 12s'], ['mo', 'Chidi'], ['sofia', 'Marta'], ['jun', 'Iris'], ['hannah', 'Noor'], ['luca', 'Gia'],
  ['amara', 'Mum'], ['felix', 'Ruth'], ['nana-yaa', 'Kofi'], ['oliver', 'Bea'], ['zainab', 'Hafsa'], ['ben', 'Clara'],
  ['ifeoma', 'Ade'], ['ruby', 'The Okafors'],
];

const NETLIFY_BLOCKS: Blocks = {
  title: "~*~ The 25 Million Builders' Homepage ~*~",
  marquee: '*** 25,000,000 builders and counting!! *** Thank you for shipping the web we want *** Sign the guestbook!! ***',
  welcome:
    'Welcome, builders! This page is a holiday gift for everyone who ever hit deploy and held their breath. 25 million of you have shipped sites, side projects and very serious experiments on Netlify. Grab a cocoa, surf the ring and leave a note for the next builder who lands here.',
  about: ['Number of builders: 25,000,000 and counting', 'Favourite sound: a green deploy log', 'Hobbies: shipping, tinkering, shipping again', 'Home town: the open web'],
  top5: ['The first deploy', 'Preview links', 'Side projects at 2am', 'Rolling back with one click', 'Everyone who signs this guestbook'],
  coolLinks: [
    { label: "Deploy Preview Fan Club", blurb: 'Every branch deserves its own little website.' },
    { label: 'The 2am Side Project Society', blurb: 'Meetings held whenever inspiration strikes.' },
    { label: 'The Holiday Webring', blurb: 'Surf every YuleCities page. Prev, Random, Next!' },
  ],
  guestbookPrompt: 'Sign the guestbook!! What was the first thing you ever deployed?',
};

const GUEST_NAMES = ['Cozy Penguin', 'Jolly Elf', 'Snowy Owl', 'Merry Bear', 'Tinsel Cat', 'Sparkly Deer', 'Ginger Bot', 'Frosty Fox'];
const GUEST_AVATARS: Avatar[] = ['penguin', 'elf', 'owl', 'bear', 'cat', 'deer', 'robot', 'ginger'];
const GUEST_CITIES = ['London', 'Manchester', 'Leeds', 'Bristol', 'Edinburgh', 'York', 'Brighton', 'Cardiff', 'Norwich', 'Bath'];
const GUEST_LINES = [
  'Love this page!! Have a lovely day {name}!!',
  'Cool site!! Added you to my bookmarks :)',
  'Surfed in from the webring. {name} rocks!',
  'Merry everything, {name}! This page is so you.',
  'Signing from my mum\'s computer. Hi {name}!!',
  'Best homepage on the ring, no contest.',
];

function tuneFor(hood: Hood, i: number): Tune {
  return i % 3 === 0 ? 'jingle-pop' : HOOD_META[hood].tune;
}

const DAY = 86_400_000;

/**
 * Seeds an empty store, or swaps an older seed list for the current one.
 * Pages people made are never touched, except the two test pages for "Ada"
 * from "Tunde" made while checking the first deploy. Returns pages made.
 */
export async function seedAndMigrate(store: Store, now = Date.now()): Promise<number> {
  const version = (await store.kv.get<number>('meta/seed')) ?? (store.size > 0 ? 1 : 0);
  if (version >= SEED_VERSION) return 0;
  if (store.size === 0) {
    const made = await seedIfEmpty(store, now);
    await seedWishes(store, now);
    await store.kv.set('meta/seed', SEED_VERSION);
    return made;
  }
  // Version 1 had a different sample list and two test pages. Only those go.
  // Later versions never delete anything: they only add what is missing.
  if (version < 2) {
    for (const p of store.all()) {
      const legacy = LEGACY_SEEDS.some(([slug, from]) => p.slug === slug && p.from === from);
      const testPage = p.name === 'Ada' && p.from === 'Tunde';
      if (legacy || testPage) await store.remove(p.slug);
    }
  }
  if (version < 5) await removeQaLeftovers(store);
  const made = await seedPages(store, now);
  await seedWishes(store, now);
  await store.kv.set('meta/seed', SEED_VERSION);
  return made;
}

/**
 * A browser test on Dec 4 stopped before it could clean up after itself. It
 * left two pages titled "Isla's Jazz Corner" (from "Henry", at isla-390-N or
 * isla-1440-N) and claims by "Amy" on sample pages. The match is exact, so
 * nothing anyone else made is touched.
 */
async function removeQaLeftovers(store: Store): Promise<void> {
  for (const p of store.all()) {
    if (/^isla-(390|1440)-\d{1,3}$/.test(p.slug) && p.name === 'Isla' && p.from === 'Henry' && p.blocks.title === "Isla's Jazz Corner") {
      await store.remove(p.slug);
      continue;
    }
    if (!p.seeded || !p.wishlist) continue;
    let changed = false;
    for (const w of p.wishlist) {
      if (w.claim && w.claim.name === 'Amy' && !w.claim.clientId.startsWith('seed-')) {
        w.claim = null;
        changed = true;
      }
    }
    if (changed) await store.save(p);
  }
}

/** Christmas morning, this year or next. */
function nextChristmas(now: number): string {
  const y = new Date(now).getUTCFullYear();
  const t = Date.UTC(y, 11, 25, 9);
  return new Date(t > now ? t : Date.UTC(y + 1, 11, 25, 9)).toISOString();
}

/** Gives opened sample pages their wishlists, once. Pages people made are never touched. */
async function seedWishes(store: Store, now: number): Promise<void> {
  for (const [slug, w] of Object.entries(SEED_WISHES)) {
    const page = store.get(slug);
    if (!page || !page.seeded || page.wrapped || page.wishlist?.length) continue;
    const rnd = seeded(hash(`wish|${slug}`));
    page.wishlist = w.wishes.map((text, i) => {
      const g = Math.floor(rnd() * GUEST_NAMES.length);
      return {
        id: token(6),
        text,
        createdAt: new Date(now - (3 - i * 0.2) * DAY).toISOString(),
        claim: w.claimed.includes(i) ? { clientId: `seed-${g}`, name: GUEST_NAMES[g], avatar: GUEST_AVATARS[g], at: new Date(now - DAY).toISOString() } : null,
      };
    });
    page.revealAt = nextChristmas(now);
    await store.save(page);
  }
}

/** Creates the seed pages if the store is empty. Returns how many it made. */
export async function seedIfEmpty(store: Store, now = Date.now()): Promise<number> {
  if (store.size > 0) return 0;
  let made = 0;

  const netlify: Draft = {
    brief: { name: '25M Builders', loves: ['shipping'], joke: '', relation: '', from: 'Timi', hood: 'tinsel', occasion: 'christmas' },
    blocks: NETLIFY_BLOCKS,
    palette: 'disco',
    stamps: ['star', 'gift', 'tree'],
    tune: 'jingle-pop',
    hiddenNote: 'Happy holidays to every builder. Thank you for 25 million reasons to love the web.',
    opensAt: null,
  };
  const pn = await store.create(netlify, {
    slug: 'netlify',
    wrapped: false,
    pinned: true,
    createdAt: new Date(now - 6 * DAY).toISOString(),
    openedAt: new Date(now - 6 * DAY).toISOString(),
    ownerToken: token(),
    hits: 2512,
  });
  await seedGuestbook(store, pn.slug, pn.name, now, 6);
  made++;
  return made + (await seedPages(store, now));
}

/** The sample pages. Skips any address that is already taken. */
async function seedPages(store: Store, now: number): Promise<number> {
  let made = 0;
  for (let i = 0; i < SEEDS.length; i++) {
    const s = SEEDS[i];
    const brief: Brief = { name: s.name, loves: s.loves, joke: s.joke, relation: s.relation, from: s.from, hood: s.hood, occasion: s.occasion ?? 'christmas' };
    if (!store.free(slugify(s.name))) continue;
    const art = templateArt(brief);
    const rnd = seeded(hash(`seed|${s.name}`));
    const created = now - (5 - i * 0.22) * DAY;
    const page = await store.create(
      {
        brief,
        blocks: templateBlocks(brief),
        palette: art.palette,
        stamps: art.stamps,
        tune: tuneFor(s.hood, i),
        hiddenNote: s.note,
        opensAt: null,
      },
      {
        // Two seeds stay wrapped, so the ring shows Under Construction too.
        wrapped: i === 6 || i === 15 ? true : false,
        createdAt: new Date(created).toISOString(),
        openedAt: i === 6 || i === 15 ? null : new Date(created + DAY / 3).toISOString(),
        ownerToken: i === 6 || i === 15 ? null : token(),
        editKey: undefined,
        seeded: SEED_VERSION,
        hits: 40 + Math.floor(rnd() * 900),
      },
    );
    if (!page.wrapped) await seedGuestbook(store, page.slug, page.name, created, 2 + Math.floor(rnd() * 3));
    made++;
  }
  await store.flushHits();
  return made;
}

async function seedGuestbook(store: Store, slug: string, name: string, from: number, count: number): Promise<void> {
  const rnd = seeded(hash(`gb|${slug}`));
  const entries: GuestbookEntry[] = [];
  for (let i = 0; i < count; i++) {
    const g = Math.floor(rnd() * GUEST_NAMES.length);
    entries.push({
      id: token(6),
      slug,
      name: GUEST_NAMES[g],
      avatar: GUEST_AVATARS[g],
      text: GUEST_LINES[Math.floor(rnd() * GUEST_LINES.length)].replace('{name}', name),
      city: GUEST_CITIES[Math.floor(rnd() * GUEST_CITIES.length)],
      at: new Date(from + (i + 1) * 3_600_000 * (1 + rnd() * 5)).toISOString(),
    });
  }
  entries.sort((a, b) => a.at.localeCompare(b.at));
  for (const e of entries) await store.sign(e);
}
