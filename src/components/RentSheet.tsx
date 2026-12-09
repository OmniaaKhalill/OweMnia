import { useState, type FormEvent } from 'react';
import type { Frequency, Rent } from '../types';
import { useApp } from '../state/AppProvider';
import { isValidISODate, todayISO } from '../lib/dates';
import { amountToInput, currencySymbol, parseAmountToMinor } from '../lib/money';
import { FREQUENCIES } from '../lib/categories';
import { navigate } from '../lib/router';
import { Modal } from './Modal';
import { Icon } from './Icon';

export type RentSheetState =
  | { mode: 'add' }
  | { mode: 'edit'; rent: Rent };

interface RentSheetProps {
  state: RentSheetState;
  onClose: () => void;
}

export function RentSheet({ state, onClose }: RentSheetProps) {
  const { currency, addRent, updateRent, deleteRent, confirm, showToast } = useApp();
  const editing = state.mode === 'edit' ? state.rent : null;

  const [name, setName] = useState(editing?.name ?? '');
  const [amount, setAmount] = useState(editing ? amountToInput(editing.amountMinor) : '');
  const [frequency, setFrequency] = useState<Frequency>(editing?.frequency ?? 'monthly');
  const [dueDay, setDueDay] = useState(String(editing?.dueDay ?? Number(todayISO().slice(8, 10))));
  const [startDate, setStartDate] = useState(editing?.startDate ?? todayISO());
  const [endDate, setEndDate] = useState(editing?.endDate ?? '');
  const [notes, setNotes] = useState(editing?.notes ?? '');
  const [active, setActive] = useState(editing?.active ?? true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;

    const cleanName = name.replace(/\s+/g, ' ').trim();
    if (!cleanName) {
      setError('Give this rent a name, for example “Flat” or “Office”.');
      return;
    }
    const amountMinor = parseAmountToMinor(amount);
    if (!amountMinor) {
      setError('Enter an amount greater than zero.');
      return;
    }
    if (!isValidISODate(startDate)) {
      setError('Choose a valid start date.');
      return;
    }
    if (endDate && (!isValidISODate(endDate) || endDate < startDate)) {
      setError('The end date must be on or after the start date.');
      return;
    }

    let parsedDueDay: number | null = null;
    if (frequency === 'monthly') {
      parsedDueDay = Math.trunc(Number(dueDay));
      if (!Number.isFinite(parsedDueDay) || parsedDueDay < 1 || parsedDueDay > 31) {
        setError('The due day must be between 1 and 31.');
        return;
      }
    }

    setError('');
    setSaving(true);
    try {
      const input = {
        name: cleanName,
        amountMinor,
        frequency,
        dueDay: parsedDueDay,
        startDate,
        endDate: endDate || null,
        active,
        notes,
      };

      if (editing) {
        await updateRent(editing.id, input);
        showToast('Rent updated');
      } else {
        const { obligations } = await addRent(input);
        showToast(
          obligations > 0
            ? `Rent saved · ${obligations} ${obligations === 1 ? 'period' : 'periods'} added`
            : 'Rent saved',
        );
      }
      onClose();
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : 'Could not save this rent.',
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
        'This removes its periods, payment history and every Rent expense linked to those payments. This cannot be undone.',
      confirmLabel: 'Delete rent',
      tone: 'danger',
    });
    if (!confirmed) return;

    setSaving(true);
    try {
      await deleteRent(editing.id);
      showToast('Rent deleted', 'info');
      onClose();
      navigate('/rent');
    } catch {
      setError('Could not delete this rent.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      title={editing ? 'Edit rent' : 'Add rent'}
      description={
        editing
          ? 'Changes apply to this rent and its future periods.'
          : 'Track a recurring rent and its payment history.'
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
            form="rent-form"
            disabled={saving}
            className="h-11 flex-[1.6] rounded-xl bg-zinc-900 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            {saving ? 'Saving…' : editing ? 'Save changes' : 'Add rent'}
          </button>
        </div>
      }
    >
      <form id="rent-form" onSubmit={(event) => void handleSubmit(event)} className="space-y-4 pt-1">
        <div>
          <label htmlFor="rent-name" className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
            Name
          </label>
          <input
            id="rent-name"
            autoComplete="off"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setError('');
            }}
            placeholder="Flat, office, storage…"
            className="mt-1.5 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-white/20 dark:focus:ring-white/10"
          />
        </div>

        <div>
          <label htmlFor="rent-amount" className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
            Amount per period
          </label>
          <div className="relative mt-1.5">
            <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-sm font-semibold text-zinc-400 dark:text-zinc-500">
              {currencySymbol(currency)}
            </span>
            <input
              id="rent-amount"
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

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="rent-frequency"
              className="text-xs font-semibold text-zinc-600 dark:text-zinc-300"
            >
              Repeats
            </label>
            <select
              id="rent-frequency"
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
              htmlFor="rent-due-day"
              className="text-xs font-semibold text-zinc-600 dark:text-zinc-300"
            >
              {frequency === 'monthly' ? 'Due day' : 'Starts on'}
            </label>
            {frequency === 'monthly' ? (
              <input
                id="rent-due-day"
                type="number"
                min={1}
                max={31}
                inputMode="numeric"
                value={dueDay}
                onChange={(event) => {
                  setDueDay(event.target.value);
                  setError('');
                }}
                className="tnum mt-1.5 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-900 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:focus:border-white/20 dark:focus:ring-white/10"
              />
            ) : (
              <p className="mt-1.5 flex h-11 items-center rounded-xl border border-dashed border-zinc-200 px-3 text-xs text-zinc-500 dark:border-white/10 dark:text-zinc-400">
                Uses the start date
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="rent-start"
              className="text-xs font-semibold text-zinc-600 dark:text-zinc-300"
            >
              First period
            </label>
            <input
              id="rent-start"
              type="date"
              value={startDate}
              onChange={(event) => {
                setStartDate(event.target.value);
                setError('');
              }}
              className="mt-1.5 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-900 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:focus:border-white/20 dark:focus:ring-white/10"
            />
          </div>
          <div>
            <label
              htmlFor="rent-end"
              className="text-xs font-semibold text-zinc-600 dark:text-zinc-300"
            >
              Until <span className="font-normal text-zinc-400 dark:text-zinc-500">(optional)</span>
            </label>
            <input
              id="rent-end"
              type="date"
              min={startDate}
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
              className="mt-1.5 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-900 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:focus:border-white/20 dark:focus:ring-white/10"
            />
          </div>
        </div>

        <div>
          <label htmlFor="rent-notes" className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
            Notes <span className="font-normal text-zinc-400 dark:text-zinc-500">(optional)</span>
          </label>
          <textarea
            id="rent-notes"
            rows={2}
            maxLength={500}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Landlord, address or anything useful."
            className="mt-1.5 w-full resize-none rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-white/20 dark:focus:ring-white/10"
          />
        </div>

        {editing && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-black/[0.06] px-3.5 py-3 dark:border-white/[0.08]">
            <div>
              <p className="text-sm font-semibold">Active</p>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                Paused rents stop creating new periods.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={active}
              aria-label={active ? 'Pause rent' : 'Activate rent'}
              onClick={() => setActive((value) => !value)}
              className={[
                'relative h-6 w-10 shrink-0 rounded-full transition-colors',
                active ? 'bg-emerald-500' : 'bg-zinc-300 dark:bg-zinc-600',
              ].join(' ')}
            >
              <span
                className={[
                  'absolute top-0.5 size-5 rounded-full bg-white shadow transition-transform',
                  active ? 'translate-x-[18px]' : 'translate-x-0.5',
                ].join(' ')}
              />
            </button>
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

        {editing && (
          <button
            type="button"
            onClick={() => void handleDelete()}
            disabled={saving}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-50 disabled:opacity-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
          >
            <Icon name="trash" className="size-3.5" />
            Delete rent
          </button>
        )}
      </form>
    </Modal>
  );
}
