import { useEffect, useState } from 'react';

export type Route =
  | { name: 'dashboard' }
  | { name: 'transactions' }
  | { name: 'people' }
  | { name: 'person'; key: string }
  | { name: 'settings' };

export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#/, '').replace(/\/+$/, '') || '/';

  if (path === '/transactions') return { name: 'transactions' };
  if (path === '/people') return { name: 'people' };
  if (path === '/settings') return { name: 'settings' };

  const personMatch = /^\/people\/([^/]+)$/.exec(path);
  if (personMatch) {
    try {
      return { name: 'person', key: decodeURIComponent(personMatch[1]) };
    } catch {
      return { name: 'people' };
    }
  }

  return { name: 'dashboard' };
}

export function routeToPath(route: Route): string {
  switch (route.name) {
    case 'transactions':
      return '/transactions';
    case 'people':
      return '/people';
    case 'settings':
      return '/settings';
    case 'person':
      return `/people/${encodeURIComponent(route.key)}`;
    default:
      return '/';
  }
}

export function navigate(path: string, options: { replace?: boolean } = {}): void {
  const target = `#${path}`;
  if (window.location.hash === target) return;

  if (options.replace) {
    window.history.replaceState(null, '', target);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    window.location.hash = path;
  }
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash));

  useEffect(() => {
    const onChange = () => setRoute(parseRoute(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [route]);

  return route;
}
