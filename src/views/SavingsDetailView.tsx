import { useMemo, useState } from 'react';
import type { SavingsEntry, SavingsEntryType } from '../types';
import { useApp } from '../state/AppProvider';
import { formatDate, todayISO } from '../lib/dates';
import { formatMoney } from '../lib/money';
import {
  goalBalance,
  savingsByGoal,
  savingsEntryTotals,
  savingsPercent,
} from '../lib/finance';
import { SavingsGoalSheet, type SavingsGoalSheetState } from '../components/SavingsGoalSheet';
import { SavingsEntrySheet } from '../components/SavingsEntrySheet';
import { EmptyState } from '../components/EmptyState';
import { Icon } from '../components/Icon';

export function SavingsDetailView({ goalId }: { goalId: string }) {
  const {
    savingsGoals,
    savingsEntries,
    currency,
    deleteSavingsEntry,
    confirm,
    showToast,
  } = useApp();

  const [goalSheet, setGoalSheet] = useState<SavingsGoalSheetState | null>(null);
  const [entrySheet, setEntrySheet] = useState<{
    entry?: SavingsEntry;
    defaultType: SavingsEntryType;
  } | null>(null);

  const today = todayISO();
  const goal = savingsGoals.find((item) => item.id === goalId);

  const entries = useMemo(
    () =>
      savingsEntries
        .filter((entry) => entry.goalId === goalId)
        .sort((a, b) => {
          if (a.date !== b.date) return a.date < b.date ? 1 : -1;
          return a.createdAt < b.createdAt ? 1 : -1;
        }),
    [savingsEntries, goalId],
  );
  const totals = useMemo(() => savingsEntryTotals(entries), [entries]);
  const balances = useMemo(() => savingsByGoal(savingsEntries), [savingsEntries]);
  const balanceMinor = goal ? goalBalance(goal, balances) : 0;
  const percent = goal ? savingsPercent(balanceMinor, goal.targetMinor) : 0;
  const remainingMinor = goal ? Math.max(0, goal.targetMinor - balanceMinor) : 0;
  const reached = Boolean(goal && balanceMinor >= goal.targetMinor);
  const targetPassed = Boolean(
    goal?.targetDate && goal.targetDate < today && !reached,
  );

  async function removeEntry(entry: SavingsEntry) {
    const confirmed = await confirm({
      title: 'Delete this entry?',
      description:
        'The goal balance is recalculated. Money totals do not change because savings are transfers.',
      confirmLabel: 'Delete entry',
      tone: 'danger',
    });
    if (!confirmed) return;

    try {
      await deleteSavingsEntry(entry.id);
      showToast('Entry deleted', 'info');
    } catch {
      showToast("Couldn't delete that entry.", 'error');
    }
  }

  if (!goal) {
    return (
      <div>
        <a
          href="#/savings"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
        >
          <Icon name="arrowLeft" className="size-4" />
          All goals
        </a>
        <div className="mt-6">
          <EmptyState
            icon="piggyBank"
            title="Savings goal not found"
            description="It may have been deleted. Your other records are safe."
            action={
              <a
                href="#/savings"
                className="inline-flex h-10 items-center rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white dark:bg-white dark:text-zinc-900"
              >
                Back to savings
              </a>
            }
          />
        </div>
      </div>
    );
  }

  return (
    <div>
      <a
        href="#/savings"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
      >
        <Icon name="arrowLeft" className="size-4" />
        All goals
      </a>

      <div className="mt-3 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-semibold tracking-tight">{goal.name}</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            {goal.targetDate ? `Target ${formatDate(goal.targetDate)}` : 'No target date'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setGoalSheet({ mode: 'edit', goal })}
          className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/10"
        >
          <Icon name="edit" className="size-4" />
          Edit
        </button>
      </div>

      <section className="app-card mt-4 p-4" aria-label="Savings goal summary">
        <div className="flex items-baseline justify-between gap-3">
          <p className="tnum text-2xl font-semibold tracking-tight">
            {formatMoney(balanceMinor, currency)}
          </p>
          <span className="tnum text-sm font-semibold text-zinc-500 dark:text-zinc-400">
            {percent}%
          </span>
        </div>
        <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
          of {formatMoney(goal.targetMinor, currency)} target
        </p>

        <div
          role="progressbar"
          aria-label={`${goal.name} progress`}
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          className="mt-2.5 h-2 overflow-hidden rounded-full bg-black/[0.07] dark:bg-white/10"
        >
          <div
            className={[
              'h-full rounded-full',
              reached ? 'bg-emerald-500' : 'bg-emerald-400/80 dark:bg-emerald-400/70',
            ].join(' ')}
            style={{ width: `${percent}%` }}
          />
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-zinc-50 p-2.5 text-center dark:bg-white/[0.03]">
          <div>
            <p className="text-[9px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
              Added
            </p>
            <p className="tnum mt-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
              {formatMoney(totals.contributionsMinor, currency)}
            </p>
          </div>
          <div>
            <p className="text-[9px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
              Withdrawn
            </p>
            <p className="tnum mt-0.5 text-[11px] font-semibold">
              {formatMoney(totals.withdrawalsMinor, currency)}
            </p>
          </div>
          <div>
            <p className="text-[9px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
              Left
            </p>
            <p className="tnum mt-0.5 text-[11px] font-semibold">
              {reached ? 'Reached' : formatMoney(remainingMinor, currency)}
            </p>
          </div>
        </div>

        {targetPassed && (
          <p className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-[11px] font-medium text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
            <Icon name="alertTriangle" className="mt-0.5 size-3.5 shrink-0" />
            The target date has passed but this goal is still growing.
          </p>
        )}

        {reached && (
          <p className="mt-3 flex items-start gap-2 rounded-xl bg-emerald-50 px-3 py-2.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
            <Icon name="check" className="mt-0.5 size-3.5 shrink-0" />
            Goal reached. Keep contributing or withdraw whenever you need it.
          </p>
        )}

        {goal.description && (
          <p className="mt-3 border-t border-black/[0.06] pt-3 text-xs leading-relaxed whitespace-pre-wrap text-zinc-600 dark:border-white/[0.08] dark:text-zinc-300">
            {goal.description}
          </p>
        )}
      </section>

      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={() => setEntrySheet({ defaultType: 'contribution' })}
          className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-zinc-900 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          <Icon name="plus" className="size-4" />
          Add money
        </button>
        <button
          type="button"
          onClick={() => setEntrySheet({ defaultType: 'withdrawal' })}
          disabled={balanceMinor <= 0}
          title={balanceMinor <= 0 ? 'Nothing to withdraw yet' : undefined}
          className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white text-sm font-semibold text-zinc-700 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/10"
        >
          <Icon name="arrowUpRight" className="size-4" />
          Withdraw
        </button>
      </div>

      <p className="mt-2 flex items-start gap-1.5 text-[10px] text-zinc-400 dark:text-zinc-500">
        <Icon name="info" className="mt-0.5 size-3 shrink-0" />
        Transfers in and out of savings never appear as spending in Money.
      </p>

      <section className="mt-5" aria-labelledby="savings-history-heading">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="savings-history-heading" className="text-sm font-semibold">
            History
          </h2>
          <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
            {entries.length}
          </span>
        </div>

        {entries.length === 0 ? (
          <p className="app-card mt-2 px-4 py-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
            No contributions yet. Add money to start growing this goal.
          </p>
        ) : (
          <ul className="mt-2 space-y-2">
            {entries.map((entry) => {
              const contribution = entry.type === 'contribution';
              return (
                <li key={entry.id} className="app-card flex items-center gap-2 p-3">
                  <span
                    className={[
                      'flex size-8 shrink-0 items-center justify-center rounded-lg',
                      contribution
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'
                        : 'bg-zinc-100 text-zinc-500 dark:bg-white/10 dark:text-zinc-400',
                    ].join(' ')}
                  >
                    <Icon
                      name={contribution ? 'arrowDownLeft' : 'arrowUpRight'}
                      className="size-4"
                    />
                  </span>

                  <button
                    type="button"
                    onClick={() => setEntrySheet({ entry, defaultType: entry.type })}
                    className="min-w-0 flex-1 text-left"
                  >
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="truncate text-xs font-semibold">
                        {contribution ? 'Contribution' : 'Withdrawal'}
                      </span>
                      <span
                        className={[
                          'tnum shrink-0 text-xs font-semibold',
                          contribution
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-zinc-700 dark:text-zinc-200',
                        ].join(' ')}
                      >
                        {contribution ? '+' : '−'}
                        {formatMoney(entry.amountMinor, currency)}
                      </span>
                    </span>
                    <span className="mt-0.5 block truncate text-[10px] text-zinc-400 dark:text-zinc-500">
                      {formatDate(entry.date)}
                      {entry.note ? ` · ${entry.note}` : ''}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void removeEntry(entry)}
                    aria-label={`Delete ${contribution ? 'contribution' : 'withdrawal'} on ${formatDate(entry.date)}`}
                    className="flex size-8 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                  >
                    <Icon name="trash" className="size-3.5" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {goalSheet && <SavingsGoalSheet state={goalSheet} onClose={() => setGoalSheet(null)} />}

      {entrySheet && (
        <SavingsEntrySheet
          goal={goal}
          entry={entrySheet.entry}
          defaultType={entrySheet.defaultType}
          onClose={() => setEntrySheet(null)}
        />
      )}
    </div>
  );
}
