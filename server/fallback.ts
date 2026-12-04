// The fill-in-the-blanks page writer. It runs when the AI Gateway is off,
// slow or broken, and it writes every seed page, so a demo never breaks.
// Same brief in, same page out.

import { HOOD_META, type Hood, type Stamp } from '../shared/hoods.ts';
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
  "~*~ {Name}'s Holiday HQ ~*~",
];

const MARQUEES = [
  '*** Welcome to {Name}\'s page!! You are visitor number... a lot! *** Sign the guestbook! ***',
  '~~~ {Name} loves {love0}, {love1} and YOU for stopping by ~~~ Happy holidays from the web! ~~~',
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
  "Leave {Name} a holiday wish!! Don't be shy",
  'Say hi to {Name}! Bonus points for emojis :)',
  'What should {Name} {verb} with next year? Sign below!',
];

function fill(t: string, v: Record<string, string>): string {
  return t.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? '');
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** "my sister" from Tunde -> "Tunde's sister". */
function relationOf(relation: string, from: string): string {
  const r = relation.replace(/^(my|our)\s+/i, '').trim();
  if (!r) return 'a total legend';
  return from ? `${from}'s ${r}` : `a much loved ${r}`;
}

export function templateBlocks(brief: Brief, salt = 0): Blocks {
  const rnd = seeded(hash(`${brief.name}|${brief.loves.join(',')}|${brief.hood}`) + salt * 7919);
  const w = HOOD_WORDS[brief.hood];
  const loves = brief.loves.length ? brief.loves : ['the holidays'];
  const love = (i: number) => loves[i % loves.length];
  const v: Record<string, string> = {
    Name: brief.name,
    from: brief.from || 'a secret friend',
    relation_a: relationOf(brief.relation, brief.from),
    love0: love(0),
    love1: love(1),
    joke_s: brief.joke ? `${cap(brief.joke.replace(/[.!]+$/, ''))}!` : `${brief.name} is always the life of the party!`,
    ...w,
  };

  const about = loves.slice(0, 3).map((l, i) => fill(ABOUT_TEMPLATES[(i + Math.floor(rnd() * 5)) % 5], { love: l }));
  if (brief.relation) about.push(`${brief.from ? `${brief.from}'s` : 'Our'} ${brief.relation.replace(/^(my|our)\s+/i, '')}`);
  if (brief.joke) about.push(`Known for: ${brief.joke.replace(/[.!]+$/, '')}`);

  const top5 = [...loves];
  const extras = [w.snack, 'holiday lights', 'this homepage', 'snow days', 'the guestbook'];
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
    title: fill(pick(rnd, TITLES), v).slice(0, 60),
    marquee: fill(pick(rnd, MARQUEES), v),
    welcome: fill(pick(rnd, WELCOMES), v),
    about: about.slice(0, 5),
    top5: top5.slice(0, 5).map((t) => cap(t)),
    coolLinks: coolLinks.slice(0, 4),
    guestbookPrompt: fill(pick(rnd, PROMPTS), v),
  };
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
