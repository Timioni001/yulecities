// The app shell: a top bar with nav, a mobile menu and a footer.
import { Menu } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { copy } from '../lib/copy.ts';
import { useRoom } from '../lib/net.ts';
import { navigate, useRoute } from '../lib/router.ts';
import { cn } from '../lib/utils.ts';
import { Num } from './Num.tsx';
import { Button } from './ui/button.tsx';
import { Sheet } from './ui/sheet.tsx';

export function Logo({ className }: { className?: string }) {
  return (
    <a
      href="/"
      onClick={(e) => {
        e.preventDefault();
        navigate('/');
      }}
      className={cn('group inline-flex items-center gap-2 rounded-full', className)}
      aria-label="YuleCities home"
    >
      <svg viewBox="0 0 16 16" width="26" height="26" shapeRendering="crispEdges" aria-hidden="true" className="transition-transform duration-300 ease-[var(--ease-out)] group-hover:-rotate-6">
        <rect x="7" y="0" width="2" height="2" fill="var(--gold)" />
        <path d="M8 2 L15 8 H13 V15 H3 V8 H1 Z" fill="var(--ink)" />
        <rect x="5" y="9" width="2" height="2" fill="var(--holly-3)" />
        <rect x="9" y="9" width="2" height="2" fill="var(--holly-3)" />
        <rect x="7" y="12" width="2" height="3" fill="var(--bg)" />
      </svg>
      <span className="script text-[22px] leading-none text-ink">{copy.brand}</span>
    </a>
  );
}

export function SurferPill({ className }: { className?: string }) {
  const surfers = useRoom((s) => s.surfers);
  const status = useRoom((s) => s.status);
  return (
    <span className={cn('tag tag-live rounded-full bg-bg-2 px-3 py-1.5 ring-1 ring-inset ring-line', status !== 'open' && 'opacity-50', className)}>
      <Num value={surfers} /> surfing
    </span>
  );
}

const LINKS = [
  { to: '/circle', label: copy.nav.circle, name: 'circle' },
  { to: '/ring', label: copy.nav.ring, name: 'ring' },
  { to: '/tour', label: copy.nav.tour, name: 'tour' },
  { to: '/about', label: copy.nav.about, name: 'about' },
  { to: '/console', label: copy.nav.console, name: 'console' },
  { to: '/proof', label: copy.nav.proof, name: 'proof' },
] as const;

function NavLink({ to, label, active, onGo, className }: { to: string; label: string; active?: boolean; onGo?: () => void; className?: string }) {
  return (
    <a
      href={to}
      onClick={(e) => {
        e.preventDefault();
        onGo?.();
        navigate(to);
      }}
      aria-current={active ? 'page' : undefined}
      className={cn('rounded-full px-3 py-2 text-[14px] transition-colors', active ? 'bg-bg-2 text-ink' : 'text-ink-2 hover:text-ink', className)}
    >
      {label}
    </a>
  );
}

export function TopBar({ right, minimal }: { right?: ReactNode; minimal?: boolean }) {
  const route = useRoute();
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-bg/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-5">
        <Logo />
        {minimal ? (
          <div className="flex items-center gap-2">{right}</div>
        ) : (
          <>
            <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
              {LINKS.map((l) => (
                <NavLink key={l.to} to={l.to} label={l.label} active={route.name === l.name} />
              ))}
            </nav>
            <div className="flex items-center gap-2">
              <SurferPill className="hidden sm:inline-flex" />
              {right ?? (
                <Button size="sm" variant="primary" onClick={() => navigate('/make')} className="hidden min-[400px]:inline-flex">
                  {copy.nav.make}
                </Button>
              )}
              <Button size="icon" variant="ghost" className="md:hidden" onClick={() => setOpen(true)} aria-label={copy.nav.menu}>
                <Menu />
              </Button>
            </div>
          </>
        )}
      </div>
      <Sheet open={open} onOpenChange={setOpen} title={copy.brand}>
        <nav className="flex flex-col gap-1" aria-label="Main">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} label={l.label} active={route.name === l.name} onGo={() => setOpen(false)} className="px-4 py-3 text-[17px]" />
          ))}
          <Button
            variant="primary"
            size="lg"
            className="mt-3 w-full"
            onClick={() => {
              setOpen(false);
              navigate('/make');
            }}
          >
            {copy.nav.make}
          </Button>
        </nav>
      </Sheet>
    </header>
  );
}

export function Footer() {
  const cols = [
    { h: 'Make', links: [{ to: '/make', l: 'Make a page' }, { to: '/console', l: 'My pages' }, { to: '/about', l: 'How it works' }, { to: '/proof', l: 'Live proof' }] },
    { h: 'Surf', links: [{ to: '/ring', l: 'The Ring' }, { to: '/tour', l: 'Webring tour' }, { to: '/~netlify', l: '25M Builders' }] },
  ];
  return (
    <footer className="relative overflow-hidden border-t border-line">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 sm:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-3 max-w-[32ch] text-[14px] text-ink-3">Gift someone a 1999 style homepage. Every page is a live room on one holiday webring.</p>
        </div>
        {cols.map((c) => (
          <div key={c.h}>
            <span className="tag">{c.h}</span>
            <ul className="mt-4 flex flex-col gap-2">
              {c.links.map((l) => (
                <li key={l.to}>
                  <a
                    href={l.to}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(l.to);
                    }}
                    className="text-[15px] text-ink-2 transition-colors hover:text-ink"
                  >
                    {l.l}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-6 text-[13px] text-ink-3 sm:flex-row sm:items-center sm:justify-between">
          <span>
            {copy.credit.by}
            {copy.credit.handle ? (
              <>
                {', '}
                <a className="text-ink-2 underline-offset-4 hover:text-ink hover:underline" href={copy.credit.url} target="_blank" rel="noreferrer">
                  @{copy.credit.handle}
                </a>
              </>
            ) : null}
            .
          </span>
          <span className="font-mono text-[12px] uppercase tracking-[0.06em]">{copy.credit.platform}</span>
        </div>
      </div>
    </footer>
  );
}

/** A section heading with one word in holiday script, like a gift tag. */
export function FestiveHeading({ parts, className, as: Tag = 'h2' }: { parts: readonly [string, string]; className?: string; as?: 'h1' | 'h2' }) {
  return (
    <Tag className={cn('h2', className)}>
      {parts[0]} <span className="script text-holly-3 [font-size:1.08em]">{parts[1]}</span>
    </Tag>
  );
}
