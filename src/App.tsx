import { lazy, Suspense } from 'react';
import { Toaster } from 'sonner';
import { useRoute } from './lib/router.ts';
import { Home } from './screens/Home.tsx';

// Home loads first; every other screen is its own chunk.
const Maker = lazy(() => import('./screens/Maker.tsx').then((m) => ({ default: m.Maker })));
const GiftPage = lazy(() => import('./screens/GiftPage.tsx').then((m) => ({ default: m.GiftPage })));
const Ring = lazy(() => import('./screens/Ring.tsx').then((m) => ({ default: m.Ring })));
const Tour = lazy(() => import('./screens/Tour.tsx').then((m) => ({ default: m.Tour })));
const Console = lazy(() => import('./screens/Console.tsx').then((m) => ({ default: m.Console })));
const Proof = lazy(() => import('./screens/Proof.tsx').then((m) => ({ default: m.Proof })));
const Circle = lazy(() => import('./screens/Circle.tsx').then((m) => ({ default: m.Circle })));
const About = lazy(() => import('./screens/About.tsx').then((m) => ({ default: m.About })));

function Screen() {
  const route = useRoute();
  switch (route.name) {
    case 'home':
      return <Home />;
    case 'make':
      return <Maker />;
    case 'ring':
      return <Ring />;
    case 'tour':
      return <Tour />;
    case 'about':
      return <About />;
    case 'console':
      return <Console />;
    case 'proof':
      return <Proof />;
    case 'circle':
      return <Circle key={route.id ?? 'start'} id={route.id} />;
    case 'page':
      return <GiftPage key={route.slug} slug={route.slug} gift={route.gift} />;
  }
}

export function App() {
  return (
    <>
      <Suspense fallback={<div className="min-h-dvh bg-bg" />}>
        <Screen />
      </Suspense>
      <Toaster
        theme="dark"
        position="top-center"
        toastOptions={{ className: '!rounded-[18px] !border-line !bg-card !text-ink !font-sans', style: { fontSize: 15 } }}
      />
    </>
  );
}
