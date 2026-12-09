import { useState, type FormEvent } from 'react';
import type { RentCharge, RentObligation } from '../types';
import { useApp } from '../state/AppProvider';
import { amountToInput, currencySymbol, formatMoney, parseAmountToMinor } from '../lib/money';
import { createId } from '../lib/id';
import { Modal } from './Modal';
import { Icon } from './Icon';

interface ChargeDraft {
  id: string;
  label: string;
  amount: string;
}

interface RentObligationSheetProps {
  obligation: RentObligation;
  onClose: () => void;
}

export function RentObligationSheet({ obligation, onClose }: RentObligationSheetProps) {
  const { currency, updateRentObligation, showToast } = useApp();
  const [charges, setCharges] = useState<ChargeDraft[]>(() =>
    obligation.charges.map((charge) => ({
      id: createId(),
      label: charge.label,
      amount: amountToInput(charge.amountMinor),
    })),
  );
  const [note, setNote] = useState(obligation.note);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const parsedCharges: RentCharge[] = [];
  let chargesTotal = 0;
  for (const charge of charges) {
    const amountMinor = parseAmountToMinor(charge.amount);
    if (charge.label.trim() === '' && charge.amount.trim() === '') continue;
    if (!amountMinor) {
      chargesTotal = 0;
      parsedCharges.length = 0;
      break;
    }
    parsedCharges.push({ label: charge.label, amountMinor });
    chargesTotal += amountMinor;
  }

  function updateCharge(id: string, patch: Partial<ChargeDraft>) {
    setCharges((previous) =>
      previous.map((charge) => (charge.id === id ? { ...charge, ...patch } : charge)),
    );
    setError('');
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;

    const invalid = charges.find((charge) => {
      if (charge.label.trim() === '' && charge.amount.trim() === '') return false;
      return charge.label.trim() === '' || !parseAmountToMinor(charge.amount);
    });
    if (invalid) {
      setError('Each extra charge needs a label and an amount greater than zero.');
      return;
    }

    setError('');
    setSaving(true);
    try {
      await updateRentObligation(obligation.id, { charges: parsedCharges, note });
      showToast('Rent period updated');
      onClose();
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : 'Could not update this period.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      title="Edit rent period"
      description="Add extra charges or a note for this period only."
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
            form="rent-obligation-form"
            disabled={saving}
            className="h-11 flex-[1.6] rounded-xl bg-zinc-900 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            {saving ? 'Saving…' : 'Save period'}
          </button>
        </div>
      }
    >
      <form
        id="rent-obligation-form"
        onSubmit={(event) => void handleSubmit(event)}
        className="space-y-4 pt-1"
      >
        <div className="flex items-baseline justify-between gap-3 rounded-xl bg-zinc-50 px-3.5 py-3 dark:bg-white/[0.03]">
          <div>
            <p className="text-[10px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
              Base rent
            </p>
            <p className="tnum mt-0.5 text-sm font-semibold">
              {formatMoney(obligation.baseMinor, currency)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[10px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
              Period total
            </p>
            <p className="tnum mt-0.5 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {formatMoney(obligation.baseMinor + chargesTotal, currency)}
            </p>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
              Extra charges
            </span>
            <button
              type="button"
              onClick={() =>
                setCharges((previous) => [
                  ...previous,
                  { id: createId(), label: '', amount: '' },
                ])
              }
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-zinc-900 px-2.5 text-[11px] font-semibold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              <Icon name="plus" className="size-3.5" />
              Add charge
            </button>
          </div>

          {charges.length === 0 ? (
            <p className="mt-2 rounded-xl border border-dashed border-zinc-200 px-3 py-3 text-center text-xs text-zinc-500 dark:border-white/10 dark:text-zinc-400">
              No extra charges for this period.
            </p>
          ) : (
            <ul className="mt-2 space-y-2">
              {charges.map((charge) => (
                <li key={charge.id} className="flex items-center gap-2">
                  <input
                    aria-label="Charge label"
                    value={charge.label}
                    onChange={(event) => updateCharge(charge.id, { label: event.target.value })}
                    placeholder="Maintenance, parking…"
                    className="h-10 min-w-0 flex-1 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-white/20 dark:focus:ring-white/10"
                  />
                  <div className="relative w-28 shrink-0">
                    <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[11px] font-semibold text-zinc-400 dark:text-zinc-500">
                      {currencySymbol(currency)}
                    </span>
                    <input
                      aria-label="Charge amount"
                      inputMode="decimal"
                      value={charge.amount}
                      onChange={(event) =>
                        updateCharge(charge.id, { amount: event.target.value })
                      }
                      placeholder="0.00"
                      className="tnum h-10 w-full rounded-xl border border-zinc-200 bg-white pr-2 pl-8 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-white/20 dark:focus:ring-white/10"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setCharges((previous) => previous.filter((item) => item.id !== charge.id))
                    }
                    aria-label="Remove charge"
                    className="flex size-10 shrink-0 items-center justify-center rounded-xl text-zinc-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                  >
                    <Icon name="trash" className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <label
            htmlFor="rent-obligation-note"
            className="text-xs font-semibold text-zinc-600 dark:text-zinc-300"
          >
            Note <span className="font-normal text-zinc-400 dark:text-zinc-500">(optional)</span>
          </label>
          <textarea
            id="rent-obligation-note"
            rows={2}
            maxLength={500}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Anything specific to this period."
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
      </form>
    </Modal>
  );
}
