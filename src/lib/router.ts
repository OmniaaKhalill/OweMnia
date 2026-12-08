import { useEffect, useState } from 'react';

export type Route =
  | { name: 'dashboard' }
  | { name: 'transactions' }
  | { name: 'people' }
  | { name: 'person'; key: string }
  | { name: 'settings' }
  | { name: 'money' }
  | { name: 'rent' }
  | { name: 'rentDetail'; id: string }
  | { name: 'cards' }
  | { name: 'cardDetail'; id: string }
  | { name: 'savings' }
  | { name: 'savingsDetail'; id: string }
  | { name: 'more' };

function decodeParam(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#/, '').replace(/\/+$/, '') || '/';

  if (path === '/transactions') return { name: 'transactions' };
  if (path === '/people') return { name: 'people' };
  if (path === '/settings') return { name: 'settings' };
  if (path === '/money') return { name: 'money' };
  if (path === '/rent') return { name: 'rent' };
  if (path === '/cards') return { name: 'cards' };
  if (path === '/savings') return { name: 'savings' };
  if (path === '/more') return { name: 'more' };

  const personMatch = /^\/people\/([^/]+)$/.exec(path);
  if (personMatch) {
    const key = decodeParam(personMatch[1]);
    return key ? { name: 'person', key } : { name: 'people' };
  }

  const detailRoutes: { pattern: RegExp; fallback: Route; build: (id: string) => Route }[] = [
    {
      pattern: /^\/rent\/([^/]+)$/,
      fallback: { name: 'rent' },
      build: (id) => ({ name: 'rentDetail', id }),
    },
    {
      pattern: /^\/cards\/([^/]+)$/,
      fallback: { name: 'cards' },
      build: (id) => ({ name: 'cardDetail', id }),
    },
    {
      pattern: /^\/savings\/([^/]+)$/,
      fallback: { name: 'savings' },
      build: (id) => ({ name: 'savingsDetail', id }),
    },
  ];

  for (const route of detailRoutes) {
    const match = route.pattern.exec(path);
    if (match) {
      const id = decodeParam(match[1]);
      return id ? route.build(id) : route.fallback;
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
    case 'money':
      return '/money';
    case 'rent':
      return '/rent';
    case 'rentDetail':
      return `/rent/${encodeURIComponent(route.id)}`;
    case 'cards':
      return '/cards';
    case 'cardDetail':
      return `/cards/${encodeURIComponent(route.id)}`;
    case 'savings':
      return '/savings';
    case 'savingsDetail':
      return `/savings/${encodeURIComponent(route.id)}`;
    case 'more':
      return '/more';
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
