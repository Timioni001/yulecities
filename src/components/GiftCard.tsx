// A printable gift card: the page's colours, who it is for, and a QR code
// that opens the gift link. Drawn on a canvas so it saves as one picture.
import { Download, Share2 } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { OCCASION_META, occasionOf, type Occasion } from '../../shared/occasions.ts';
import { copy } from '../lib/copy.ts';
import { swatch } from '../retro/palettes.ts';
import { Button } from './ui/button.tsx';
import { Sheet } from './ui/sheet.tsx';

const W = 900;
const H = 1200;

export interface GiftCardInfo {
  slug: string;
  name: string;
  from: string;
  palette: string;
  occasion?: Occasion;
  url: string;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Shrinks the font until the text fits the width. */
function fitText(ctx: CanvasRenderingContext2D, text: string, font: (px: number) => string, start: number, max: number) {
  let px = start;
  ctx.font = font(px);
  while (px > 18 && ctx.measureText(text).width > max) {
    px -= 2;
    ctx.font = font(px);
  }
}

export async function drawGiftCard(canvas: HTMLCanvasElement, info: GiftCardInfo): Promise<void> {
  const [bg, head, accent] = swatch(info.palette);
  const om = OCCASION_META[occasionOf(info.occasion)];
  await Promise.all([document.fonts.load('64px Pacifico'), document.fonts.load('600 40px "Outfit Variable", sans-serif'), document.fonts.load('28px VT323')]).catch(() => {});
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Background: the page colour with a soft dotted snow pattern.
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgb(255 255 255 / 0.12)';
  for (let y = 30; y < H; y += 60) for (let x = (y / 60) % 2 ? 30 : 60, i = 0; x < W; x += 60, i++) ctx.fillRect(x, y, 6, 6);

  // Ribbon across and down, like a wrapped box.
  ctx.fillStyle = accent;
  ctx.fillRect(W / 2 - 34, 0, 68, H);
  ctx.fillRect(0, 300, W, 68);

  // The white card in the middle.
  ctx.save();
  ctx.shadowColor = 'rgb(0 0 0 / 0.35)';
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 18;
  roundRect(ctx, 90, 140, W - 180, H - 260, 36);
  ctx.fillStyle = '#fffdf7';
  ctx.fill();
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.fillStyle = head;
  fitText(ctx, om.greeting, (px) => `${px}px Pacifico`, 78, W - 280);
  ctx.fillText(om.greeting, W / 2, 270);

  ctx.fillStyle = '#18181b';
  fitText(ctx, copy.card.forYou(info.name), (px) => `600 ${px}px "Outfit Variable", sans-serif`, 54, W - 280);
  ctx.fillText(copy.card.forYou(info.name), W / 2, 350);

  // QR code on a white tile.
  const qr = document.createElement('canvas');
  await QRCode.toCanvas(qr, info.url, { margin: 1, width: 480, errorCorrectionLevel: 'M', color: { dark: '#18181b', light: '#ffffff' } });
  roundRect(ctx, W / 2 - 270, 395, 540, 540, 28);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = accent;
  ctx.stroke();
  ctx.drawImage(qr, W / 2 - 240, 425, 480, 480);

  ctx.fillStyle = '#18181b';
  ctx.font = '600 34px "Outfit Variable", sans-serif';
  ctx.fillText(copy.card.scan, W / 2, 990);
  if (info.from) {
    ctx.fillStyle = '#52525b';
    fitText(ctx, copy.card.from(info.from), (px) => `${px}px "Outfit Variable", sans-serif`, 28, W - 280);
    ctx.fillText(copy.card.from(info.from), W / 2, 1034);
  }

  // Footer: the public address in the 1999 face.
  ctx.fillStyle = '#ffffff';
  ctx.font = '34px VT323, monospace';
  ctx.fillText(`${location.host}/~${info.slug}`, W / 2, H - 50);
}

export function GiftCardSheet({ info, open, onOpenChange }: { info: GiftCardInfo | null; open: boolean; onOpenChange: (v: boolean) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!open || !info) return;
    setReady(false);
    // Wait a frame so the sheet has mounted the canvas.
    const id = requestAnimationFrame(() => {
      if (ref.current) void drawGiftCard(ref.current, info).then(() => setReady(true));
    });
    return () => cancelAnimationFrame(id);
  }, [open, info]);

  const blob = () => new Promise<Blob | null>((r) => ref.current?.toBlob(r, 'image/png') ?? r(null));
  const fileName = info ? `gift-card-${info.slug}.png` : 'gift-card.png';

  const download = async () => {
    const b = await blob();
    if (!b) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b);
    a.download = fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  const share = async () => {
    const b = await blob();
    if (!b || !info) return;
    const file = new File([b], fileName, { type: 'image/png' });
    try {
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: copy.card.forYou(info.name) });
      else await download();
    } catch {
      // closed the share sheet
    }
  };

  const canShareFiles = typeof navigator !== 'undefined' && 'canShare' in navigator;

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={copy.card.title} description={copy.card.lede}>
      <div className="mx-auto w-full max-w-[300px] overflow-hidden rounded-[16px] ring-1 ring-line">
        <canvas ref={ref} width={W} height={H} className="block h-auto w-full" aria-label={info ? `${copy.card.title}: ${copy.card.forYou(info.name)}` : copy.card.title} role="img" />
      </div>
      <div className="mt-5 flex gap-2">
        <Button variant="primary" size="lg" className="flex-1" onClick={() => void download().catch(() => toast.error(copy.errors.network))} disabled={!ready}>
          <Download />
          {copy.card.download}
        </Button>
        {canShareFiles ? (
          <Button size="lg" className="flex-1" onClick={() => void share()} disabled={!ready}>
            <Share2 />
            {copy.card.share}
          </Button>
        ) : null}
      </div>
    </Sheet>
  );
}
