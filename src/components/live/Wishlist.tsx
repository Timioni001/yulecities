// The secret wishlist. The owner adds wishes, friends claim them live, and
// the server keeps who claimed what hidden until the reveal.
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { celebrate } from '../../lib/confetti.ts';
import { copy } from '../../lib/copy.ts';
import { onRoomEvent, room, useRoom } from '../../lib/net.ts';
import { AvatarArt } from '../../retro/pixels.tsx';
import type { PotView, WishView } from '../../../shared/types.ts';
import { CURRENCIES, PAY_NAMES, amountOf, currencyOf, money, payUrl } from '../../../shared/pay.ts';
import QRCode from 'qrcode';
import { useRef } from 'react';

const w = copy.wish;
const WISH_MAX = 12;

function fmt(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function localInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export function Wishlist({ name, owner, slug }: { name: string; owner: boolean; slug?: string }) {
  const list = useRoom((s) => s.wishlist);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [revealAt, setRevealAt] = useState('');
  const [grouping, setGrouping] = useState<string | null>(null);

  useEffect(() => setRevealAt(localInput(list?.revealAt ?? null)), [list?.revealAt]);

  useEffect(
    () =>
      onRoomEvent((m) => {
        if (m.t === 'wished') {
          setBusy(false);
          if (m.ok) setGrouping(null);
          if (!m.ok) toast.error(m.reason ?? copy.errors.network);
        } else if (m.t === 'revealed') {
          toast(w.revealedToast, { icon: '🎁' });
          celebrate();
        }
      }),
    [],
  );

  if (!list) return null;
  const wishes = list.wishes;
  const claimed = wishes.filter((x) => x.claimed).length;

  const act = (op: Parameters<typeof room.wish>[0]) => {
    setBusy(true);
    room.wish(op);
    setTimeout(() => setBusy(false), 3000);
  };

  return (
    <div className="y-panel" id="wishlist">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="y-h m-0" style={{ color: 'inherit' }}>
          {w.title}
        </h3>
        {wishes.length ? <span className="y-small num">{w.count(claimed, wishes.length)}</span> : null}
      </div>
      <p className="mt-1 mb-2 italic">{owner ? w.ownerLede : wishes.length ? w.visitorLede(name) : w.empty(name)}</p>
      <p className="y-small mt-0 mb-3 font-bold">
        {list.revealed ? w.revealed : list.revealAt ? w.revealOn(fmt(list.revealAt)) : w.revealNone}
        {!list.revealed && list.revealAt && slug ? (
          <>
            {' '}
            <a href={`/api/pages/${slug}/ics`} download className="font-normal">
              {copy.notify.calendar}
            </a>
          </>
        ) : null}
      </p>

      {owner && wishes.length === 0 ? <p className="y-small">{w.ownerEmpty}</p> : null}

      <ul className="m-0 flex list-none flex-col gap-2 p-0" aria-live="polite">
        <AnimatePresence initial={false}>
          {wishes.map((x) => (
            <motion.li
              key={x.id}
              layout
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{ duration: 0.25 }}
              className="y-wish flex flex-wrap items-center gap-2 border-t-2 border-dashed pt-2"
              data-claimed={x.claimed || undefined}
            >
              <span className="y-wish-box" aria-hidden="true">
                {x.claimed ? '✓' : ''}
              </span>
              <span className="min-w-0 flex-1">
                <span style={{ fontFamily: '"Comic Sans MS", "Comic Neue", cursive', textDecoration: x.claimed && !owner && !x.mine && !x.pot ? 'line-through' : undefined }}>{x.text}</span>
                {x.product ? <ProductCard product={x.product} buy={x.mine} showTitle={x.product.title !== x.text} /> : null}
              </span>
              {x.by ? (
                <span className="y-small flex items-center gap-1 font-bold">
                  <AvatarArt avatar={x.by.avatar} size={16} />
                  {w.by(x.by.name)}
                  {x.chippers?.length ? ` ${w.chippers(x.chippers.map((p) => p.name).join(', '))}` : null}
                </span>
              ) : owner ? (
                x.claimed ? (
                  <span className="y-small font-bold">{w.claimedOwner}</span>
                ) : (
                  <button type="button" className="y-btn y-btn-sm" disabled={busy} onClick={() => act({ op: 'remove', id: x.id })} aria-label={`${w.remove}: ${x.text}`}>
                    {w.remove}
                  </button>
                )
              ) : x.pot ? (
                <PotBox wishId={x.id} pot={x.pot} busy={busy} act={act} revealed={list.revealed} />
              ) : x.mine ? (
                <span className="flex items-center gap-2">
                  <span className="y-small font-bold">{w.mine}</span>
                  {!list.revealed ? (
                    <button type="button" className="y-btn y-btn-sm" disabled={busy} onClick={() => act({ op: 'unclaim', id: x.id })}>
                      {w.undo}
                    </button>
                  ) : null}
                </span>
              ) : x.claimed ? (
                <span className="y-small">{w.claimed}</span>
              ) : (
                <span className="flex flex-wrap items-center gap-2">
                <button type="button" className="y-btn y-btn-sm" disabled={busy} onClick={() => setGrouping(grouping === x.id ? null : x.id)} aria-expanded={grouping === x.id}>
                  {w.group}
                </button>
                <button
                  type="button"
                  className="y-btn"
                  disabled={busy}
                  onClick={() => {
                    act({ op: 'claim', id: x.id });
                    const off = onRoomEvent((m) => {
                      if (m.t !== 'wished') return;
                      off();
                      if (m.ok) toast.success(w.claimedToast);
                    });
                  }}
                >
                  {w.claim}
                </button>
                </span>
              )}
              {grouping === x.id && !owner && !x.claimed ? <GroupForm price={x.product?.price} busy={busy} onCancel={() => setGrouping(null)} onStart={(target, currency, payLink) => act({ op: 'group', id: x.id, target, currency, payLink })} /> : null}
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>

      {owner && !list.revealed ? (
        <div className="mt-3 flex flex-col gap-3 border-t-2 border-dashed pt-3">
          {wishes.length < WISH_MAX ? (
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (text.trim().length < 2 || busy) return;
                act({ op: 'add', text: text.trim() });
                const off = onRoomEvent((m) => {
                  if (m.t !== 'wished') return;
                  off();
                  if (m.ok) setText('');
                });
              }}
            >
              <input className="y-input min-w-0 flex-1" maxLength={600} value={text} onChange={(e) => setText(e.target.value)} placeholder={w.addPh} aria-label={w.addPh} />
              <button type="submit" className="y-btn" disabled={busy || text.trim().length < 2}>
                {w.add}
              </button>
            </form>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            <label className="y-small" htmlFor="wish-reveal">
              {w.revealPick}
            </label>
            <input id="wish-reveal" type="datetime-local" className="y-input" value={revealAt} onChange={(e) => setRevealAt(e.target.value)} />
            <button type="button" className="y-btn y-btn-sm" disabled={busy || !revealAt} onClick={() => act({ op: 'reveal', at: new Date(revealAt).toISOString() })}>
              {w.revealSet}
            </button>
            <button type="button" className="y-btn y-btn-sm" disabled={busy || claimed === 0} onClick={() => act({ op: 'reveal', at: new Date().toISOString() })}>
              {w.revealNow}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** A shop link on a wish: picture, name, price and shop. The claimer gets a Buy button. */
function ProductCard({ product, buy, showTitle }: { product: NonNullable<WishView['product']>; buy: boolean; showTitle: boolean }) {
  const [img, setImg] = useState(true);
  const src = product.image ? `/.netlify/images?url=${encodeURIComponent(product.image)}&w=112&h=112&fit=cover` : null;
  return (
    <span className="y-product mt-1.5 flex items-center gap-2" style={{ fontFamily: 'var(--y-body-font, inherit)', textDecoration: 'none' }}>
      {src && img ? <img src={src} alt="" width={56} height={56} loading="lazy" referrerPolicy="no-referrer" onError={() => setImg(false)} className="y-product-img" /> : null}
      <span className="flex min-w-0 flex-col">
        {product.title && showTitle ? <span className="y-small line-clamp-2 font-bold">{product.title}</span> : null}
        <span className="y-small">
          {product.price ? <b className="num">{product.price}</b> : null}
          {product.price ? ' · ' : null}
          {product.site}
        </span>
        <a href={product.url} target="_blank" rel="noopener noreferrer nofollow" className={buy ? 'y-btn y-btn-sm mt-1 self-start' : 'y-small'}>
          {buy ? w.buy(product.site) : w.seeIt}
        </a>
      </span>
    </span>
  );
}

function GroupForm({ price, busy, onStart, onCancel }: { price?: string; busy: boolean; onStart: (target: number, currency: string, payLink: string) => void; onCancel: () => void }) {
  const [total, setTotal] = useState(() => String(amountOf(price) ?? ''));
  const [currency, setCurrency] = useState<string>(() => currencyOf(price));
  const [link, setLink] = useState('');
  return (
    <form
      className="y-pot mt-1 flex w-full flex-col gap-2 p-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy) onStart(Number(total), currency, link.trim());
      }}
    >
      <b>{w.groupTitle}</b>
      <span className="y-small">{w.groupLede}</span>
      <span className="flex flex-wrap items-center gap-2">
        <label className="y-small" htmlFor="pot-total">
          {w.groupTotal}
        </label>
        <input id="pot-total" className="y-input w-24" inputMode="decimal" value={total} onChange={(e) => setTotal(e.target.value.replace(/[^0-9.]/g, ''))} required />
        <select className="y-input" value={currency} onChange={(e) => setCurrency(e.target.value)} aria-label={w.groupTotal}>
          {CURRENCIES.map((cur) => (
            <option key={cur}>{cur}</option>
          ))}
        </select>
      </span>
      <label className="y-small" htmlFor="pot-link">
        {w.groupLink}
      </label>
      <input id="pot-link" className="y-input" value={link} maxLength={120} placeholder={w.groupLinkPh} onChange={(e) => setLink(e.target.value)} required autoComplete="off" />
      <span className="y-small">{w.groupLinkHint(PAY_NAMES.join(', '))}</span>
      <span className="flex gap-2">
        <button type="submit" className="y-btn" disabled={busy || !(Number(total) >= 5) || link.trim().length < 6}>
          {w.groupStart}
        </button>
        <button type="button" className="y-btn y-btn-sm" onClick={onCancel}>
          {w.cancel}
        </button>
      </span>
    </form>
  );
}

function PotBox({ wishId, pot, busy, act, revealed }: { wishId: string; pot: PotView; busy: boolean; act: (op: Parameters<typeof room.wish>[0]) => void; revealed: boolean }) {
  const left = Math.max(0, Math.round((pot.target - pot.raised) * 100) / 100);
  const [amount, setAmount] = useState(() => String(pot.mine ?? (left ? Math.min(left, Math.ceil(pot.target / 4)) : '')));
  const [editing, setEditing] = useState(pot.mine === null);
  const [qr, setQr] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const pay = pot.mine ? payUrl(pot.payLink, pot.mine, pot.currency) : null;
  useEffect(() => {
    if (qr && pay && canvas.current) void QRCode.toCanvas(canvas.current, pay.url, { margin: 1, width: 132 });
  }, [qr, pay]);
  const pct = Math.min(100, Math.round((pot.raised / pot.target) * 100));
  return (
    <span className="y-pot flex w-full flex-col gap-1.5 p-2">
      <span className="flex flex-wrap items-baseline justify-between gap-2">
        <b className="num">{w.raised(money(pot.raised, pot.currency), money(pot.target, pot.currency))}</b>
        <span className="y-small">{w.people(pot.count)}</span>
      </span>
      <span className="y-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <span style={{ width: `${pct}%` }} />
      </span>
      {pot.organiser ? <span className="y-small">{w.organiserNote}</span> : null}
      {revealed ? null : pot.mine !== null && !editing ? (
        <>
          <span className="y-small font-bold">{w.youPledged(money(pot.mine, pot.currency))}</span>
          {!pot.organiser && pay ? (
            <>
              <a href={pay.url} target="_blank" rel="noopener noreferrer nofollow" className="y-btn self-start">
                {pay.prefilled ? w.pay(money(pot.mine, pot.currency), pot.organiserName, pot.payName) : w.payOpen(pot.organiserName, pot.payName)}
              </a>
              <span className="y-small">{pay.prefilled ? w.payNote : w.payNoteManual}</span>
              <button type="button" className="y-btn y-btn-sm self-start" onClick={() => setQr(!qr)} aria-expanded={qr}>
                {qr ? w.hideQr : w.showQr}
              </button>
              {qr ? <canvas ref={canvas} className="size-[132px]" aria-label={pay.url} /> : null}
            </>
          ) : null}
          <span className="flex gap-2">
            <button type="button" className="y-btn y-btn-sm" disabled={busy} onClick={() => setEditing(true)}>
              {w.chipChange}
            </button>
            <button type="button" className="y-btn y-btn-sm" disabled={busy} onClick={() => act({ op: 'unchip', id: wishId })}>
              {w.chipLeave}
            </button>
          </span>
        </>
      ) : (
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (busy || !(Number(amount) >= 1)) return;
            act({ op: 'chip', id: wishId, amount: Number(amount) });
            setEditing(false);
          }}
        >
          <input className="y-input w-24" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))} aria-label={w.chipPh} placeholder={w.chipPh} />
          <span className="y-small">{pot.currency}</span>
          <button type="submit" className="y-btn" disabled={busy || !(Number(amount) >= 1)}>
            {w.chip}
          </button>
        </form>
      )}
    </span>
  );
}
