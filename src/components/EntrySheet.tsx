import { useState, type FormEvent } from 'react';
import type { Frequency, LedgerEntry, LedgerType, PaymentMethod } from '../types';
import { useApp } from '../state/AppProvider';
import { todayISO, isValidISODate } from '../lib/dates';
import { amountToInput, currencySymbol, parseAmountToMinor } from '../lib/money';
import {
  FREQUENCIES,
  PAYMENT_METHODS,
  categoriesFor,
  defaultCategory,
} from '../lib/categories';
import { Modal } from './Modal';
import { Icon } from './Icon';

export type EntrySheetState =
  | { mode: 'add'; repeat?: boolean }
  | { mode: 'edit'; entry: LedgerEntry };

interface EntrySheetProps {
  state: EntrySheetState;
  onClose: () => void;
}

export function EntrySheet({ state, onClose }: EntrySheetProps) {
  const {
    currency,
    addLedgerEntry,
    updateLedgerEntry,
    deleteLedgerEntry,
    createRecurringRule,
    confirm,
    showToast,
  } = useApp();

  const editing = state.mode === 'edit' ? state.entry : null;
  const [type, setType] = useState<LedgerType>(editing?.type ?? 'expense');
  const [amount, setAmount] = useState(editing ? amountToInput(editing.amountMinor) : '');
  const [category, setCategory] = useState(editing?.category ?? defaultCategory('expense'));
  const [date, setDate] = useState(editing?.date ?? todayISO());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    editing?.paymentMethod ?? 'cash',
  );
  const [note, setNote] = useState(editing?.note ?? '');
  const [repeat, setRepeat] = useState(state.mode === 'add' && state.repeat === true);
  const [frequency, setFrequency] = useState<Frequency>('monthly');
  const [endDate, setEndDate] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  function changeType(next: LedgerType) {
    if (next === type) return;
    setType(next);
    setCategory(defaultCategory(next));
    setError('');
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;

    const amountMinor = parseAmountToMinor(amount);
    if (!amountMinor) {
      setError('Enter an amount greater than zero.');
      return;
    }
    const cleanCategory = category.trim();
    if (!cleanCategory) {
      setError('Choose or type a category.');
      return;
    }
    if (!isValidISODate(date)) {
      setError('Choose a valid date.');
      return;
    }
    if (repeat && endDate && endDate < date) {
      setError('The end date cannot be before the start date.');
      return;
    }

    setError('');
    setSaving(true);
    try {
      if (editing) {
        await updateLedgerEntry(editing.id, {
          type,
          amountMinor,
          category: cleanCategory,
          date,
          paymentMethod,
          note,
        });
        showToast('Entry updated');
      } else if (repeat) {
        const { entries } = await createRecurringRule({
          type,
          amountMinor,
          category: cleanCategory,
          paymentMethod,
          note,
          frequency,
          interval: 1,
          startDate: date,
          endDate: endDate || null,
        });
        showToast(
          entries > 0
            ? `Recurring entry saved · ${entries} ${entries === 1 ? 'entry' : 'entries'} added`
            : 'Recurring entry saved',
        );
      } else {
        await addLedgerEntry({
          type,
          amountMinor,
          category: cleanCategory,
          date,
          paymentMethod,
          note,
        });
        showToast(type === 'income' ? 'Income added' : 'Expense added');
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
    if (!editing || editing.source === 'rent') return;

    const confirmed = await confirm({
      title: 'Delete this entry?',
      description: 'This removes it from your ledger. This cannot be undone.',
      confirmLabel: 'Delete entry',
      tone: 'danger',
    });
    if (!confirmed) return;

    setSaving(true);
    try {
      await deleteLedgerEntry(editing.id);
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
      title={editing ? 'Edit entry' : repeat ? 'New recurring entry' : 'Add entry'}
      description={
        editing
          ? 'Change this ledger entry only.'
          : 'Record income or spending in your local ledger.'
      }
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
            form="entry-form"
            disabled={saving}
            className="h-11 flex-[1.6] rounded-xl bg-zinc-900 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            {saving
              ? 'Saving…'
              : editing
                ? 'Save changes'
                : repeat
                  ? 'Save & repeat'
                  : 'Add entry'}
          </button>
        </div>
      }
    >
      <form id="entry-form" onSubmit={(event) => void handleSubmit(event)} className="space-y-4 pt-1">
        <div
          className="grid grid-cols-2 gap-1 rounded-xl bg-zinc-100 p-1 dark:bg-white/[0.05]"
          role="group"
          aria-label="Entry type"
        >
          {(['expense', 'income'] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => changeType(option)}
              aria-pressed={type === option}
              className={[
                'flex h-10 items-center justify-center gap-1.5 rounded-lg text-sm font-semibold transition-colors',
                type === option
                  ? option === 'income'
                    ? 'bg-white text-emerald-700 shadow-sm dark:bg-zinc-700 dark:text-emerald-300'
                    : 'bg-white text-rose-700 shadow-sm dark:bg-zinc-700 dark:text-rose-300'
                  : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200',
              ].join(' ')}
            >
              <Icon name={option === 'income' ? 'arrowDownLeft' : 'arrowUpRight'} className="size-4" />
              {option === 'income' ? 'Income' : 'Expense'}
            </button>
          ))}
        </div>

        <div>
          <label htmlFor="entry-amount" className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
            Amount
          </label>
          <div className="relative mt-1.5">
            <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-sm font-semibold text-zinc-400 dark:text-zinc-500">
              {currencySymbol(currency)}
            </span>
            <input
              id="entry-amount"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0.00"
              value={amount}
              onChange={(event) => {
                setAmount(event.target.value);
                setError('');
              }}
              className="tnum h-14 w-full rounded-2xl border border-zinc-200 bg-white pr-4 pl-12 text-2xl font-semibold text-zinc-900 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:focus:border-white/20 dark:focus:ring-white/10"
            />
          </div>
        </div>

        <div>
          <label htmlFor="entry-category" className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
            Category
          </label>
          <input
            id="entry-category"
            list="entry-categories"
            autoComplete="off"
            value={category}
            onChange={(event) => {
              setCategory(event.target.value);
              setError('');
            }}
            className="mt-1.5 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3.5 text-sm text-zinc-900 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:focus:border-white/20 dark:focus:ring-white/10"
          />
          <datalist id="entry-categories">
            {categoriesFor(type).map((option) => (
              <option key={option} value={option} />
            ))}
          </datalist>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="entry-date" className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
              Date
            </label>
            <input
              id="entry-date"
              type="date"
              value={date}
              onChange={(event) => {
                setDate(event.target.value);
                setError('');
              }}
              className="mt-1.5 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-900 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:focus:border-white/20 dark:focus:ring-white/10"
            />
          </div>
          <div>
            <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">Paid with</span>
            <select
              aria-label="Payment method"
              value={paymentMethod}
              onChange={(event) => setPaymentMethod(event.target.value as PaymentMethod)}
              className="mt-1.5 h-11 w-full rounded-xl border border-zinc-200 bg-white px-2.5 text-sm text-zinc-900 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:focus:border-white/20 dark:focus:ring-white/10"
            >
              {PAYMENT_METHODS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="entry-note" className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
            Note <span className="font-normal text-zinc-400 dark:text-zinc-500">(optional)</span>
          </label>
          <textarea
            id="entry-note"
            rows={2}
            maxLength={500}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="What was this for?"
            className="mt-1.5 w-full resize-none rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-white/20 dark:focus:ring-white/10"
          />
        </div>

        {!editing && (
          <div className="rounded-xl border border-black/[0.06] p-3 dark:border-white/[0.08]">
            <button
              type="button"
              role="switch"
              aria-checked={repeat}
              onClick={() => setRepeat((value) => !value)}
              className="flex w-full items-center justify-between gap-3 text-left"
            >
              <span>
                <span className="block text-sm font-semibold">Repeat this entry</span>
                <span className="mt-0.5 block text-xs text-zinc-500 dark:text-zinc-400">
                  Adds future entries automatically, once each period.
                </span>
              </span>
              <span
                className={[
                  'relative h-6 w-10 shrink-0 rounded-full transition-colors',
                  repeat ? 'bg-emerald-500' : 'bg-zinc-300 dark:bg-zinc-600',
                ].join(' ')}
              >
                <span
                  className={[
                    'absolute top-0.5 size-5 rounded-full bg-white shadow transition-transform',
                    repeat ? 'translate-x-4.5' : 'translate-x-0.5',
                  ].join(' ')}
                />
              </span>
            </button>

            {repeat && (
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="entry-frequency"
                    className="text-xs font-semibold text-zinc-600 dark:text-zinc-300"
                  >
                    Repeats
                  </label>
                  <select
                    id="entry-frequency"
                    value={frequency}
                    onChange={(event) => setFrequency(event.target.value as Frequency)}
                    className="mt-1.5 h-11 w-full rounded-xl border border-zinc-200 bg-white px-2.5 text-sm text-zinc-900 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:focus:border-white/20 dark:focus:ring-white/10"
                  >
                    {FREQUENCIES.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="entry-end-date"
                    className="text-xs font-semibold text-zinc-600 dark:text-zinc-300"
                  >
                    Until <span className="font-normal text-zinc-400 dark:text-zinc-500">(optional)</span>
                  </label>
                  <input
                    id="entry-end-date"
                    type="date"
                    min={date}
                    value={endDate}
                    onChange={(event) => setEndDate(event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-900 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:focus:border-white/20 dark:focus:ring-white/10"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {error && (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-xl bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-700 dark:bg-rose-500/10 dark:text-rose-300"
          >
            <Icon name="alertTriangle" className="mt-0.5 size-3.5 shrink-0" />
            {error}
          </p>
        )}

        {editing && editing.source !== 'rent' && (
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

        {editing?.source === 'rent' && (
          <p className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-xs font-medium text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
            <Icon name="info" className="mt-0.5 size-3.5 shrink-0" />
            This expense was created by a rent payment. Change it from the Rent module.
          </p>
        )}
      </form>
    </Modal>
  );
}
