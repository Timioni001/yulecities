import { Snow } from './components/Snow.tsx';
import { Toasts } from './components/Toasts.tsx';
import { useRoute } from './lib/router.ts';
import { Home } from './screens/Home.tsx';
import { RoomScreen } from './screens/RoomScreen.tsx';

export function App() {
  const route = useRoute();
  return (
    <>
      <Snow />
      <Toasts />
      <div className="relative z-10 min-h-dvh">
        {route.name === 'home' ? <Home /> : <RoomScreen key={route.code} code={route.code} watch={route.watch} />}
      </div>
    </>
  );
}
