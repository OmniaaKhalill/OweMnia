import { useState, type FormEvent } from 'react';
import type { SavingsGoal } from '../types';
import { useApp } from '../state/AppProvider';
import { amountToInput, currencySymbol, parseAmountToMinor } from '../lib/money';
import { navigate } from '../lib/router';
import { Modal } from './Modal';
import { Icon } from './Icon';

export type SavingsGoalSheetState =
  | { mode: 'add' }
  | { mode: 'edit'; goal: SavingsGoal };

export function SavingsGoalSheet({
  state,
  onClose,
}: {
  state: SavingsGoalSheetState;
  onClose: () => void;
}) {
  const {
    addSavingsGoal,
    updateSavingsGoal,
    deleteSavingsGoal,
    savingsEntries,
    currency,
    confirm,
    showToast,
  } = useApp();

  const editing = state.mode === 'edit' ? state.goal : null;
  const entryCount = editing
    ? savingsEntries.filter((entry) => entry.goalId === editing.id).length
    : 0;

  const [name, setName] = useState(editing?.name ?? '');
  const [description, setDescription] = useState(editing?.description ?? '');
  const [target, setTarget] = useState(
    editing ? amountToInput(editing.targetMinor) : '',
  );
  const [targetDate, setTargetDate] = useState(editing?.targetDate ?? '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;

    const cleanName = name.replace(/\s+/g, ' ').trim();
    if (!cleanName) {
      setError('Give this goal a name, for example “Emergency fund”.');
      return;
    }
    const targetMinor = parseAmountToMinor(target);
    if (targetMinor === null) {
      setError('Enter a target amount greater than zero.');
      return;
    }
    if (targetDate && !/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
      setError('Choose a valid target date or leave it empty.');
      return;
    }

    setError('');
    setSaving(true);
    try {
      const input = {
        name: cleanName,
        description,
        targetMinor,
        targetDate: targetDate || null,
      };
      if (editing) {
        await updateSavingsGoal(editing.id, input);
        showToast('Goal updated');
      } else {
        await addSavingsGoal(input);
        showToast('Goal created');
      }
      onClose();
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : 'Could not save this goal.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!editing) return;

    const confirmed = await confirm({
      title: `Delete ${editing.name}?`,
      description:
        entryCount === 0
          ? 'The goal is removed. Money totals do not change because savings are transfers.'
          : `The goal and its ${entryCount} ${
              entryCount === 1 ? 'entry' : 'entries'
            } are removed. Money totals do not change because savings are transfers.`,
      confirmLabel: 'Delete goal',
      tone: 'danger',
    });
    if (!confirmed) return;

    setSaving(true);
    try {
      await deleteSavingsGoal(editing.id);
      showToast('Savings goal deleted', 'info');
      onClose();
      navigate('/savings');
    } catch {
      setError('Could not delete this goal.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      title={editing ? 'Edit savings goal' : 'New savings goal'}
      description="Savings are transfers: they change your balance, not your spending."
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
            form="savings-goal-form"
            disabled={saving}
            className="h-11 flex-[1.6] rounded-xl bg-zinc-900 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            {saving ? 'Saving…' : editing ? 'Save changes' : 'Create goal'}
          </button>
        </div>
      }
    >
      <form
        id="savings-goal-form"
        onSubmit={(event) => void handleSubmit(event)}
        className="space-y-4 pt-1"
      >
        <div>
          <label
            htmlFor="savings-goal-name"
            className="text-xs font-semibold text-zinc-600 dark:text-zinc-300"
          >
            Goal name
          </label>
          <input
            id="savings-goal-name"
            autoComplete="off"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setError('');
            }}
            placeholder="Emergency fund, car, travel…"
            className="mt-1.5 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-white/20 dark:focus:ring-white/10"
          />
        </div>

        <div>
          <label
            htmlFor="savings-goal-description"
            className="text-xs font-semibold text-zinc-600 dark:text-zinc-300"
          >
            Description{' '}
            <span className="font-normal text-zinc-400 dark:text-zinc-500">(optional)</span>
          </label>
          <textarea
            id="savings-goal-description"
            rows={2}
            maxLength={500}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="What are you saving for?"
            className="mt-1.5 w-full resize-none rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-white/20 dark:focus:ring-white/10"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="savings-goal-target"
              className="text-xs font-semibold text-zinc-600 dark:text-zinc-300"
            >
              Target amount
            </label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[11px] font-semibold text-zinc-400 dark:text-zinc-500">
                {currencySymbol(currency)}
              </span>
              <input
                id="savings-goal-target"
                inputMode="decimal"
                autoComplete="off"
                placeholder="0.00"
                value={target}
                onChange={(event) => {
                  setTarget(event.target.value);
                  setError('');
                }}
                className="tnum h-11 w-full rounded-xl border border-zinc-200 bg-white pr-3 pl-9 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-white/20 dark:focus:ring-white/10"
              />
            </div>
          </div>
          <div>
            <label
              htmlFor="savings-goal-date"
              className="text-xs font-semibold text-zinc-600 dark:text-zinc-300"
            >
              Target date{' '}
              <span className="font-normal text-zinc-400 dark:text-zinc-500">(optional)</span>
            </label>
            <input
              id="savings-goal-date"
              type="date"
              value={targetDate}
              onChange={(event) => {
                setTargetDate(event.target.value);
                setError('');
              }}
              className="mt-1.5 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-900 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:focus:border-white/20 dark:focus:ring-white/10"
            />
          </div>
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

        {editing && (
          <button
            type="button"
            onClick={() => void handleDelete()}
            disabled={saving}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-50 disabled:opacity-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
          >
            <Icon name="trash" className="size-3.5" />
            Delete goal
          </button>
        )}
      </form>
    </Modal>
  );
}
