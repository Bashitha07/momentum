import { useEffect } from 'react';
import { StoreProvider, useStore } from './store';
import Landing from './components/Landing';
import Auth from './components/Auth';
import AppShell from './components/AppShell';

/**
 * Pick the screen from state.
 * No user + "landing" view shows the landing page.
 * No user + any other view shows the sign-up / log-in form.
 * A signed-in user always sees the app shell.
 */
function Router() {
  const { state } = useStore();

  // Tailwind's dark variant keys off the `dark` class on <html>.
  useEffect(() => {
    document.documentElement.classList.toggle('dark', state.darkMode);
  }, [state.darkMode]);

  if (!state.user) {
    if (state.view === 'landing') return <Landing />;
    return <Auth />;
  }
  return <AppShell />;
}

/** App root. StoreProvider wraps everything so all screens share one state. */
export default function App() {
  return (
    <StoreProvider>
      <Router />
    </StoreProvider>
  );
}
