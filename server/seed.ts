// Seed pages, so a judge who arrives alone still finds a living ring. They
// are written by the template writer (no AI, no network), created once when
// the store is empty, and look like gifts that were opened days ago.

import { HOOD_META, type Avatar, type Hood, type Tune } from '../shared/hoods.ts';
import type { Blocks, Brief, Draft, GuestbookEntry } from '../shared/types.ts';
import { templateArt, templateBlocks } from './fallback.ts';
import type { Store } from './store.ts';
import { hash, seeded, token } from './util.ts';

type Seed = Omit<Brief, 'hood'> & { hood: Hood; note: string };

export const SEEDS: Seed[] = [
  { name: 'Ada', loves: ['houseplants', 'suya', 'crime podcasts'], joke: 'always 15 minutes late, even to her own party', relation: 'my sister', from: 'Tunde', hood: 'gingerbread', note: 'For the girl who keeps 40 plants alive and still forgets her keys.' },
  { name: 'Marcus', loves: ['mechanical keyboards', 'retro games', 'hot sauce'], joke: 'owns more keycaps than socks', relation: 'my roommate', from: 'Lena', hood: 'workshop', note: 'Thanks for fixing my laptop. Twice.' },
  { name: 'Grandma Rose', loves: ['crosswords', 'her garden', 'baking scones'], joke: 'beats everyone at Scrabble and pretends she did not', relation: 'my grandma', from: 'Ellie', hood: 'fireplace', note: 'Your scone recipe lives on this page now.' },
  { name: 'Kemi', loves: ['afrobeats', 'thrifting', 'karaoke'], joke: 'turns every car ride into a concert', relation: 'my best friend', from: 'Zara', hood: 'tinsel', note: 'Never stop singing badly in the car.' },
  { name: 'Theo', loves: ['stargazing', 'poetry', 'long walks'], joke: 'names every cat he meets', relation: 'my partner', from: 'Sam', hood: 'aurora', note: 'You are my favourite constellation.' },
  { name: 'Priya', loves: ['skiing', 'mountain sunrises', 'chai'], joke: 'packs a thermos for a 10 minute walk', relation: 'my cousin', from: 'Anika', hood: 'snowfield', note: 'Save me a seat on the first lift.' },
  { name: 'Coach Dan', loves: ['five-a-side football', 'whistles', 'orange slices'], joke: 'says "one more lap" and means five', relation: 'our coach', from: 'The Under 12s', hood: 'tinsel', note: 'From the whole team. We still hate laps.' },
  { name: 'Mo', loves: ['jollof rice', 'cooking for crowds', 'old Nollywood'], joke: 'cooks for 20 when 4 people are coming', relation: 'my uncle', from: 'Chidi', hood: 'gingerbread', note: 'The jollof wars are over. You won.' },
  { name: 'Sofia', loves: ['knitting', 'rainy days', 'fantasy novels'], joke: 'has a scarf for every season, including summer', relation: 'my aunt', from: 'Marta', hood: 'fireplace', note: 'This page is warmer than your scarves. Almost.' },
  { name: 'Jun', loves: ['robots', 'electronics', 'bubble tea'], joke: 'once built a robot to water a single cactus', relation: 'my lab partner', from: 'Iris', hood: 'workshop', note: 'Beep boop. Happy holidays.' },
  { name: 'Hannah', loves: ['ice skating', 'hot chocolate', 'winter photography'], joke: 'takes 300 photos of the same snowflake', relation: 'my friend', from: 'Noor', hood: 'snowfield', note: 'Snowflake number 301 is on me.' },
  { name: 'Luca', loves: ['vinyl records', 'jazz', 'midnight snacks'], joke: 'can name the album from one drum fill', relation: 'my brother', from: 'Gia', hood: 'aurora', note: 'Put a record on. You earned it.' },
  { name: 'Amara', loves: ['dance', 'glitter', 'birthday cake'], joke: 'celebrates her birthday for the whole month', relation: 'my daughter', from: 'Mum', hood: 'tinsel', note: 'My little star, shining on the whole internet.' },
  { name: 'Felix', loves: ['board games', 'puns', 'spicy noodles'], joke: 'brings a 4 hour board game to every party', relation: 'my colleague', from: 'Ruth', hood: 'workshop', note: 'You are the best pun-ishment.' },
  { name: 'Nana Yaa', loves: ['storytelling', 'kente', 'palm wine'], joke: 'every story starts with "in my day"', relation: 'my grandmother', from: 'Kofi', hood: 'fireplace', note: 'Your stories, now on the world wide web.' },
  { name: 'Oliver', loves: ['cross-country running', 'maps', 'porridge'], joke: 'runs in the snow on purpose', relation: 'my dad', from: 'Bea', hood: 'snowfield', note: 'Slow down sometimes. Or don\'t. Love you.' },
  { name: 'Zainab', loves: ['calligraphy', 'the moon', 'mint tea'], joke: 'writes shopping lists in perfect calligraphy', relation: 'my friend', from: 'Hafsa', hood: 'aurora', note: 'Your handwriting deserves a museum.' },
  { name: 'Ben', loves: ['sourdough', 'cheese boards', 'cookbooks'], joke: 'named his sourdough starter Gerald', relation: 'my husband', from: 'Clara', hood: 'gingerbread', note: 'Gerald says happy holidays too.' },
  { name: 'Ifeoma', loves: ['coding', 'chess', 'sci-fi films'], joke: 'debugs her dreams', relation: 'my teammate', from: 'Ade', hood: 'workshop', note: 'Ship it. Then sleep.' },
  { name: 'Ruby', loves: ['her dog Biscuit', 'sledging', 'marshmallows'], joke: 'Biscuit has more friends than she does', relation: 'my neighbour', from: 'The Okafors', hood: 'snowfield', note: 'From next door, with marshmallows.' },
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
const GUEST_CITIES = ['Lagos', 'London', 'Toronto', 'Berlin', 'Nairobi', 'Austin', 'Accra', 'Lisbon', 'Mumbai', 'Sydney'];
const GUEST_LINES = [
  'Love this page!! Happy holidays {name}!!',
  'Cool site!! Added you to my bookmarks :)',
  'Surfed in from the webring. {name} rocks!',
  'Merry everything, {name}! This page is so you.',
  'Signing from my mum\'s computer. Hi {name}!!',
  'Best homepage on the ring, no contest.',
];

function tuneFor(hood: Hood, i: number): Tune {
  return i % 3 === 0 ? 'jingle-pop' : HOOD_META[hood].tune;
}

/** Creates the seed pages if the store is empty. Returns how many it made. */
export async function seedIfEmpty(store: Store, now = Date.now()): Promise<number> {
  if (store.size > 0) return 0;
  const DAY = 86_400_000;
  let made = 0;

  const netlify: Draft = {
    brief: { name: '25M Builders', loves: ['shipping'], joke: '', relation: '', from: 'Timi', hood: 'tinsel' },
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

  for (let i = 0; i < SEEDS.length; i++) {
    const s = SEEDS[i];
    const brief: Brief = { name: s.name, loves: s.loves, joke: s.joke, relation: s.relation, from: s.from, hood: s.hood };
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
