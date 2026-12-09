import { useMemo, useState } from 'react';
import type { SavingsGoal } from '../types';
import { useApp } from '../state/AppProvider';
import { formatDate, todayISO } from '../lib/dates';
import { formatMoney } from '../lib/money';
import {
  goalBalance,
  savingsBalance,
  savingsByGoal,
  savingsPercent,
} from '../lib/finance';
import { SavingsGoalSheet, type SavingsGoalSheetState } from '../components/SavingsGoalSheet';
import { EmptyState } from '../components/EmptyState';
import { Icon } from '../components/Icon';

export function SavingsView() {
  const { savingsGoals, savingsEntries, currency } = useApp();
  const [sheet, setSheet] = useState<SavingsGoalSheetState | null>(null);
  const today = todayISO();

  const balances = useMemo(() => savingsByGoal(savingsEntries), [savingsEntries]);
  const stats = useMemo(() => {
    const totalSavedMinor = savingsBalance(savingsEntries);
    const totalTargetMinor = savingsGoals.reduce(
      (sum, goal) => sum + goal.targetMinor,
      0,
    );
    const reachedCount = savingsGoals.filter(
      (goal) => goalBalance(goal, balances) >= goal.targetMinor,
    ).length;

    return {
      totalSavedMinor,
      totalTargetMinor,
      reachedCount,
      overallPercent: savingsPercent(totalSavedMinor, totalTargetMinor),
    };
  }, [savingsEntries, savingsGoals, balances]);

  const sortedGoals = useMemo(
    () => [...savingsGoals].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [savingsGoals],
  );

  return (
    <div>
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Savings</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Goals that grow one transfer at a time.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setSheet({ mode: 'add' })}
          className="hidden h-10 shrink-0 items-center gap-1.5 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white hover:bg-zinc-800 sm:inline-flex dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          <Icon name="plus" className="size-4" />
          New goal
        </button>
      </div>

      {savingsGoals.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon="piggyBank"
            title="No savings goals yet"
            description="Create a goal, then add contributions and withdrawals. Savings are transfers, so they never count as spending in Money."
            action={
              <button
                type="button"
                onClick={() => setSheet({ mode: 'add' })}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                <Icon name="plus" className="size-4" />
                New goal
              </button>
            }
          />
        </div>
      ) : (
        <>
          <section className="mt-4 grid grid-cols-2 gap-3" aria-label="Savings summary">
            <div className="app-card p-3.5">
              <p className="text-[10px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
                Total saved
              </p>
              <p className="tnum mt-1 text-base font-semibold break-words">
                {formatMoney(stats.totalSavedMinor, currency)}
              </p>
              <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                Across {savingsGoals.length} {savingsGoals.length === 1 ? 'goal' : 'goals'}
              </p>
            </div>
            <div className="app-card p-3.5">
              <p className="text-[10px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
                Goals reached
              </p>
              <p className="tnum mt-1 text-base font-semibold break-words">
                {stats.reachedCount} of {savingsGoals.length}
              </p>
              <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                {stats.reachedCount === savingsGoals.length
                  ? 'Every goal is reached'
                  : `${savingsGoals.length - stats.reachedCount} still growing`}
              </p>
            </div>
          </section>

          <div className="mt-3 rounded-xl bg-zinc-50 px-3.5 py-2.5 dark:bg-white/[0.03]">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="text-zinc-500 dark:text-zinc-400">Overall progress</span>
              <span className="tnum font-semibold">{stats.overallPercent}%</span>
            </div>
            <div
              role="progressbar"
              aria-label="Overall savings progress"
              aria-valuenow={stats.overallPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-black/[0.07] dark:bg-white/10"
            >
              <div
                className="h-full rounded-full bg-emerald-500"
                style={{ width: `${stats.overallPercent}%` }}
              />
            </div>
          </div>

          <section className="mt-5" aria-labelledby="savings-list-heading">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="savings-list-heading" className="text-sm font-semibold">
                Your goals
              </h2>
              <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
                {savingsGoals.length}
              </span>
            </div>

            <div className="mt-2 space-y-2.5">
              {sortedGoals.map((goal) => (
                <GoalCard
                  key={goal.id}
                  goal={goal}
                  balanceMinor={goalBalance(goal, balances)}
                  currency={currency}
                  today={today}
                />
              ))}
            </div>
          </section>
        </>
      )}

      <button
        type="button"
        onClick={() => setSheet({ mode: 'add' })}
        aria-label="New savings goal"
        className="fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 flex size-14 items-center justify-center rounded-full bg-zinc-900 text-white shadow-lg shadow-black/20 transition-colors hover:bg-zinc-800 md:hidden dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
      >
        <Icon name="plus" className="size-6" />
      </button>

      {sheet && <SavingsGoalSheet state={sheet} onClose={() => setSheet(null)} />}
    </div>
  );
}

function GoalCard({
  goal,
  balanceMinor,
  currency,
  today,
}: {
  goal: SavingsGoal;
  balanceMinor: number;
  currency: string;
  today: string;
}) {
  const percent = savingsPercent(balanceMinor, goal.targetMinor);
  const reached = balanceMinor >= goal.targetMinor;
  const targetPassed = Boolean(goal.targetDate && goal.targetDate < today && !reached);

  return (
    <a
      href={`#/savings/${encodeURIComponent(goal.id)}`}
      className="app-card block p-4 transition-colors hover:bg-black/[0.015] dark:hover:bg-white/[0.02]"
    >
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
          <Icon name="piggyBank" className="size-5" />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <p className="truncate text-sm font-semibold">{goal.name}</p>
            {reached && (
              <span className="shrink-0 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                Reached
              </span>
            )}
            {targetPassed && (
              <span className="shrink-0 rounded-full bg-amber-50 px-1.5 py-0.5 text-[9px] font-semibold text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
                Past date
              </span>
            )}
          </div>
          <p className="mt-0.5 truncate text-[11px] text-zinc-500 dark:text-zinc-400">
            {goal.targetDate ? `Target ${formatDate(goal.targetDate)}` : 'No target date'}
            {goal.description ? ` · ${goal.description}` : ''}
          </p>

          <div
            role="progressbar"
            aria-label={`${goal.name} progress`}
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
            className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/[0.07] dark:bg-white/10"
          >
            <div
              className={[
                'h-full rounded-full',
                reached ? 'bg-emerald-500' : 'bg-emerald-400/80 dark:bg-emerald-400/70',
              ].join(' ')}
              style={{ width: `${percent}%` }}
            />
          </div>

          <div className="mt-1.5 flex items-baseline justify-between gap-3">
            <p className="tnum truncate text-[11px] font-medium text-zinc-600 dark:text-zinc-300">
              {formatMoney(balanceMinor, currency)}{' '}
              <span className="font-normal text-zinc-400 dark:text-zinc-500">
                of {formatMoney(goal.targetMinor, currency)}
              </span>
            </p>
            <span className="tnum shrink-0 text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
              {percent}%
            </span>
          </div>
        </div>

        <Icon
          name="chevronRight"
          className="mt-2 size-4 shrink-0 text-zinc-300 dark:text-zinc-600"
        />
      </div>
    </a>
  );
}
