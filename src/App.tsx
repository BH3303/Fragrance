import { useEffect, useState } from 'react';
import { ensureSeeded } from './db/seed';
import { useSettings } from './db/settings';
import { useRoute } from './lib/router';
import { ToastHost } from './ui/components';
import { IconBottle, IconLayers, IconLog, IconStar, IconToday } from './ui/icons';
import { BackupBanner } from './screens/Settings';
import { Today } from './screens/Today';
import { Collection } from './screens/Collection';
import { Combos } from './screens/Combos';
import { WearLogScreen } from './screens/WearLog';
import { Wishlist } from './screens/Wishlist';
import { Settings } from './screens/Settings';

const TABS = [
  { id: 'today', label: 'Today', icon: IconToday },
  { id: 'collection', label: 'Collection', icon: IconBottle },
  { id: 'combos', label: 'Combos', icon: IconLayers },
  { id: 'log', label: 'Log', icon: IconLog },
  { id: 'wishlist', label: 'Wishlist', icon: IconStar },
];

export function App() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { parts: route, query } = useRoute();
  const settings = useSettings();

  useEffect(() => { ensureSeeded().then(() => setReady(true)).catch((e) => setError(String(e))); }, []);
  useEffect(() => {
    const theme = settings?.theme ?? 'system';
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    };
    apply();
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [settings?.theme]);

  if (error) return <div className="app"><div className="card">Could not open local storage: {error}</div></div>;
  if (!ready) return <div className="app"><div className="empty">Loading your collection…</div></div>;

  const [page, ...rest] = route;
  let screen;
  switch (page) {
    case 'collection': screen = <Collection params={rest} />; break;
    case 'combos': screen = <Combos params={rest} query={query} />; break;
    case 'log': screen = <WearLogScreen params={rest} />; break;
    case 'wishlist': screen = <Wishlist params={rest} />; break;
    case 'settings': screen = <Settings params={rest} />; break;
    default: screen = <Today />;
  }
  return (
    <>
      <div className="app">
        <BackupBanner />
        {screen}
      </div>
      <nav className="tabbar">
        {TABS.map((t) => (
          <a key={t.id} href={`#/${t.id}`} className={(page || 'today') === t.id ? 'active' : ''}>
            <t.icon />{t.label}
          </a>
        ))}
      </nav>
      <ToastHost />
    </>
  );
}
