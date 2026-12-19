import { useCallback, useEffect, useState } from 'react';
import { AuthProvider } from './context/AuthContext.tsx';
import { AppShell, type RouteView } from './components/AppShell.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { DiscoverPage } from './pages/DiscoverPage.tsx';
import { SeriesDetailPage } from './pages/SeriesDetailPage.tsx';
import { ReaderPage } from './pages/ReaderPage.tsx';
import { LibraryPage } from './pages/LibraryPage.tsx';
import { ProfilePage } from './pages/ProfilePage.tsx';
import { AdminPage } from './pages/AdminPage.tsx';

function parseRouteFromHash(): RouteView {
  const hash = window.location.hash.replace(/^#/, '') || '/';
  const parts = hash.split('/').filter(Boolean);
  if (parts.length === 0) return { name: 'home' };
  if (parts[0] === 'discover') return { name: 'discover' };
  if (parts[0] === 'library') return { name: 'library' };
  if (parts[0] === 'profile') return { name: 'profile' };
  if (parts[0] === 'studio' || parts[0] === 'admin') return { name: 'admin' };
  if (parts[0] === 'series' && parts[1]) {
    return { name: 'series', slug: decodeURIComponent(parts[1]) };
  }
  if (parts[0] === 'read' && parts[1]) {
    const chNum = Number(parts[2] ?? 1);
    return {
      name: 'reader',
      slug: decodeURIComponent(parts[1]),
      chapterNumber: Number.isNaN(chNum) ? 1 : chNum,
    };
  }
  return { name: 'home' };
}

function routeToHash(route: RouteView): string {
  switch (route.name) {
    case 'home':
      return '#/';
    case 'discover':
      return '#/discover';
    case 'library':
      return '#/library';
    case 'profile':
      return '#/profile';
    case 'admin':
      return '#/studio';
    case 'series':
      return `#/series/${encodeURIComponent(route.slug)}`;
    case 'reader':
      return `#/read/${encodeURIComponent(route.slug)}/${route.chapterNumber}`;
  }
}

export default function App() {
  const [route, setRoute] = useState<RouteView>(() => parseRouteFromHash());

  useEffect(() => {
    const onHashChange = () => setRoute(parseRouteFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((next: RouteView) => {
    setRoute(next);
    const nextHash = routeToHash(next);
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
    if (next.name !== 'reader') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  return (
    <AuthProvider>
      <AppShell route={route} onNavigate={navigate}>
        {route.name === 'home' && <HomePage onNavigate={navigate} />}
        {route.name === 'discover' && (
          <DiscoverPage
            initialGenre={route.initialGenre}
            initialQuery={route.initialQuery}
            initialSort={route.initialSort}
            onNavigate={navigate}
          />
        )}
        {route.name === 'series' && (
          <SeriesDetailPage slug={route.slug} onNavigate={navigate} />
        )}
        {route.name === 'reader' && (
          <ReaderPage
            slug={route.slug}
            chapterNumber={route.chapterNumber}
            onNavigate={navigate}
          />
        )}
        {route.name === 'library' && <LibraryPage onNavigate={navigate} />}
        {route.name === 'profile' && <ProfilePage onNavigate={navigate} />}
        {route.name === 'admin' && <AdminPage onNavigate={navigate} />}
      </AppShell>
    </AuthProvider>
  );
}
