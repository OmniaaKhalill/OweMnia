import type { IconName } from '../components/Icon';
import { Icon } from '../components/Icon';
import { useApp } from '../state/AppProvider';
import { iouTotals } from '../lib/finance';

interface MoreLink {
  href: string;
  icon: IconName;
  title: string;
  subtitle: string;
  badge?: string;
}

export function MoreView() {
  const { transactions, iouPayments, savingsGoals } = useApp();
  const iou = iouTotals(transactions, iouPayments);

  const links: MoreLink[] = [
    {
      href: '#/savings',
      icon: 'piggyBank',
      title: 'Savings',
      subtitle: 'Goals, contributions and withdrawals',
      badge: savingsGoals.length > 0 ? String(savingsGoals.length) : undefined,
    },
    {
      href: '#/people',
      icon: 'users',
      title: 'Debts & IOUs',
      subtitle: 'People, balances and repayment history',
      badge: iou.openCount > 0 ? `${iou.openCount} open` : undefined,
    },
    {
      href: '#/transactions',
      icon: 'receipt',
      title: 'All IOU transactions',
      subtitle: 'Search and filter every recorded IOU',
      badge: transactions.length > 0 ? String(transactions.length) : undefined,
    },
    {
      href: '#/settings',
      icon: 'settings',
      title: 'Settings',
      subtitle: 'Appearance, currency, backup and install',
    },
  ];

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">More</h1>
      <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
        Savings, debts &amp; IOUs, and your app settings.
      </p>

      <div className="mt-4 space-y-2.5">
        {links.map((link) => (
          <a
            key={link.href}
            href={link.href}
            className="app-card flex items-center gap-3.5 p-4 transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.02]"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-600 dark:bg-white/[0.06] dark:text-zinc-300">
              <Icon name={link.icon} className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">{link.title}</span>
              <span className="mt-0.5 block text-xs text-zinc-500 dark:text-zinc-400">
                {link.subtitle}
              </span>
            </span>
            {link.badge && (
              <span className="shrink-0 rounded-full bg-black/[0.05] px-2 py-0.5 text-[11px] font-semibold text-zinc-600 dark:bg-white/[0.08] dark:text-zinc-300">
                {link.badge}
              </span>
            )}
            <Icon
              name="chevronRight"
              className="size-4 shrink-0 text-zinc-400 dark:text-zinc-500"
            />
          </a>
        ))}
      </div>

      <p className="mt-5 flex items-center justify-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
        <Icon name="lock" className="size-3" />
        Every record stays on this device
      </p>
    </div>
  );
}
