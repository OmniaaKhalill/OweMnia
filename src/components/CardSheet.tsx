import { useState, type FormEvent } from 'react';
import type { CreditCard } from '../types';
import { useApp } from '../state/AppProvider';
import { DEFAULT_CLOSING_DAY } from '../lib/creditCards';
import { navigate } from '../lib/router';
import { Modal } from './Modal';
import { Icon } from './Icon';

export type CardSheetState =
  | { mode: 'add' }
  | { mode: 'edit'; card: CreditCard };

interface CardSheetProps {
  state: CardSheetState;
  onClose: () => void;
}

export function CardSheet({ state, onClose }: CardSheetProps) {
  const { addCreditCard, updateCreditCard, deleteCreditCard, confirm, showToast } = useApp();
  const editing = state.mode === 'edit' ? state.card : null;

  const [name, setName] = useState(editing?.name ?? '');
  const [bank, setBank] = useState(editing?.bank ?? '');
  const [closingDay, setClosingDay] = useState(
    String(editing?.closingDay ?? DEFAULT_CLOSING_DAY),
  );
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;

    const cleanName = name.replace(/\s+/g, ' ').trim();
    if (!cleanName) {
      setError('Give this card a name, for example “Visa” or “Travel card”.');
      return;
    }
    const parsedClosingDay = Math.trunc(Number(closingDay));
    if (!Number.isFinite(parsedClosingDay) || parsedClosingDay < 1 || parsedClosingDay > 31) {
      setError('The closing day must be between 1 and 31.');
      return;
    }

    setError('');
    setSaving(true);
    try {
      const input = { name: cleanName, bank, closingDay: parsedClosingDay };
      if (editing) {
        await updateCreditCard(editing.id, input);
        showToast('Card updated');
      } else {
        await addCreditCard(input);
        showToast('Card added');
      }
      onClose();
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : 'Could not save this card.',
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
        'This removes its statements and any saved card-number vault. Your other cards and the Money ledger are not affected.',
      confirmLabel: 'Delete card',
      tone: 'danger',
    });
    if (!confirmed) return;

    setSaving(true);
    try {
      await deleteCreditCard(editing.id);
      showToast('Card deleted', 'info');
      onClose();
      navigate('/cards');
    } catch {
      setError('Could not delete this card.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      title={editing ? 'Edit card' : 'Add card'}
      description="Only monthly closing balances are tracked, never purchases."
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
            form="card-form"
            disabled={saving}
            className="h-11 flex-[1.6] rounded-xl bg-zinc-900 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            {saving ? 'Saving…' : editing ? 'Save changes' : 'Add card'}
          </button>
        </div>
      }
    >
      <form id="card-form" onSubmit={(event) => void handleSubmit(event)} className="space-y-4 pt-1">
        <div>
          <label htmlFor="card-name" className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
            Card name
          </label>
          <input
            id="card-name"
            autoComplete="off"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setError('');
            }}
            placeholder="Visa, Mastercard, travel card…"
            className="mt-1.5 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-white/20 dark:focus:ring-white/10"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="card-bank"
              className="text-xs font-semibold text-zinc-600 dark:text-zinc-300"
            >
              Bank <span className="font-normal text-zinc-400 dark:text-zinc-500">(optional)</span>
            </label>
            <input
              id="card-bank"
              autoComplete="off"
              value={bank}
              onChange={(event) => setBank(event.target.value)}
              placeholder="Bank name"
              className="mt-1.5 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-white/20 dark:focus:ring-white/10"
            />
          </div>
          <div>
            <label
              htmlFor="card-closing-day"
              className="text-xs font-semibold text-zinc-600 dark:text-zinc-300"
            >
              Closing day
            </label>
            <input
              id="card-closing-day"
              type="number"
              min={1}
              max={31}
              inputMode="numeric"
              value={closingDay}
              onChange={(event) => {
                setClosingDay(event.target.value);
                setError('');
              }}
              className="tnum mt-1.5 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-900 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:focus:border-white/20 dark:focus:ring-white/10"
            />
          </div>
        </div>

        <p className="flex items-start gap-2 rounded-xl bg-zinc-50 px-3 py-2.5 text-xs text-zinc-500 dark:bg-white/[0.03] dark:text-zinc-400">
          <Icon name="info" className="mt-0.5 size-3.5 shrink-0" />
          The closing day is usually printed on your statement. OweMnia uses it to
          show when a balance is issued; the due date is always 56 days after the
          covered month starts.
        </p>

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
            Delete card
          </button>
        )}
      </form>
    </Modal>
  );
}
