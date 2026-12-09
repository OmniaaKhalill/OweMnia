import { useMemo } from 'react';
import { useApp } from '../state/AppProvider';
import { getTotals, sortByDate } from '../lib/people';
import { formatMoney } from '../lib/money';
import { EmptyState } from '../components/EmptyState';
import { Icon } from '../components/Icon';
import { TransactionRow } from '../components/TransactionRow';

export function DashboardView() {
  const { transactions, iouPayments, currency, openAddForm } = useApp();

  const totals = useMemo(
    () => getTotals(transactions, iouPayments),
    [transactions, iouPayments],
  );
  const recent = useMemo(() => sortByDate(transactions, 'newest').slice(0, 5), [transactions]);

  const todayLabel = new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date());

  const netLabel =
    totals.net > 0
      ? 'In your favour'
      : totals.net < 0
        ? 'Overall you owe'
        : totals.pendingCount > 0
          ? 'Balances cancel out'
          : 'All settled up';

  return (
    <div>
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase dark:text-zinc-500">
            {todayLabel}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">Overview</h1>
        </div>
        <span className="rounded-full bg-black/[0.05] px-2.5 py-1 text-[11px] font-semibold text-zinc-600 dark:bg-white/[0.08] dark:text-zinc-300">
          {totals.pendingCount} pending
        </span>
      </div>

      <section aria-label="Balance summary" className="mt-4 grid grid-cols-2 gap-3">
        <div className="relative overflow-hidden rounded-2xl border border-rose-200/70 bg-rose-50/60 p-4 dark:border-rose-400/15 dark:bg-rose-500/[0.07]">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-rose-700 dark:text-rose-300">
            <Icon name="arrowUpRight" className="size-3.5" />
            YOU OWE
          </div>
          <p
            className="tnum mt-2.5 text-[22px] leading-tight font-semibold tracking-tight break-words text-rose-700 dark:text-rose-300"
            title={formatMoney(totals.youOwe, currency)}
          >
            {formatMoney(totals.youOwe, currency)}
          </p>
          <p className="mt-1.5 text-[11px] text-rose-600/70 dark:text-rose-300/60">
            {totals.youOweCount} pending
          </p>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-emerald-200/70 bg-emerald-50/60 p-4 dark:border-emerald-400/15 dark:bg-emerald-500/[0.07]">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-emerald-700 dark:text-emerald-300">
            <Icon name="arrowDownLeft" className="size-3.5" />
            OWED TO YOU
          </div>
          <p
            className="tnum mt-2.5 text-[22px] leading-tight font-semibold tracking-tight break-words text-emerald-700 dark:text-emerald-300"
            title={formatMoney(totals.owedToYou, currency)}
          >
            {formatMoney(totals.owedToYou, currency)}
          </p>
          <p className="mt-1.5 text-[11px] text-emerald-600/70 dark:text-emerald-300/60">
            {totals.owedToYouCount} pending
          </p>
        </div>
      </section>

      <div className="app-card mt-3 flex items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="flex size-7 items-center justify-center rounded-full bg-zinc-100 text-zinc-500 dark:bg-white/[0.06] dark:text-zinc-400">
            <Icon name="coins" className="size-3.5" />
          </span>
          <div>
            <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">Net balance</p>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{netLabel}</p>
          </div>
        </div>
        <span
          className={[
            'tnum text-sm font-semibold',
            totals.net > 0
              ? 'text-emerald-600 dark:text-emerald-400'
              : totals.net < 0
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-zinc-500 dark:text-zinc-400',
          ].join(' ')}
        >
          {totals.net > 0 ? '+' : ''}
          {formatMoney(totals.net, currency)}
        </span>
      </div>

      {transactions.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon="receipt"
            title="Start with one transaction"
            description="Add a coffee, lunch, or any shared expense. Each record stays separate and editable."
            action={
              <button
                type="button"
                onClick={() => openAddForm()}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                <Icon name="plus" className="size-4" />
                Add transaction
              </button>
            }
          />
        </div>
      ) : (
        <section className="mt-6" aria-labelledby="recent-heading">
          <div className="mb-2.5 flex items-baseline justify-between">
            <h2 id="recent-heading" className="text-sm font-semibold">
              Recent activity
            </h2>
            <a
              href="#/transactions"
              className="inline-flex items-center gap-0.5 text-xs font-semibold text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
            >
              View all
              <Icon name="chevronRight" className="size-3.5" />
            </a>
          </div>

          <div className="app-card divide-y divide-black/[0.05] overflow-hidden dark:divide-white/[0.06]">
            {recent.map((transaction) => (
              <TransactionRow key={transaction.id} transaction={transaction} />
            ))}
          </div>

          <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
            <Icon name="lock" className="size-3" />
            Stored privately on this device
          </p>
        </section>
      )}
    </div>
  );
}
