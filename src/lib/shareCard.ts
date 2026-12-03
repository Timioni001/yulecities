import { TICKER_BY_SYMBOL } from '../../shared/tickers.ts';
import type { RoomView } from '../../shared/types.ts';
import { copy } from './copy.ts';
import { fmtPct, fmtPts, ordinal } from './format.ts';

const W = 1200;
const H = 630;

const C = {
  bg: '#0a0a0a',
  stage: '#050505',
  surface: '#141416',
  surface2: '#1c1c1f',
  line: 'rgba(255,255,255,0.08)',
  fg: '#ffffff',
  muted: '#8e8e93',
  faint: '#5c5c63',
  bull: '#16c784',
  bear: '#ea3943',
  gold: '#f5c451',
};

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

const tone = (n: number) => (n > 0 ? C.bull : n < 0 ? C.bear : C.muted);

/** Draws the results card as a PNG blob. */
export async function renderShareCard(room: RoomView, you: string | null): Promise<Blob> {
  await document.fonts?.ready;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const sans = '"Geist Variable", system-ui, sans-serif';
  const mono = '"Geist Mono Variable", ui-monospace, monospace';
  const display = '"Archivo Variable", "Geist Variable", sans-serif';

  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);
  // Dot grid, fading down
  for (let y = 11; y < 300; y += 22) {
    for (let x = 11; x < W; x += 22) {
      ctx.fillStyle = `rgba(255,255,255,${0.07 * (1 - y / 300)})`;
      ctx.fillRect(x, y, 1.5, 1.5);
    }
  }

  // Brand: white tile mark plus wordmark
  rr(ctx, 60, 48, 44, 44, 11);
  ctx.fillStyle = C.fg;
  ctx.fill();
  ctx.strokeStyle = C.bg;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(68, 74);
  ctx.lineTo(76, 66);
  ctx.lineTo(82, 70);
  ctx.lineTo(94, 60);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(67, 83);
  ctx.lineTo(91, 83);
  ctx.quadraticCurveTo(97, 83, 97, 77);
  ctx.stroke();
  ctx.fillStyle = C.fg;
  ctx.font = `800 28px ${display}`;
  ctx.fillText('SLEIGH STREET', 120, 80);
  ctx.fillStyle = C.muted;
  ctx.font = `500 20px ${sans}`;
  const tag = copy.brand.tagline;
  ctx.fillText(tag, W - 60 - ctx.measureText(tag).width, 78);

  const standings = room.results?.standings ?? [];
  const byId = (id: string) => room.players.find((p) => p.id === id);
  const mine = standings.find((s) => s.playerId === you);
  const me = you ? byId(you) : undefined;

  // Headline
  ctx.fillStyle = C.muted;
  ctx.font = `600 16px ${sans}`;
  ctx.fillText(mine ? 'MY RESULT' : 'FINAL BELL', 60, 170);
  const winner = byId(standings[0]?.playerId ?? '');
  const head = mine ? `${ordinal(mine.rank)} of ${standings.length}` : `${winner?.name ?? ''} wins`;
  ctx.fillStyle = mine?.rank === 1 ? C.gold : C.fg;
  ctx.font = `800 72px ${display}`;
  ctx.fillText(head.toUpperCase(), 56, 240);
  if (mine) {
    ctx.font = `600 48px ${mono}`;
    ctx.fillStyle = tone(mine.score);
    ctx.fillText(`${fmtPts(mine.score)} pts`, 60, 300);
  }

  // Squad
  if (me) {
    let y = 340;
    for (const sym of me.picks) {
      const t = TICKER_BY_SYMBOL[sym];
      const change = ((room.prices[sym] ?? 100) / 100 - 1) * 100;
      const cap = sym === me.captain;
      rr(ctx, 60, y, 480, 40, 10);
      ctx.fillStyle = cap ? 'rgba(245,196,81,0.10)' : C.surface;
      ctx.fill();
      if (cap) {
        ctx.strokeStyle = 'rgba(245,196,81,0.55)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.font = `600 19px ${mono}`;
      ctx.fillStyle = C.fg;
      ctx.fillText(sym, 76, y + 27);
      ctx.font = `500 16px ${sans}`;
      ctx.fillStyle = C.muted;
      ctx.fillText(t.name, 160, y + 26);
      if (cap) {
        const cx = 160 + ctx.measureText(t.name).width + 20;
        ctx.beginPath();
        ctx.arc(cx, y + 20, 11, 0, Math.PI * 2);
        ctx.fillStyle = C.gold;
        ctx.fill();
        ctx.fillStyle = '#000';
        ctx.font = `800 13px ${sans}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('C', cx, y + 20.5);
        ctx.textAlign = 'start';
        ctx.textBaseline = 'alphabetic';
      }
      ctx.font = `600 18px ${mono}`;
      ctx.fillStyle = tone(change);
      const txt = fmtPct(change);
      ctx.fillText(txt, 524 - ctx.measureText(txt).width, y + 27);
      y += 46;
    }
  }

  // Final table
  const px = 640;
  rr(ctx, px, 140, 500, 360, 20);
  ctx.fillStyle = C.stage;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.font = `600 16px ${sans}`;
  ctx.fillStyle = C.muted;
  ctx.fillText('FINAL TABLE', px + 28, 182);
  standings.slice(0, 4).forEach((s, i) => {
    const p = byId(s.playerId);
    const y = 206 + i * 70;
    if (i > 0) {
      ctx.fillStyle = C.line;
      ctx.fillRect(px + 28, y - 8, 444, 1);
    }
    ctx.font = `800 30px ${display}`;
    ctx.fillStyle = i === 0 ? C.gold : C.faint;
    ctx.fillText(String(i + 1), px + 30, y + 40);
    ctx.font = `600 26px ${sans}`;
    ctx.fillStyle = s.playerId === you ? C.fg : 'rgba(255,255,255,0.88)';
    const label = p?.kind === 'krampus' ? 'The Krampus' : `${p?.avatar ?? ''} ${p?.name ?? ''}`;
    ctx.fillText(label.slice(0, 20), px + 76, y + 38);
    ctx.font = `600 24px ${mono}`;
    ctx.fillStyle = tone(s.score);
    const sc = fmtPts(s.score);
    ctx.fillText(sc, px + 472 - ctx.measureText(sc).width, y + 38);
  });

  // Footer
  ctx.font = `600 20px ${mono}`;
  ctx.fillStyle = C.fg;
  ctx.fillText(`Room ${room.code}`, px, 545);
  ctx.fillStyle = C.muted;
  ctx.font = `600 20px ${sans}`;
  const hash = '#NetlifyUnwrapped';
  ctx.fillText(hash, W - 60 - ctx.measureText(hash).width, 545);
  ctx.fillStyle = C.line;
  ctx.fillRect(60, 580, W - 120, 1);
  ctx.font = `500 15px ${sans}`;
  ctx.fillStyle = C.faint;
  ctx.fillText(`${copy.brand.disclaimer} Built on Netlify Server.`, 60, 608);

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('no image'))), 'image/png'));
}

export function shareText(room: RoomView, you: string | null): string {
  const s = room.results?.standings.find((x) => x.playerId === you);
  const line = s ? copy.results.shareLine(s.rank, room.results!.standings.length, fmtPts(s.score)) : copy.results.shareWatched;
  return `${line} ${copy.brand.tagline} #NetlifyUnwrapped @Netlify`;
}
