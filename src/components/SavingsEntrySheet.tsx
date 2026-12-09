import { useMemo, useState, type FormEvent } from 'react';
import type { SavingsEntry, SavingsEntryType, SavingsGoal } from '../types';
import { useApp } from '../state/AppProvider';
import { todayISO } from '../lib/dates';
import { amountToInput, currencySymbol, formatMoney, parseAmountToMinor } from '../lib/money';
import { savingsBalance } from '../lib/finance';
import { Modal } from './Modal';
import { Icon } from './Icon';

interface SavingsEntrySheetProps {
  goal: SavingsGoal;
  entry?: SavingsEntry;
  defaultType?: SavingsEntryType;
  onClose: () => void;
}

export function SavingsEntrySheet({
  goal,
  entry,
  defaultType = 'contribution',
  onClose,
}: SavingsEntrySheetProps) {
  const {
    savingsEntries,
    addSavingsEntry,
    updateSavingsEntry,
    deleteSavingsEntry,
    currency,
    confirm,
    showToast,
  } = useApp();

  const [type, setType] = useState<SavingsEntryType>(entry?.type ?? defaultType);
  const [amount, setAmount] = useState(entry ? amountToInput(entry.amountMinor) : '');
  const [date, setDate] = useState(entry?.date ?? todayISO());
  const [note, setNote] = useState(entry?.note ?? '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const availableMinor = useMemo(
    () =>
      savingsBalance(
        savingsEntries.filter(
          (item) => item.goalId === goal.id && item.id !== entry?.id,
        ),
      ),
    [savingsEntries, goal.id, entry?.id],
  );
  const currentMinor = useMemo(
    () =>
      savingsBalance(savingsEntries.filter((item) => item.goalId === goal.id)),
    [savingsEntries, goal.id],
  );

  const withdrawal = type === 'withdrawal';

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;

    const amountMinor = parseAmountToMinor(amount);
    if (amountMinor === null) {
      setError('Enter an amount greater than zero.');
      return;
    }
    if (withdrawal && amountMinor > availableMinor) {
      setError(
        availableMinor <= 0
          ? 'This goal has no money to withdraw.'
          : `You can withdraw at most ${formatMoney(availableMinor, currency)} from this goal.`,
      );
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setError('Choose a valid date.');
      return;
    }

    setError('');
    setSaving(true);
    try {
      const input = { type, amountMinor, date, note };
      if (entry) {
        await updateSavingsEntry(entry.id, input);
        showToast('Entry updated');
      } else {
        await addSavingsEntry(goal.id, input);
        showToast(withdrawal ? 'Withdrawal recorded' : 'Contribution recorded');
      }
      onClose();
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : 'Could not save this entry.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!entry) return;

    const confirmed = await confirm({
      title: 'Delete this entry?',
      description:
        'The goal balance is recalculated. Money totals do not change because savings are transfers.',
      confirmLabel: 'Delete entry',
      tone: 'danger',
    });
    if (!confirmed) return;

    setSaving(true);
    try {
      await deleteSavingsEntry(entry.id);
      showToast('Entry deleted', 'info');
      onClose();
    } catch {
      setError('Could not delete this entry.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      title={entry ? 'Edit savings entry' : withdrawal ? 'Withdraw from goal' : 'Add to goal'}
      description={`${goal.name} · saved ${formatMoney(currentMinor, currency)}`}
      onClose={onClose}
      variant="sheet"
      footer={
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="h-11 flex-1 rounded-xl border border-zinc-200 bg-white text-sm font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/10"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="savings-entry-form"
            disabled={saving}
            className="h-11 flex-[1.6] rounded-xl bg-zinc-900 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            {saving ? 'Saving…' : entry ? 'Save changes' : withdrawal ? 'Withdraw' : 'Add money'}
          </button>
        </div>
      }
    >
      <form
        id="savings-entry-form"
        onSubmit={(event) => void handleSubmit(event)}
        className="space-y-4 pt-1"
      >
        <div>
          <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">Type</span>
          <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-xl bg-zinc-100 p-1 dark:bg-white/[0.06]">
            {(
              [
                { value: 'contribution', label: 'Contribution' },
                { value: 'withdrawal', label: 'Withdrawal' },
              ] as const
            ).map((option) => {
              const selected = type === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    setType(option.value);
                    setError('');
                  }}
                  className={[
                    'h-9 rounded-lg text-xs font-semibold transition-colors',
                    selected
                      ? 'bg-white text-zinc-900 shadow-sm dark:bg-white/15 dark:text-white'
                      : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200',
                  ].join(' ')}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <label
                htmlFor="savings-entry-amount"
                className="text-xs font-semibold text-zinc-600 dark:text-zinc-300"
              >
                Amount
              </label>
              {withdrawal && availableMinor > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setAmount(amountToInput(availableMinor));
                    setError('');
                  }}
                  className="text-[10px] font-semibold text-zinc-500 underline-offset-2 hover:underline dark:text-zinc-400"
                >
                  Use full balance
                </button>
              )}
            </div>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[11px] font-semibold text-zinc-400 dark:text-zinc-500">
                {currencySymbol(currency)}
              </span>
              <input
                id="savings-entry-amount"
                inputMode="decimal"
                autoComplete="off"
                placeholder="0.00"
                value={amount}
                onChange={(event) => {
                  setAmount(event.target.value);
                  setError('');
                }}
                className="tnum h-11 w-full rounded-xl border border-zinc-200 bg-white pr-3 pl-9 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-white/20 dark:focus:ring-white/10"
              />
            </div>
          </div>
          <div>
            <label
              htmlFor="savings-entry-date"
              className="text-xs font-semibold text-zinc-600 dark:text-zinc-300"
            >
              Date
            </label>
            <input
              id="savings-entry-date"
              type="date"
              value={date}
              onChange={(event) => {
                setDate(event.target.value);
                setError('');
              }}
              className="mt-1.5 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-900 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:focus:border-white/20 dark:focus:ring-white/10"
            />
          </div>
        </div>

        {withdrawal && (
          <p className="flex items-start gap-2 rounded-xl bg-zinc-50 px-3 py-2.5 text-xs text-zinc-500 dark:bg-white/[0.03] dark:text-zinc-400">
            <Icon name="info" className="mt-0.5 size-3.5 shrink-0" />
            Available to withdraw from this goal:{' '}
            <span className="font-semibold text-zinc-700 dark:text-zinc-200">
              {formatMoney(availableMinor, currency)}
            </span>
          </p>
        )}

        <div>
          <label
            htmlFor="savings-entry-note"
            className="text-xs font-semibold text-zinc-600 dark:text-zinc-300"
          >
            Note <span className="font-normal text-zinc-400 dark:text-zinc-500">(optional)</span>
          </label>
          <textarea
            id="savings-entry-note"
            rows={2}
            maxLength={500}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Anything you want to remember about this transfer."
            className="mt-1.5 w-full resize-none rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-white/20 dark:focus:ring-white/10"
          />
        </div>

        {error && (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-xl bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-700 dark:bg-rose-500/10 dark:text-rose-300"
          >
            <Icon name="alertTriangle" className="mt-0.5 size-3.5 shrink-0" />
            {error}
          </p>
        )}

        {entry && (
          <button
            type="button"
            onClick={() => void handleDelete()}
            disabled={saving}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-50 disabled:opacity-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
          >
            <Icon name="trash" className="size-3.5" />
            Delete entry
          </button>
        )}
      </form>
    </Modal>
  );
}
