import { Toaster } from 'sonner';
import { useRoute } from './lib/router.ts';
import { GiftPage } from './screens/GiftPage.tsx';
import { Home } from './screens/Home.tsx';
import { Maker } from './screens/Maker.tsx';

export function App() {
  const route = useRoute();
  return (
    <>
      {route.name === 'home' ? <Home /> : route.name === 'make' ? <Maker /> : <GiftPage key={route.slug} slug={route.slug} gift={route.gift} />}
      <Toaster
        theme="dark"
        position="top-center"
        toastOptions={{ className: '!rounded-[18px] !border-line !bg-card !text-ink !font-sans', style: { fontSize: 15 } }}
      />
    </>
  );
}
