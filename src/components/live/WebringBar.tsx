// The webring bar on every page: Prev, Random, Next and Join the ring.
import { copy } from '../../lib/copy.ts';
import { api } from '../../lib/api.ts';
import { navigate, pageUrl } from '../../lib/router.ts';
import { useRoom } from '../../lib/net.ts';
import { Num } from '../Num.tsx';

export interface RingInfo {
  prev: string | null;
  next: string | null;
  size: number;
  index: number;
}

export function WebringBar({ slug, ring }: { slug: string; ring: RingInfo }) {
  const surfers = useRoom((s) => s.surfers);
  const go = (s: string | null) => s && navigate(pageUrl(s));
  const random = async () => {
    try {
      const { ring: list } = await api.ring();
      const others = list.filter((r) => r.slug !== slug);
      if (others.length) go(others[Math.floor(Math.random() * others.length)].slug);
    } catch {
      // stay put
    }
  };
  return (
    <nav aria-label="Holiday webring" className="y-ring">
      <div className="y-ring-inner">
        <button type="button" className="y-btn" onClick={() => go(ring.prev)} disabled={!ring.prev}>
          &laquo; {copy.ring.prev}
        </button>
        <button type="button" className="y-btn" onClick={random}>
          {copy.ring.random}
        </button>
        <button type="button" className="y-btn" onClick={() => go(ring.next)} disabled={!ring.next}>
          {copy.ring.next} &raquo;
        </button>
        <span className="y-ring-meta">
          <b>YuleCities Ring</b>
          <span>
            {ring.index >= 0 ? copy.ring.member(ring.index + 1, ring.size) : null} &middot; <Num value={surfers} /> surfing
          </span>
        </span>
        <button type="button" className="y-btn y-ring-join" onClick={() => navigate('/make')}>
          {copy.ring.join}
        </button>
      </div>
    </nav>
  );
}
