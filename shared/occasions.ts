// What the page celebrates. It steers the writer, the templates and the
// banner on the page. Christmas is the default and what old pages assume.

export const OCCASIONS = ['christmas', 'newyear', 'birthday', 'valentine', 'thanks', 'congrats', 'justbecause'] as const;
export type Occasion = (typeof OCCASIONS)[number];

export interface OccasionMeta {
  id: Occasion;
  label: string;
  /** Short greeting for banners and templates. */
  greeting: string;
  /** What visitors are asked to leave in the guestbook. */
  wish: string;
  /** A banner line over the page, {Name} is filled in. */
  banner: string;
  /** One line for the writer. */
  prompt: string;
}

export const OCCASION_META: Record<Occasion, OccasionMeta> = {
  christmas: {
    id: 'christmas',
    label: 'Christmas',
    greeting: 'Merry Christmas',
    wish: 'Christmas wish',
    banner: 'Merry Christmas, {Name}!',
    prompt: 'It is a Christmas present. Lean into the festive season: lights, snow, mince pies and the holidays.',
  },
  newyear: {
    id: 'newyear',
    label: 'New Year',
    greeting: 'Happy New Year',
    wish: 'New Year wish',
    banner: 'Happy New Year, {Name}!',
    prompt: 'It celebrates the New Year: countdowns, fireworks, resolutions they will never keep and a fresh start.',
  },
  birthday: {
    id: 'birthday',
    label: 'Birthday',
    greeting: 'Happy birthday',
    wish: 'birthday wish',
    banner: 'Happy birthday, {Name}!',
    prompt: 'It is a birthday present. Mention cake, candles and another trip around the sun. Keep any winter touches light.',
  },
  valentine: {
    id: 'valentine',
    label: "Valentine's",
    greeting: "Happy Valentine's",
    wish: 'love note',
    banner: "Happy Valentine's, {Name}!",
    prompt: "It is a Valentine's gift. Sweet and a little soppy, hearts and roses, never crude.",
  },
  thanks: {
    id: 'thanks',
    label: 'Thank you',
    greeting: 'Thank you',
    wish: 'thank you',
    banner: 'Thank you, {Name}!',
    prompt: 'It is a thank you. Celebrate what they did for the giver and why they are appreciated.',
  },
  congrats: {
    id: 'congrats',
    label: 'Congrats',
    greeting: 'Congratulations',
    wish: 'note of congrats',
    banner: 'Congratulations, {Name}!',
    prompt: 'It celebrates an achievement: a new job, a graduation, a finish line. Proud and over the top.',
  },
  justbecause: {
    id: 'justbecause',
    label: 'Just because',
    greeting: 'Thinking of you',
    wish: 'kind word',
    banner: 'This one is for you, {Name}!',
    prompt: 'It is a gift for no reason at all. Warm, light and cheerful.',
  },
};

export const occasionOf = (o: string | undefined | null): Occasion => (o && (OCCASIONS as readonly string[]).includes(o) ? (o as Occasion) : 'christmas');
