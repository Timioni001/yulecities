// The fill-in-the-blanks page writer. It runs when the AI Gateway is off,
// slow or broken, and it writes every seed page, so a demo never breaks.
// Same brief in, same page out.

import { HOOD_META, type Hood, type Stamp } from '../shared/hoods.ts';
import { OCCASION_META, occasionOf, type Occasion } from '../shared/occasions.ts';
import type { BlockKey, Blocks, Brief } from '../shared/types.ts';
import { hash, pick, seeded } from './util.ts';

const HOOD_WORDS: Record<Hood, { place: string; weather: string; snack: string; verb: string }> = {
  fireplace: { place: 'by the fire', weather: 'crackly and warm', snack: 'hot cocoa', verb: 'curl up' },
  snowfield: { place: 'out in the snowfield', weather: 'quiet and blue', snack: 'peppermint tea', verb: 'drift' },
  tinsel: { place: 'on the Tinsel Strip', weather: 'LOUD and SPARKLY', snack: 'glitter punch', verb: 'party' },
  gingerbread: { place: 'on Gingerbread Lane', weather: 'smells like fresh bakes', snack: 'second helpings', verb: 'feast' },
  workshop: { place: 'in the Workshop', weather: 'humming with ideas', snack: 'cold pizza', verb: 'tinker' },
  aurora: { place: 'under the Northern Lights', weather: 'soft and glowing', snack: 'star cookies', verb: 'dream' },
};

const TITLES = [
  "{Name}'s Cozy Corner of the Web",
  "Welcome 2 {Name}'s World!!",
  "{Name}'s Totally Awesome Homepage",
  "The Official {Name} Fan Page",
  "{Name}'s Little Spot {place}",
];

/** One extra line per occasion, mixed into the shared pools. */
const OCCASION_LINES: Record<Occasion, { title: string; marquee: string; welcome: string }> = {
  christmas: {
    title: "~*~ {Name}'s Christmas HQ ~*~",
    marquee: '*** Merry Christmas {Name}!! *** Mince pies for everyone *** Sign the guestbook before Santa does ***',
    welcome: 'Ho ho hello! {from} wrapped up this page for {Name} this Christmas. Expect {love0}, {love1} and far too much tinsel {place}.',
  },
  newyear: {
    title: "{Name}'s New Year Countdown Page",
    marquee: '*** 10... 9... 8... Happy New Year {Name}!! *** New year, same legend *** Sign the guestbook! ***',
    welcome: 'Three, two, one... Happy New Year! {from} made {Name} a homepage to start the year right. Resolution number one: more {love0}.',
  },
  birthday: {
    title: "Happy Birthday {Name}!!!",
    marquee: '*** HAPPY BIRTHDAY {Name}!!! *** Cake is in the guestbook *** Make a wish!! ***',
    welcome: 'It is {Name}\'s birthday!! {from} built this page so the whole web can join the party. Candles lit, {love0} ready, cake on the way.',
  },
  valentine: {
    title: "{Name}'s Valentine Page <3",
    marquee: '<3 <3 <3 Roses are red, this page is for {Name} <3 <3 <3 Sign with love <3 <3 <3',
    welcome: 'Roses are red, this homepage is too. {from} made it for {Name}, who is sweeter than {love0} and twice as good with {love1}.',
  },
  thanks: {
    title: "A Big Thank You to {Name}!!",
    marquee: '*** THANK YOU {Name}!! *** You made someone\'s year *** Add your thanks to the guestbook! ***',
    welcome: 'This page exists for one reason: to say thank you to {Name}. {from} wanted the whole web to know. Grab some {snack} and stay a while.',
  },
  congrats: {
    title: "Congratulations {Name}!!!",
    marquee: '!!! CONGRATULATIONS {Name} !!! You did it !!! Tell all your friends !!! Sign the guestbook !!!',
    welcome: 'Hold the front page! {Name} did it! {from} built this homepage to celebrate. Somebody pass {Name} some {snack} and a trophy.',
  },
  justbecause: {
    title: "{Name}'s Little Corner of the Web",
    marquee: '~~~ No reason, just because {Name} is great ~~~ Thanks for stopping by ~~~',
    welcome: 'No birthday, no holiday, no reason. {from} just thought {Name} deserved a homepage. Here is to {love0}, {love1} and ordinary days.',
  },
};

const MARQUEES = [
  '*** Welcome to {Name}\'s page!! You are visitor number... a lot! *** Sign the guestbook! ***',
  '~~~ {Name} loves {love0}, {love1} and YOU for stopping by ~~~ {greeting} from the web! ~~~',
  '!!! NEW !!! {Name} has a homepage now !!! Tell all your friends !!! Bookmark it !!!',
  '*~* Under construction forever, just like {Name}\'s plans *~* Thanks for visiting *~*',
];

const WELCOMES = [
  "Hi and welcome!! This is {Name}'s page, wrapped up as a gift by {from}. {Name} is {relation_a}, a big fan of {love0} and {love1}, and the best person to {verb} with {place}. Grab some {snack}, look around and don't forget the guestbook!",
  "You found it! {Name}'s very own corner of the internet. The weather here is {weather}. {from} made this page because {Name} deserves a homepage as great as {love0}. Fun fact: {joke_s}",
  "Welcome, traveller of the information superhighway! You have reached {Name}'s homepage. Here you will find {love0}, {love1}, and probably some {snack}. Make yourself at home {place}.",
];

const ABOUT_TEMPLATES = [
  'Favourite thing in the world: {love}',
  'Could talk about {love} for hours',
  'Certified expert in {love}',
  'Will drop everything for {love}',
  '{love} enthusiast since forever',
];

const COOL_LINK_SUFFIX = ['Zone', 'Palace', 'Central', 'Hideout', 'Club', 'Ring', 'Online', '2000'];
const COOL_LINK_BLURBS = [
  'The best {love} site on the whole web. Probably.',
  'Totally rad. Loads in under 3 minutes!',
  "{Name}'s number one bookmark, no contest.",
  'Members only. The password is cocoa.',
  'Under construction but still awesome.',
];

const PROMPTS = [
  'Sign my guestbook!! Tell {Name} your favourite {love0} memory',
  "Leave {Name} a {wish}!! Don't be shy",
  'Say hi to {Name}! Bonus points for emojis :)',
  'What should {Name} {verb} with next year? Sign below!',
];

function fill(t: string, v: Record<string, string>): string {
  return t.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? '');
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** "my sister" from Jack -> "Jack's sister". */
function relationOf(relation: string, from: string): string {
  const r = relation.replace(/^(my|our)\s+/i, '').trim();
  if (!r) return 'a total legend';
  return from ? `${from}'s ${r}` : `a much loved ${r}`;
}

export function templateBlocks(brief: Brief, salt = 0): Blocks {
  const occasion = occasionOf(brief.occasion);
  const rnd = seeded(hash(`${brief.name}|${brief.loves.join(',')}|${brief.hood}|${occasion}`) + salt * 7919);
  const w = HOOD_WORDS[brief.hood];
  const om = OCCASION_META[occasion];
  const ol = OCCASION_LINES[occasion];
  const loves = brief.loves.length ? brief.loves : ['the holidays'];
  const love = (i: number) => loves[i % loves.length];
  const v: Record<string, string> = {
    Name: brief.name,
    from: brief.from || 'a secret friend',
    relation_a: relationOf(brief.relation, brief.from),
    love0: love(0),
    love1: love(1),
    joke_s: brief.joke ? `${cap(brief.joke.replace(/[.!]+$/, ''))}!` : `${brief.name} is always the life of the party!`,
    greeting: om.greeting,
    wish: om.wish,
    ...w,
  };

  const about = loves.slice(0, 3).map((l, i) => fill(ABOUT_TEMPLATES[(i + Math.floor(rnd() * 5)) % 5], { love: l }));
  if (brief.relation) about.push(`${brief.from ? `${brief.from}'s` : 'Our'} ${brief.relation.replace(/^(my|our)\s+/i, '')}`);
  if (brief.joke) about.push(`Known for: ${brief.joke.replace(/[.!]+$/, '')}`);

  const top5 = [...loves];
  const extras = [w.snack, occasion === 'birthday' ? 'birthday cake' : occasion === 'newyear' ? 'fireworks' : 'holiday lights', 'this homepage', 'snow days', 'the guestbook'];
  for (const e of extras) if (top5.length < 5 && !top5.includes(e)) top5.push(e);

  const coolLinks = loves.slice(0, 3).map((l, i) => {
    const word = cap(l.split(' ').slice(-1)[0] ?? 'Holiday');
    return {
      label: `${word} ${COOL_LINK_SUFFIX[(i * 3 + Math.floor(rnd() * 8)) % 8]}`,
      blurb: fill(COOL_LINK_BLURBS[(i + Math.floor(rnd() * 5)) % 5], { love: l, Name: brief.name }),
    };
  });
  coolLinks.push({ label: 'The Holiday Webring', blurb: 'Surf every YuleCities page. Prev, Random, Next!' });

  return {
    // The occasion line wins half the time, so the page reads as that occasion.
    title: fill(rnd() < 0.5 ? ol.title : pick(rnd, TITLES), v).slice(0, 60),
    marquee: fill(rnd() < 0.5 ? ol.marquee : pick(rnd, MARQUEES), v).slice(0, 140),
    welcome: welcomeFor(occasion, ol.welcome, pick(rnd, WELCOMES), rnd(), v),
    about: about.slice(0, 5),
    top5: top5.slice(0, 5).map((t) => cap(t)),
    coolLinks: coolLinks.slice(0, 4),
    guestbookPrompt: fill(pick(rnd, PROMPTS), v),
  };
}

/** Christmas keeps the classic welcomes. Other occasions open with their own line and close with a classic one. */
function welcomeFor(occasion: Occasion, own: string, classic: string, roll: number, v: Record<string, string>): string {
  if (occasion === 'christmas') return fill(roll < 0.5 ? classic : own, v).slice(0, 420);
  const closer = classic.split('. ').slice(-1)[0];
  return `${fill(own, v)} ${fill(closer, v)}`.slice(0, 420);
}

export function templateArt(brief: Brief): { palette: string; stamps: Stamp[] } {
  const rnd = seeded(hash(`art|${brief.name}|${brief.hood}`));
  const meta = HOOD_META[brief.hood];
  return { palette: pick(rnd, meta.palettes), stamps: [...meta.stamps] };
}

/** One block, regenerated with a fresh salt. */
export function templateBlock<K extends BlockKey>(brief: Brief, key: K, salt: number): Blocks[K] {
  return templateBlocks(brief, salt)[key];
}
