// The 18 page palettes (three per neighborhood). Each one sets the CSS
// variables used by .y2k and picks a tiled background, drawn here as tiny
// SVGs so every pixel is our own.

import type { CSSProperties } from 'react';
import { HOOD_META, type Hood } from '../../shared/hoods.ts';

type Motif = 'flakes' | 'stars' | 'bricks' | 'grid' | 'checks' | 'dots' | 'stripes' | 'hearth' | 'waves';

interface Palette {
  bg: string;
  motif: Motif;
  /** Motif colour, usually a touch lighter than bg */
  fg: string;
  panel: string;
  panelInk: string;
  ink: string;
  head: string;
  link: string;
  visited: string;
  accent: string;
  border: string;
}

export const PALETTES: Record<string, Palette> = {
  // Fireplace
  ember: { bg: '#2a0d06', motif: 'hearth', fg: '#4a1a0c', panel: '#fff3dc', panelInk: '#2a1208', ink: '#ffe6c2', head: '#ffb347', link: '#b3261e', visited: '#7a3b10', accent: '#ff6b2c', border: '#c47a3a' },
  cocoa: { bg: '#3b2418', motif: 'dots', fg: '#4e3122', panel: '#fdf1e2', panelInk: '#3b2418', ink: '#f8e5cf', head: '#f4c27a', link: '#8a2c0f', visited: '#5c3317', accent: '#e9a15b', border: '#a8774f' },
  hearth: { bg: '#4a0f14', motif: 'checks', fg: '#5b161c', panel: '#fff8ec', panelInk: '#33090c', ink: '#ffe9d6', head: '#ffd36b', link: '#0b5d1e', visited: '#5a2a00', accent: '#ff5e5e', border: '#d39b52' },
  // Snowfield
  frost: { bg: '#0f2a4a', motif: 'flakes', fg: '#2a4f7a', panel: '#f4fbff', panelInk: '#0c2340', ink: '#e8f4ff', head: '#ffffff', link: '#0b4fd8', visited: '#5a3e9c', accent: '#9fdcff', border: '#7fa9cf' },
  glacier: { bg: '#d9eefa', motif: 'flakes', fg: '#bfe0f3', panel: '#ffffff', panelInk: '#0d2b45', ink: '#0d2b45', head: '#0a5aa8', link: '#0645ad', visited: '#5c2d91', accent: '#3fa7e0', border: '#6aa3c8' },
  dusk: { bg: '#2a2550', motif: 'stars', fg: '#4a4580', panel: '#f6f3ff', panelInk: '#1f1b3d', ink: '#ece8ff', head: '#ffd9a8', link: '#3a2bd1', visited: '#7a2e8a', accent: '#ff9fb5', border: '#8f88c7' },
  // Tinsel Strip
  disco: { bg: '#14002b', motif: 'stars', fg: '#ff4fd8', panel: '#fffde8', panelInk: '#1c0033', ink: '#fff0ff', head: '#ffe14f', link: '#c4009c', visited: '#6b00b3', accent: '#ff4fd8', border: '#ff4fd8' },
  neon: { bg: '#000000', motif: 'grid', fg: '#003b2a', panel: '#000000', panelInk: '#39ff14', ink: '#e7ffe0', head: '#39ff14', link: '#00e5ff', visited: '#ff00ff', accent: '#ff00ff', border: '#39ff14' },
  candy: { bg: '#ffd6ec', motif: 'stripes', fg: '#ffbfe0', panel: '#ffffff', panelInk: '#5a0036', ink: '#5a0036', head: '#e6007e', link: '#0050d0', visited: '#7a00a8', accent: '#00b3a4', border: '#ff7ac0' },
  // Gingerbread Lane
  icing: { bg: '#8a4b23', motif: 'dots', fg: '#a35d2f', panel: '#fffaf2', panelInk: '#4a250e', ink: '#fff2e0', head: '#ffffff', link: '#c2185b', visited: '#7b3f00', accent: '#ff8fb8', border: '#f5d6b0' },
  caramel: { bg: '#c9822f', motif: 'checks', fg: '#d59244', panel: '#fff7e6', panelInk: '#4a2a08', ink: '#2e1803', head: '#5a1e00', link: '#0047ab', visited: '#6b2b00', accent: '#7b1e00', border: '#8a5a1e' },
  peppermint: { bg: '#ffffff', motif: 'stripes', fg: '#ffe0e3', panel: '#fff5f6', panelInk: '#5c0a12', ink: '#5c0a12', head: '#d7192b', link: '#0b6b2a', visited: '#7a0a3a', accent: '#d7192b', border: '#e8737e' },
  // Workshop
  terminal: { bg: '#020a02', motif: 'grid', fg: '#0b2a0b', panel: '#001400', panelInk: '#7dff7d', ink: '#7dff7d', head: '#b6ff4a', link: '#4affff', visited: '#ffa64a', accent: '#b6ff4a', border: '#2f8f2f' },
  blueprint: { bg: '#0b3d91', motif: 'grid', fg: '#2a5db0', panel: '#e9f1ff', panelInk: '#08214f', ink: '#e6efff', head: '#ffffff', link: '#0a3fbf', visited: '#5b2a9a', accent: '#ffd23f', border: '#9cb8e8' },
  solder: { bg: '#1c1c1c', motif: 'bricks', fg: '#2a2a2a', panel: '#d4d0c8', panelInk: '#111111', ink: '#f0e6d2', head: '#ff9a1f', link: '#0000ee', visited: '#551a8b', accent: '#ff9a1f', border: '#808080' },
  // Northern Lights
  borealis: { bg: '#04161f', motif: 'waves', fg: '#0b3b3a', panel: '#effff9', panelInk: '#05282b', ink: '#dffff4', head: '#6fffc9', link: '#00796b', visited: '#5e35b1', accent: '#7cf5ff', border: '#3fbf9f' },
  violet: { bg: '#1a0b2e', motif: 'stars', fg: '#3a1f63', panel: '#f8f2ff', panelInk: '#22103d', ink: '#f1e6ff', head: '#d6a8ff', link: '#6a1b9a', visited: '#ad1457', accent: '#ff9ff3', border: '#9d7ad6' },
  midnight: { bg: '#050816', motif: 'stars', fg: '#1d2a5a', panel: '#f2f5ff', panelInk: '#0b1230', ink: '#e8ecff', head: '#ffe08a', link: '#1a3fbf', visited: '#6b2bb3', accent: '#8ab4ff', border: '#5a6fb3' },
};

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
    case 'waves':
      return s(`<path d='M0 20 Q10 10 20 20 T40 20' stroke='${fg}' stroke-width='3' fill='none'/><path d='M0 36 Q10 28 20 36 T40 36' stroke='${fg}' stroke-width='2' fill='none' opacity='.6'/>`);
  }
}

export function paletteOf(name: string, hood?: Hood): Palette {
  return PALETTES[name] ?? PALETTES[hood ? HOOD_META[hood].palettes[0] : 'frost'];
}

/** CSS variables for a .y2k page. */
export function paletteStyle(name: string, hood?: Hood): CSSProperties {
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
export function swatch(name: string): [string, string, string] {
  const p = paletteOf(name);
  return [p.bg, p.head, p.accent];
}
