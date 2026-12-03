import { Toaster } from 'sonner';
import { Snow } from './components/snow.tsx';
import { useRoute } from './lib/router.ts';
import { Home } from './screens/Home.tsx';
import { RoomScreen } from './screens/RoomScreen.tsx';

export function App() {
  const route = useRoute();
  return (
    <>
      {route.name === 'home' && <Snow />}
      <Toaster
        position="top-center"
        theme="dark"
        toastOptions={{
          classNames: {
            toast: '!bg-surface-2 !text-foreground !border-hairline-strong !rounded-xl !font-sans',
            error: '!text-bear',
          },
        }}
      />
      <div className="relative z-10 min-h-dvh">
        {route.name === 'home' ? <Home /> : <RoomScreen key={route.code} code={route.code} watch={route.watch} />}
      </div>
    </>
  );
}
