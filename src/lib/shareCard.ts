import { TICKER_BY_SYMBOL } from '../../shared/tickers.ts';
import type { RoomView } from '../../shared/types.ts';
import { fmtPct, ordinal } from './format.ts';

const W = 1200;
const H = 630;

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Draws the results card as a PNG blob. */
export async function renderShareCard(room: RoomView, you: string | null): Promise<Blob> {
  await document.fonts?.ready;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const sans = '"Bricolage Grotesque Variable", system-ui, sans-serif';
  const mono = '"JetBrains Mono Variable", ui-monospace, monospace';

  // Night sky
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#132653');
  g.addColorStop(1, '#070d1f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W, H, 0, W, H, 600);
  glow.addColorStop(0, 'rgba(194,32,58,0.35)');
  glow.addColorStop(1, 'rgba(194,32,58,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  // Snow
  let seed = (room.seed % 2147483646) + 1;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 120; i++) {
    ctx.beginPath();
    ctx.arc(rnd() * W, rnd() * H, rnd() * 2.2 + 0.5, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(230,240,255,${0.15 + rnd() * 0.5})`;
    ctx.fill();
  }

  // Brand
  ctx.fillStyle = '#eef3ff';
  ctx.font = `800 40px ${sans}`;
  ctx.fillText('Sleigh', 60, 82);
  const sw = ctx.measureText('Sleigh ').width;
  ctx.fillStyle = '#ff3b4e';
  ctx.fillText('Street', 60 + sw, 82);
  ctx.fillStyle = '#9fb0d6';
  ctx.font = `500 22px ${sans}`;
  ctx.fillText('Draft the rally. Gift the coal.', 60, 116);

  const standings = room.results?.standings ?? [];
  const byId = (id: string) => room.players.find((p) => p.id === id);
  const mine = standings.find((s) => s.playerId === you);
  const me = you ? byId(you) : undefined;

  // Headline
  ctx.fillStyle = '#ffc94a';
  ctx.font = `700 22px ${sans}`;
  ctx.fillText(mine ? 'MY RESULT' : 'FINAL BELL', 60, 190);
  ctx.fillStyle = '#eef3ff';
  ctx.font = `800 64px ${sans}`;
  const winner = byId(standings[0]?.playerId ?? '');
  const head = mine ? `${ordinal(mine.rank)} of ${standings.length}` : `${winner?.name ?? ''} wins`;
  ctx.fillText(head, 60, 258);
  if (mine) {
    ctx.font = `800 54px ${mono}`;
    ctx.fillStyle = mine.score >= 0 ? '#2fd07a' : '#ff4d5e';
    ctx.fillText(`${mine.score > 0 ? '+' : ''}${mine.score.toLocaleString('en-US')} pts`, 60, 322);
  }

  // Squad
  if (me) {
    let y = 362;
    ctx.font = `700 18px ${sans}`;
    ctx.fillStyle = '#61729a';
    ctx.fillText('MY SQUAD', 60, y);
    y += 16;
    for (const sym of me.picks) {
      const t = TICKER_BY_SYMBOL[sym];
      const change = ((room.prices[sym] ?? 100) / 100 - 1) * 100;
      rr(ctx, 60, y, 470, 32, 10);
      ctx.fillStyle = sym === me.captain ? 'rgba(255,201,74,0.16)' : 'rgba(255,255,255,0.05)';
      ctx.fill();
      ctx.font = `700 20px ${mono}`;
      ctx.fillStyle = '#eef3ff';
      ctx.fillText(`${t.emoji} $${sym}`, 74, y + 24);
      ctx.font = `500 17px ${sans}`;
      ctx.fillStyle = '#9fb0d6';
      ctx.fillText(sym === me.captain ? `${t.name} · captain` : t.name, 210, y + 23);
      ctx.font = `700 19px ${mono}`;
      ctx.fillStyle = change >= 0 ? '#2fd07a' : '#ff4d5e';
      const txt = fmtPct(change);
      ctx.fillText(txt, 515 - ctx.measureText(txt).width, y + 24);
      y += 38;
    }
  }

  // Podium
  const px = 640;
  rr(ctx, px, 150, 500, 330, 24);
  ctx.fillStyle = 'rgba(15,26,53,0.75)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.1)';
  ctx.stroke();
  ctx.font = `700 18px ${sans}`;
  ctx.fillStyle = '#61729a';
  ctx.fillText('PODIUM', px + 28, 190);
  const medals = ['#ffc94a', '#cfd8e8', '#e0a77a'];
  standings.slice(0, 3).forEach((s, i) => {
    const p = byId(s.playerId);
    const y = 230 + i * 78;
    ctx.beginPath();
    ctx.arc(px + 52, y + 20, 24, 0, Math.PI * 2);
    ctx.fillStyle = medals[i];
    ctx.fill();
    ctx.fillStyle = '#070d1f';
    ctx.font = `800 22px ${mono}`;
    ctx.fillText(String(i + 1), px + 45, y + 28);
    ctx.font = `700 28px ${sans}`;
    ctx.fillStyle = '#eef3ff';
    const label = p?.kind === 'krampus' ? 'The Krampus' : `${p?.avatar ?? ''} ${p?.name ?? ''}`;
    ctx.fillText(label.slice(0, 20), px + 92, y + 30);
    ctx.font = `700 24px ${mono}`;
    ctx.fillStyle = s.score >= 0 ? '#2fd07a' : '#ff4d5e';
    const sc = `${s.score > 0 ? '+' : ''}${s.score.toLocaleString('en-US')}`;
    ctx.fillText(sc, px + 470 - ctx.measureText(sc).width, y + 30);
  });

  // Footer
  ctx.font = `600 22px ${mono}`;
  ctx.fillStyle = '#8fd3ff';
  ctx.fillText(`Room ${room.code}`, px, 540);
  ctx.fillStyle = '#9fb0d6';
  ctx.font = `600 22px ${sans}`;
  const tag = '#NetlifyUnwrapped';
  ctx.fillText(tag, W - 60 - ctx.measureText(tag).width, 540);
  ctx.font = `500 16px ${sans}`;
  ctx.fillStyle = '#61729a';
  ctx.fillText('Fictional stocks on a simulated market. Built on Netlify Server.', 60, 610);

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('no image'))), 'image/png'));
}

export function shareText(room: RoomView, you: string | null): string {
  const s = room.results?.standings.find((x) => x.playerId === you);
  const line = s
    ? `I finished ${ordinal(s.rank)} of ${room.results!.standings.length} on Sleigh Street with ${s.score > 0 ? '+' : ''}${s.score} pts.`
    : 'Just watched a wild match on Sleigh Street.';
  return `${line} Draft the rally. Gift the coal. #NetlifyUnwrapped @Netlify`;
}
