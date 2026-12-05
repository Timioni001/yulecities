// The 18 page palettes (three per neighborhood). Each one sets the CSS
// variables used by .y2k and picks a tiled background, drawn here as tiny
// SVGs so every pixel is our own.

import type { CSSProperties } from 'react';
import { HOOD_META, type Hood } from '../../shared/hoods.ts';

import { PALETTES, type Palette, type PaletteMotif } from '../../shared/palettes.ts';
import type { Design, Motif as DesignMotif } from '../../shared/design.ts';

export { PALETTES };
type Motif = PaletteMotif | DesignMotif;

function svgUrl(svg: string): string {
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

function tile(m: Motif, fg: string): string {
  const s = (inner: string, size = 40) => svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}' shape-rendering='crispEdges'>${inner}</svg>`);
  switch (m) {
    case 'flakes':
      return s(
        `<g fill='${fg}'><rect x='9' y='5' width='2' height='10'/><rect x='5' y='9' width='10' height='2'/><rect x='6' y='6' width='2' height='2'/><rect x='12' y='6' width='2' height='2'/><rect x='6' y='12' width='2' height='2'/><rect x='12' y='12' width='2' height='2'/><rect x='29' y='27' width='2' height='6'/><rect x='27' y='29' width='6' height='2'/></g>`,
      );
    case 'stars':
      return s(
        `<g fill='${fg}'><rect x='8' y='6' width='2' height='6'/><rect x='6' y='8' width='6' height='2'/><rect x='28' y='24' width='2' height='2'/><rect x='20' y='34' width='1' height='1'/><rect x='34' y='12' width='1' height='1'/><rect x='14' y='26' width='1' height='1'/></g>`,
      );
    case 'bricks':
      return s(`<g fill='${fg}'><rect width='40' height='2' y='9'/><rect width='40' height='2' y='29'/><rect x='10' width='2' height='10'/><rect x='30' y='11' width='2' height='18'/><rect x='10' y='31' width='2' height='9'/></g>`);
    case 'grid':
      return s(`<g fill='${fg}'><rect width='40' height='1'/><rect width='1' height='40'/><rect y='20' width='40' height='1' opacity='.5'/><rect x='20' width='1' height='40' opacity='.5'/></g>`);
    case 'checks':
      return s(`<g fill='${fg}'><rect width='20' height='20'/><rect x='20' y='20' width='20' height='20'/></g>`);
    case 'dots':
      return s(`<g fill='${fg}'><rect x='8' y='8' width='4' height='4'/><rect x='28' y='28' width='4' height='4'/><rect x='28' y='8' width='2' height='2'/><rect x='8' y='28' width='2' height='2'/></g>`);
    case 'stripes':
      return s(`<g fill='${fg}'><polygon points='0,0 10,0 40,30 40,40 30,40 0,10'/><polygon points='30,0 40,0 40,10'/><polygon points='0,30 10,40 0,40'/></g>`);
    case 'hearth':
      return s(`<g fill='${fg}'><rect width='40' height='2' y='18'/><rect width='40' height='2' y='38'/><rect x='18' width='2' height='18'/><rect x='38' y='20' width='2' height='18'/><rect x='6' y='6' width='2' height='2' fill='#ff8a3d' opacity='.5'/></g>`);
    case 'hearts':
      return s(`<g fill='${fg}'><rect x='6' y='6' width='3' height='2'/><rect x='11' y='6' width='3' height='2'/><rect x='5' y='8' width='10' height='3'/><rect x='7' y='11' width='6' height='2'/><rect x='9' y='13' width='2' height='2'/><rect x='27' y='27' width='2' height='2'/><rect x='31' y='27' width='2' height='2'/><rect x='27' y='29' width='6' height='2'/><rect x='29' y='31' width='2' height='2'/></g>`);
    case 'notes':
      return s(`<g fill='${fg}'><rect x='10' y='4' width='2' height='12'/><rect x='12' y='4' width='5' height='2'/><rect x='7' y='14' width='4' height='4'/><rect x='30' y='22' width='2' height='10'/><rect x='27' y='30' width='4' height='4'/></g>`);
    case 'plain':
      return 'none';
    case 'waves':
      return s(`<path d='M0 20 Q10 10 20 20 T40 20' stroke='${fg}' stroke-width='3' fill='none'/><path d='M0 36 Q10 28 20 36 T40 36' stroke='${fg}' stroke-width='2' fill='none' opacity='.6'/>`);
  }
}

export function paletteOf(name: string, hood?: Hood): Palette {
  return PALETTES[name] ?? PALETTES[hood ? HOOD_META[hood].palettes[0] : 'frost'];
}

const HEAD_FONT: Record<Design['headFont'], string> = {
  times: '"Times New Roman", Times, serif',
  comic: '"Comic Sans MS", "Comic Neue", cursive',
  impact: 'Impact, "Arial Black", "Archivo Variable", sans-serif',
  courier: '"Courier New", Courier, monospace',
  pixel: '"VT323", "Courier New", monospace',
  script: 'Pacifico, "Brush Script MT", cursive',
  georgia: 'Georgia, "Times New Roman", serif',
};
const BODY_FONT: Record<Design['bodyFont'], string> = {
  times: '"Times New Roman", Times, serif',
  verdana: 'Verdana, Geneva, "Geist Variable", sans-serif',
  comic: '"Comic Sans MS", "Comic Neue", cursive',
  courier: '"Courier New", Courier, monospace',
  georgia: 'Georgia, "Times New Roman", serif',
};

/** CSS variables for a page the writer designed. */
export function designStyle(d: Design): CSSProperties {
  const c = d.colors;
  return {
    '--y-bg': c.bg,
    '--y-tile': tile(d.motif, c.pattern),
    '--y-panel': c.panel,
    '--y-panel-ink': c.panelInk,
    '--y-ink': c.ink,
    '--y-head': c.head,
    '--y-link': c.link,
    '--y-visited': c.link,
    '--y-accent': c.accent,
    '--y-border': c.border,
    '--y-head-font': HEAD_FONT[d.headFont],
    '--y-body-font': BODY_FONT[d.bodyFont],
  } as CSSProperties;
}

/** CSS variables for a .y2k page. A "custom" palette uses the page's own design. */
export function paletteStyle(name: string, hood?: Hood, design?: Design): CSSProperties {
  if (name === 'custom' && design) return designStyle(design);
  const p = paletteOf(name, hood);
  return {
    '--y-bg': p.bg,
    '--y-tile': tile(p.motif, p.fg),
    '--y-panel': p.panel,
    '--y-panel-ink': p.panelInk,
    '--y-ink': p.ink,
    '--y-head': p.head,
    '--y-link': p.link,
    '--y-visited': p.visited,
    '--y-accent': p.accent,
    '--y-border': p.border,
  } as CSSProperties;
}

/** A small swatch pair for pickers and the ring map. */
export function swatch(name: string, design?: Design): [string, string, string] {
  if (name === 'custom' && design) return [design.colors.bg, design.colors.head, design.colors.accent];
  const p = paletteOf(name);
  return [p.bg, p.head, p.accent];
}
