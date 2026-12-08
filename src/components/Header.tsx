import type { Route } from '../lib/router';
import { useApp } from '../state/AppProvider';
import { usePrefersDark } from '../hooks/usePrefersDark';
import { BrandMark } from './BrandMark';
import { Icon } from './Icon';

const NAV_ITEMS = [
  { path: '/', label: 'Home', icon: 'home' as const, match: 'dashboard' as const },
  { path: '/transactions', label: 'Activity', icon: 'list' as const, match: 'transactions' as const },
  { path: '/people', label: 'People', icon: 'users' as const, match: 'people' as const },
];

export function isNavActive(route: Route, match: (typeof NAV_ITEMS)[number]['match']): boolean {
  if (match === 'people') return route.name === 'people' || route.name === 'person';
  if (match === 'dashboard') return route.name === 'dashboard';
  return route.name === match;
}

export function Header({ route }: { route: Route }) {
  const { theme, setTheme } = useApp();
  const prefersDark = usePrefersDark();
  const isDark = theme === 'dark' || (theme === 'system' && prefersDark);

  return (
    <header className="safe-top sticky top-0 z-30 border-b border-black/[0.06] bg-[#f5f5f3]/85 backdrop-blur-xl dark:border-white/[0.07] dark:bg-[#090c0f]/85">
      <div className="mx-auto flex h-14 w-full max-w-2xl items-center gap-3 px-4 sm:px-6">
        <a href="#/" className="flex items-center gap-2.5 rounded-lg" aria-label="OweMnia home">
          <BrandMark className="size-8" />
          <span className="text-[15px] font-semibold tracking-tight">OweMnia</span>
        </a>

        <nav className="ml-auto hidden items-center gap-1 md:flex" aria-label="Main">
          {NAV_ITEMS.map((item) => {
            const active = isNavActive(route, item.match);
            return (
              <a
                key={item.path}
                href={`#${item.path}`}
                aria-current={active ? 'page' : undefined}
                className={[
                  'rounded-full px-3 py-1.5 text-sm font-medium transition-colors',
                  active
                    ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                    : 'text-zinc-500 hover:bg-zinc-200/60 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white',
                ].join(' ')}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-0.5 md:ml-2">
          <button
            type="button"
            onClick={() => setTheme(isDark ? 'light' : 'dark')}
            className="flex size-10 items-center justify-center rounded-full text-zinc-500 transition-colors hover:bg-zinc-200/60 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white"
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            <Icon name={isDark ? 'sun' : 'moon'} className="size-[19px]" />
          </button>
          <a
            href="#/settings"
            className="flex size-10 items-center justify-center rounded-full text-zinc-500 transition-colors hover:bg-zinc-200/60 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white"
            aria-label="Settings"
            title="Settings"
          >
            <Icon name="settings" className="size-[19px]" />
          </a>
        </div>
      </div>
    </header>
  );
}
