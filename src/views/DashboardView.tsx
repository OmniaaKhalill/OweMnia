import { useMemo } from 'react';
import { useApp } from '../state/AppProvider';
import { sortByDate } from '../lib/people';
import { formatMoney } from '../lib/money';
import { formatMonth, monthKeyOf, todayISO } from '../lib/dates';
import {
  buildRentPaymentMap,
  computeFinanceSummary,
  ledgerTotalsForMonth,
  rentObligationTotal,
  rentPaidMinor,
  rentStatus,
  savingsByGoal,
  savingsPercent,
} from '../lib/finance';
import {
  isStatementOverdue,
  totalUnpaidBalance,
} from '../lib/creditCards';
import { EmptyState } from '../components/EmptyState';
import { Icon } from '../components/Icon';
import { TransactionRow } from '../components/TransactionRow';

export function DashboardView() {
  const {
    transactions,
    iouPayments,
    ledgerEntries,
    rentObligations,
    rentPayments,
    creditCards,
    cardStatements,
    savingsGoals,
    savingsEntries,
    currency,
    openAddForm,
  } = useApp();

  const today = todayISO();
  const monthKey = monthKeyOf(today);

  const view = useMemo(() => {
    const summary = computeFinanceSummary({
      transactions,
      iouPayments,
      ledgerEntries,
      cardStatements,
      savingsEntries,
    });
    const monthTotals = ledgerTotalsForMonth(ledgerEntries, monthKey);

    const rentMap = buildRentPaymentMap(rentPayments);
    const openRent = rentObligations.filter(
      (obligation) => rentStatus(obligation, rentMap) !== 'paid',
    );
    let rentOutstandingMinor = 0;
    let rentOverdueCount = 0;
    for (const obligation of openRent) {
      rentOutstandingMinor += Math.max(
        0,
        rentObligationTotal(obligation) - rentPaidMinor(obligation, rentMap),
      );
      if (obligation.dueDate < today) rentOverdueCount += 1;
    }

    const openStatements = cardStatements.filter(
      (statement) => statement.status !== 'paid' && statement.closingBalanceMinor > 0,
    );
    const cardOverdueCount = openStatements.filter((statement) =>
      isStatementOverdue(statement, today),
    ).length;

    const balances = savingsByGoal(savingsEntries);
    const reachedGoals = savingsGoals.filter(
      (goal) => Math.max(0, balances.get(goal.id) ?? 0) >= goal.targetMinor,
    ).length;
    const targetMinor = savingsGoals.reduce((sum, goal) => sum + goal.targetMinor, 0);

    return {
      summary,
      monthTotals,
      monthNetMinor: monthTotals.incomeMinor - monthTotals.expenseMinor,
      rentOutstandingMinor,
      rentOverdueCount,
      openRentCount: openRent.length,
      cardOverdueCount,
      cardDebtMinor: totalUnpaidBalance(cardStatements),
      openStatementCount: openStatements.length,
      reachedGoals,
      savingsPercentValue: savingsPercent(summary.totalSavingsMinor, targetMinor),
    };
  }, [
    transactions,
    iouPayments,
    ledgerEntries,
    rentObligations,
    rentPayments,
    cardStatements,
    savingsGoals,
    savingsEntries,
    monthKey,
    today,
  ]);

  const recent = useMemo(
    () => sortByDate(transactions, 'newest').slice(0, 4),
    [transactions],
  );

  const { summary } = view;
  const hasAnyData =
    transactions.length > 0 ||
    ledgerEntries.length > 0 ||
    rentObligations.length > 0 ||
    creditCards.length > 0 ||
    cardStatements.length > 0 ||
    savingsGoals.length > 0 ||
    savingsEntries.length > 0;

  const availableTone =
    summary.availableMinor >= 0
      ? 'text-zinc-900 dark:text-white'
      : 'text-rose-600 dark:text-rose-400';

  return (
    <div>
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase dark:text-zinc-500">
            {formatMonth(monthKey)}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">Overview</h1>
        </div>
        <span className="shrink-0 rounded-full bg-black/[0.05] px-2.5 py-1 text-[11px] font-semibold text-zinc-600 dark:bg-white/[0.08] dark:text-zinc-300">
          {summary.iouOpenCount} open IOU{summary.iouOpenCount === 1 ? '' : 's'}
        </span>
      </div>

      <section
        aria-label="Available balance"
        className="app-card mt-4 p-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
              Available
            </p>
            <p className={`tnum mt-1.5 text-3xl font-semibold tracking-tight break-words ${availableTone}`}>
              {formatMoney(summary.availableMinor, currency)}
            </p>
          </div>
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-zinc-100 text-zinc-500 dark:bg-white/[0.06] dark:text-zinc-400">
            <Icon name="wallet" className="size-4" />
          </span>
        </div>
        <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
          All income minus expenses and money moved into savings.
        </p>

        <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-zinc-50 p-2.5 dark:bg-white/[0.03]">
          <div>
            <p className="text-[9px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
              This month in
            </p>
            <p className="tnum mt-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
              {formatMoney(view.monthTotals.incomeMinor, currency)}
            </p>
          </div>
          <div>
            <p className="text-[9px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
              This month out
            </p>
            <p className="tnum mt-0.5 text-[11px] font-semibold">
              {formatMoney(view.monthTotals.expenseMinor, currency)}
            </p>
          </div>
          <div>
            <p className="text-[9px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
              Month net
            </p>
            <p
              className={[
                'tnum mt-0.5 text-[11px] font-semibold',
                view.monthNetMinor >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400',
              ].join(' ')}
            >
              {view.monthNetMinor > 0 ? '+' : ''}
              {formatMoney(view.monthNetMinor, currency)}
            </p>
          </div>
        </div>
      </section>

      <section aria-label="Debt summary" className="mt-3 grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-rose-200/70 bg-rose-50/60 p-4 dark:border-rose-400/15 dark:bg-rose-500/[0.07]">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-rose-700 dark:text-rose-300">
            <Icon name="arrowUpRight" className="size-3.5" />
            YOU OWE
          </div>
          <p
            className="tnum mt-2 text-[20px] leading-tight font-semibold tracking-tight break-words text-rose-700 dark:text-rose-300"
            title={formatMoney(summary.outstandingDebtsMinor, currency)}
          >
            {formatMoney(summary.outstandingDebtsMinor, currency)}
          </p>
          <p className="mt-1 text-[10px] text-rose-600/70 dark:text-rose-300/60">
            IOUs + card balances
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200/70 bg-emerald-50/60 p-4 dark:border-emerald-400/15 dark:bg-emerald-500/[0.07]">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-emerald-700 dark:text-emerald-300">
            <Icon name="arrowDownLeft" className="size-3.5" />
            OWED TO YOU
          </div>
          <p
            className="tnum mt-2 text-[20px] leading-tight font-semibold tracking-tight break-words text-emerald-700 dark:text-emerald-300"
            title={formatMoney(summary.iouOwedToYouMinor, currency)}
          >
            {formatMoney(summary.iouOwedToYouMinor, currency)}
          </p>
          <p className="mt-1 text-[10px] text-emerald-600/70 dark:text-emerald-300/60">
            From people
          </p>
        </div>
      </section>

      <section className="mt-4" aria-label="Module snapshot">
        <div className="grid grid-cols-2 gap-2.5">
          <ModuleCard
            href="#/rent"
            icon="building"
            title="Rent outstanding"
            value={formatMoney(view.rentOutstandingMinor, currency)}
            note={
              view.rentOverdueCount > 0
                ? `${view.rentOverdueCount} overdue`
                : view.openRentCount > 0
                  ? `${view.openRentCount} open period${view.openRentCount === 1 ? '' : 's'}`
                  : 'All paid'
            }
            tone={view.rentOverdueCount > 0 ? 'warning' : 'neutral'}
          />
          <ModuleCard
            href="#/cards"
            icon="creditCard"
            title="Card balances"
            value={formatMoney(view.cardDebtMinor, currency)}
            note={
              view.cardOverdueCount > 0
                ? `${view.cardOverdueCount} overdue`
                : view.openStatementCount > 0
                  ? `${view.openStatementCount} unpaid`
                  : creditCards.length > 0
                    ? 'All settled'
                    : 'No cards yet'
            }
            tone={view.cardOverdueCount > 0 ? 'warning' : 'neutral'}
          />
          <ModuleCard
            href="#/savings"
            icon="piggyBank"
            title="Savings"
            value={formatMoney(summary.totalSavingsMinor, currency)}
            note={
              savingsGoals.length === 0
                ? 'No goals yet'
                : `${view.reachedGoals} of ${savingsGoals.length} reached · ${view.savingsPercentValue}%`
            }
            tone="positive"
          />
          <ModuleCard
            href="#/people"
            icon="users"
            title="IOUs"
            value={formatMoney(
              summary.iouYouOweMinor + summary.iouOwedToYouMinor,
              currency,
            )}
            note={
              summary.iouOpenCount > 0
                ? `${summary.iouOpenCount} open record${summary.iouOpenCount === 1 ? '' : 's'}`
                : 'All settled'
            }
            tone="neutral"
          />
        </div>
      </section>

      {!hasAnyData ? (
        <div className="mt-6">
          <EmptyState
            icon="wallet"
            title="Your money, all in one place"
            description="Start with an income or expense in Money, or add an IOU. Every module updates the same on-device records."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => openAddForm()}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
                >
                  <Icon name="plus" className="size-4" />
                  Add IOU
                </button>
                <a
                  href="#/money"
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-4 text-sm font-semibold text-zinc-700 transition-colors hover:bg-zinc-50 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/10"
                >
                  <Icon name="coins" className="size-4" />
                  Add money
                </a>
              </div>
            }
          />
        </div>
      ) : (
        <>
          {recent.length > 0 && (
            <section className="mt-6" aria-labelledby="recent-heading">
              <div className="mb-2.5 flex items-baseline justify-between">
                <h2 id="recent-heading" className="text-sm font-semibold">
                  Recent IOUs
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
            </section>
          )}

          <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
            <Icon name="lock" className="size-3" />
            Calculated from your on-device records. Card numbers never appear here.
          </p>
        </>
      )}
    </div>
  );
}

function ModuleCard({
  href,
  icon,
  title,
  value,
  note,
  tone,
}: {
  href: string;
  icon: 'building' | 'creditCard' | 'piggyBank' | 'users';
  title: string;
  value: string;
  note: string;
  tone: 'neutral' | 'warning' | 'positive';
}) {
  return (
    <a
      href={href}
      className="app-card flex flex-col p-3.5 transition-colors hover:bg-black/[0.015] dark:hover:bg-white/[0.02]"
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={[
            'flex size-7 items-center justify-center rounded-lg',
            tone === 'positive'
              ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400'
              : tone === 'warning'
                ? 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400'
                : 'bg-zinc-100 text-zinc-500 dark:bg-white/[0.06] dark:text-zinc-400',
          ].join(' ')}
        >
          <Icon name={icon} className="size-3.5" />
        </span>
        <Icon
          name="chevronRight"
          className="size-3.5 text-zinc-300 dark:text-zinc-600"
        />
      </div>
      <p className="mt-2 text-[10px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
        {title}
      </p>
      <p className="tnum mt-0.5 truncate text-sm font-semibold">{value}</p>
      <p
        className={[
          'mt-0.5 truncate text-[10px]',
          tone === 'warning'
            ? 'font-medium text-amber-600 dark:text-amber-400'
            : 'text-zinc-500 dark:text-zinc-400',
        ].join(' ')}
      >
        {note}
      </p>
    </a>
  );
}
