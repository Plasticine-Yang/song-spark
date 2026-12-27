import { useEffect } from 'react';
import { CatalogPage } from './features/catalog/CatalogPage';
import { CollectionDrawer } from './features/collection/CollectionDrawer';
import { StudyShell } from './features/study/StudyShell';
import { useAppStore } from './store/useAppStore';

export function App() {
  const route = useAppStore((s) => s.route);
  const setRouteFromHash = useAppStore((s) => s.setRouteFromHash);

  useEffect(() => {
    const onHashChange = () => {
      setRouteFromHash(window.location.hash);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
    };
  }, [setRouteFromHash]);

  return (
    <>
      {route.name === 'catalog' ? <CatalogPage /> : <StudyShell songId={route.songId} />}
      <CollectionDrawer />
    </>
  );
}

export default App;
