import type { Route } from '../lib/router';
import { Icon } from './Icon';
import { NAV_ITEMS, isNavActive } from './navItems';

export function BottomNav({ route }: { route: Route }) {
  return (
    <nav
      className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-black/[0.06] bg-white/90 backdrop-blur-xl md:hidden dark:border-white/[0.07] dark:bg-[#0d1115]/90"
      aria-label="Main"
    >
      <div className="mx-auto grid h-16 max-w-md grid-cols-5 px-2">
        {NAV_ITEMS.map((item) => {
          const active = isNavActive(route, item.match);
          return (
            <a
              key={item.path}
              href={`#${item.path}`}
              aria-current={active ? 'page' : undefined}
              className="flex flex-col items-center justify-center gap-0.5"
            >
              <span
                className={[
                  'flex h-7 w-11 items-center justify-center rounded-full transition-colors',
                  active
                    ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                    : 'text-zinc-500 dark:text-zinc-400',
                ].join(' ')}
              >
                <Icon name={item.icon} className="size-[19px]" />
              </span>
              <span
                className={[
                  'text-[10px] font-semibold tracking-wide',
                  active ? 'text-zinc-900 dark:text-white' : 'text-zinc-500 dark:text-zinc-400',
                ].join(' ')}
              >
                {item.label}
              </span>
            </a>
          );
        })}
      </div>
    </nav>
  );
}
