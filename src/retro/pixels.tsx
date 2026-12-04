// Original pixel art, drawn as character grids and rendered as crisp SVG.
// Stamps decorate pages; avatars show who's here.

import type { Avatar, Stamp } from '../../shared/hoods.ts';

const INK: Record<string, string> = {
  k: '#1b1b1f',
  w: '#fafafa',
  W: '#cfd8e3',
  o: '#ff9a1f',
  r: '#e23a3a',
  R: '#ff7b7b',
  g: '#1f9d55',
  G: '#5fd68a',
  y: '#ffd23f',
  b: '#6b3f1d',
  n: '#b7793f',
  B: '#2f6fdf',
  e: '#9ad7ff',
  s: '#f6c9a0',
  p: '#ff8fb8',
  c: '#b8bcc4',
  l: '#4a2a12',
  v: '#8b5cf6',
};

const STAMP_ART: Record<Stamp, string[]> = {
  cat: [
    'k..........k',
    'kk........kk',
    'kpk......kpk',
    'kkkkkkkkkkkk',
    'kkkkkkkkkkkk',
    'kkGGkkkkGGkk',
    'kkGkkkkkGkkk',
    'kkkkkkkkkkkk',
    'wkkkkppkkkkw',
    'kwkkkkkkkkwk',
    '.kkkkkkkkkk.',
    '..kkkkkkkk..',
  ],
  wreath: [
    '....gggg....',
    '..ggGgggGg..',
    '.gGgg..ggGg.',
    '.gg......gg.',
    'gGg......gGg',
    'gg........gg',
    'gg........gg',
    'gGg......gGg',
    '.gg..rr..gg.',
    '.gGgrRRrgGg.',
    '..ggrrrrgg..',
    '....r..r....',
  ],
  football: [
    '....kkkk....',
    '..kkwwwwkk..',
    '.kwwwkkwwwk.',
    '.kwwkkkkwwk.',
    'kwwwkkkkwwwk',
    'kkwwwkkwwwkk',
    'kkkwwwwwwkkk',
    'kwwwkwwkwwwk',
    '.kwkkwwkkwk.',
    '.kwwkwwkwwk.',
    '..kkwwwwkk..',
    '....kkkk....',
  ],
  snowman: [
    '....kkkk....',
    '....kkkk....',
    '..kkkkkkkk..',
    '...wwwwww...',
    '...wkwwkw...',
    '...wwwoow...',
    '....wwww....',
    '..rrrrrrrr..',
    '..wwwwwwrr..',
    '.wwwwkwwwww.',
    '.wwwwwwwwww.',
    '.wwwwkwwwww.',
    '..wwwwwwww..',
  ],
  tree: [
    '.....y.....',
    '....yyy....',
    '.....g.....',
    '....ggg....',
    '...ggrgg...',
    '..ggggggg..',
    '...gggyg...',
    '..gBggggg..',
    '.ggggggrgg.',
    'gggyggggggg',
    '....bbb....',
    '....bbb....',
  ],
  gift: [
    '..y.....y..',
    '...y...y...',
    '....yyy....',
    'rrrrryrrrrr',
    'rrrrryrrrrr',
    'yyyyyyyyyyy',
    'RrrrryrrrrR',
    'rrrrryrrrrr',
    'rrrrryrrrrr',
    'rrrrryrrrrr',
    'rrrrryrrrrr',
  ],
  star: [
    '.....y.....',
    '.....y.....',
    '....yyy....',
    '....ywy....',
    'yyyyyyyyyyy',
    '.yyyyyyyyy.',
    '..yyyyyyy..',
    '...yyyyy...',
    '...yyyyy...',
    '..yyy.yyy..',
    '..yy...yy..',
    '.yy.....yy.',
  ],
  cocoa: [
    '..w.w......',
    '...w.w.....',
    '..w.w......',
    'rrrrrrrr...',
    'rllllllr...',
    'rwwwwwwrrr.',
    'rwwwwwwr.r.',
    'rwrwwrwr.r.',
    'rwwwwwwrrr.',
    'rwwwwwwr...',
    '.rrrrrr....',
  ],
};

const AVATAR_ART: Record<Avatar, string[]> = {
  penguin: [
    '..kkkkkk..',
    '.kkkkkkkk.',
    'kkwwkkwwkk',
    'kkwkwwkwkk',
    'kwwwwwwwwk',
    'kwwwooowwk',
    'kwwwwowwwk',
    '.kwwwwwwk.',
    '..kwwwwk..',
    '..oo..oo..',
  ],
  elf: [
    '.....gggw.',
    '....gggg..',
    '...ggggg..',
    '..rrrrrr..',
    's.ssssss.s',
    'sssksskss.',
    '.ssssssss.',
    '.ssRsssRs.',
    '..sswwss..',
    '...ssss...',
  ],
  deer: [
    'b.b....b.b',
    '.bb....bb.',
    '..bnnnnb..',
    '.nnnnnnnn.',
    '.nnknnknn.',
    '.nnnnnnnn.',
    '..nwwwwn..',
    '..nwwwwn..',
    '...wrrw...',
    '....rr....',
  ],
  cat: [
    'o........o',
    'oo......oo',
    'oooooooooo',
    'oowooowooo',
    'ookoooooko',
    'oooooooooo',
    'wooopppoow',
    'oowoooowoo',
    '.oooooooo.',
    '..oooooo..',
  ],
  robot: [
    '....rr....',
    '....cc....',
    '.cccccccc.',
    'cccccccccc',
    'cceeccceec',
    'cceeccceec',
    'cccccccccc',
    'cckkkkkkcc',
    'cccccccccc',
    '.cccccccc.',
  ],
  owl: [
    'n........n',
    'nn......nn',
    'nnnnnnnnnn',
    'nwwwnnwwwn',
    'nwkwnnwkwn',
    'nwwwnnwwwn',
    'nnnnoonnnn',
    'nnWnnnnWnn',
    '.nnWnnWnn.',
    '..nnnnnn..',
  ],
  ginger: [
    '...nnnn...',
    '..nnnnnn..',
    '..nknnkn..',
    '..nnwwnn..',
    'nnnnnnnnnn',
    'n.nnRnnn.n',
    '..nnnnnn..',
    '..nnRnnn..',
    '..nn..nn..',
    '.nnn..nnn.',
  ],
  bear: [
    'bb......bb',
    'bnb....bnb',
    'bbbbbbbbbb',
    'bbbbbbbbbb',
    'bbkbbbbkbb',
    'bbbnnnnbbb',
    'bbnnkknnbb',
    'bbbnnnnbbb',
    '.bbbbbbbb.',
    '..bbbbbb..',
  ],
};

export const AVATAR_LABEL: Record<Avatar, string> = {
  penguin: 'Penguin',
  elf: 'Elf',
  deer: 'Reindeer',
  cat: 'Cat',
  robot: 'Robot',
  owl: 'Owl',
  ginger: 'Gingerbread',
  bear: 'Bear',
};

export const STAMP_LABEL: Record<Stamp, string> = {
  cat: 'Cat',
  wreath: 'Wreath',
  football: 'Football',
  snowman: 'Snowman',
  tree: 'Tree',
  gift: 'Gift',
  star: 'Star',
  cocoa: 'Cocoa',
};

function Pixels({ grid, size, label, className }: { grid: string[]; size: number; label?: string; className?: string }) {
  const w = Math.max(...grid.map((r) => r.length));
  const h = grid.length;
  const rects: React.ReactElement[] = [];
  grid.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      let run = 1;
      while (row[x + run] === ch) run++;
      if (ch !== '.' && INK[ch]) rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={run} height={1} fill={INK[ch]} />);
      x += run;
    }
  });
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      width={size}
      height={(size * h) / w}
      shapeRendering="crispEdges"
      className={className}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {rects}
    </svg>
  );
}

export function StampArt({ stamp, size = 48, className }: { stamp: Stamp; size?: number; className?: string }) {
  return <Pixels grid={STAMP_ART[stamp]} size={size} label={STAMP_LABEL[stamp]} className={className} />;
}

export function AvatarArt({ avatar, size = 28, className, label }: { avatar: Avatar; size?: number; className?: string; label?: string }) {
  return <Pixels grid={AVATAR_ART[avatar] ?? AVATAR_ART.penguin} size={size} label={label} className={className} />;
}

/** The little "Under Construction" worker sign, original art. */
export function ConstructionSign({ size = 64 }: { size?: number }) {
  return (
    <Pixels
      size={size}
      grid={[
        '......kk......',
        '.....kyyk.....',
        '....kyyyyk....',
        '...kyykkyyk...',
        '..kyyykkyyyk..',
        '.kyyyykkyyyyk.',
        'kyyyyykkyyyyyk',
        'kyyyyyyyyyyyyk',
        'kyyyyyykkyyyyk',
        '.kkkkkkkkkkkk.',
        '...kk....kk...',
        '...kk....kk...',
      ]}
    />
  );
}
