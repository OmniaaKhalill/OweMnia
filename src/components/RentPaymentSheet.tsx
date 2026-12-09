import { useMemo, useState, type FormEvent } from 'react';
import type { PaymentMethod, RentObligation, RentPayment } from '../types';
import { useApp } from '../state/AppProvider';
import { isValidISODate, todayISO } from '../lib/dates';
import { amountToInput, currencySymbol, formatMoney, parseAmountToMinor } from '../lib/money';
import { buildRentPaymentMap, rentObligationTotal, rentPaidMinor } from '../lib/finance';
import { hasManualRentOverlap } from '../lib/rent';
import { PAYMENT_METHODS } from '../lib/categories';
import { Modal } from './Modal';
import { Icon } from './Icon';

interface RentPaymentSheetProps {
  obligation: RentObligation;
  payment?: RentPayment;
  onClose: () => void;
}

export function RentPaymentSheet({ obligation, payment, onClose }: RentPaymentSheetProps) {
  const {
    currency,
    rentPayments,
    ledgerEntries,
    addRentPayment,
    updateRentPayment,
    deleteRentPayment,
    confirm,
    showToast,
  } = useApp();

  const totalMinor = rentObligationTotal(obligation);
  const paymentsByObligation = useMemo(
    () => buildRentPaymentMap(rentPayments),
    [rentPayments],
  );
  const paidMinor = rentPaidMinor(obligation, paymentsByObligation);
  const paidBefore = Math.max(0, paidMinor - (payment?.amountMinor ?? 0));
  const remainingMinor = Math.max(0, totalMinor - paidBefore);
  const maxAllowedMinor = payment
    ? Math.max(remainingMinor, payment.amountMinor)
    : remainingMinor;

  const [amount, setAmount] = useState(
    payment ? amountToInput(payment.amountMinor) : amountToInput(remainingMinor),
  );
  const [date, setDate] = useState(payment?.date ?? todayISO());
  const [note, setNote] = useState(payment?.note ?? '');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    payment?.paymentMethod ?? 'cash',
  );
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const overlapsManualRent =
    isValidISODate(date) && hasManualRentOverlap(ledgerEntries, date);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;

    const amountMinor = parseAmountToMinor(amount);
    if (!amountMinor) {
      setError('Enter an amount greater than zero.');
      return;
    }
    if (amountMinor > maxAllowedMinor) {
      setError(
        `This is more than the remaining ${formatMoney(remainingMinor, currency)} for this period.`,
      );
      return;
    }
    if (!isValidISODate(date)) {
      setError('Choose a valid payment date.');
      return;
    }

    setError('');
    setSaving(true);
    try {
      const input = { amountMinor, date, note, paymentMethod };
      if (payment) {
        const { manualOverlap } = await updateRentPayment(payment.id, input);
        showToast(
          manualOverlap
            ? 'Payment updated. A manual Rent expense this month may double count.'
            : 'Payment updated',
          manualOverlap ? 'info' : 'success',
        );
      } else {
        const { manualOverlap } = await addRentPayment(obligation.id, input);
        showToast(
          manualOverlap
            ? 'Payment saved. A manual Rent expense this month may double count.'
            : 'Payment saved and added to Money',
          manualOverlap ? 'info' : 'success',
        );
      }
      onClose();
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : 'Could not save this payment.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!payment) return;

    const confirmed = await confirm({
      title: 'Delete this payment?',
      description: 'The linked Rent expense is also removed from Money.',
      confirmLabel: 'Delete payment',
      tone: 'danger',
    });
    if (!confirmed) return;

    setSaving(true);
    try {
      await deleteRentPayment(payment.id);
      showToast('Payment deleted', 'info');
      onClose();
    } catch {
      setError('Could not delete this payment.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      title={payment ? 'Edit rent payment' : 'Record rent payment'}
      description={
        payment
          ? 'Update this payment and its linked Money expense.'
          : 'The linked Rent expense is added to Money automatically.'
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
            form="rent-payment-form"
            disabled={saving || (!payment && remainingMinor <= 0)}
            className="h-11 flex-[1.6] rounded-xl bg-zinc-900 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            {saving ? 'Saving…' : payment ? 'Save changes' : 'Record payment'}
          </button>
        </div>
      }
    >
      <form
        id="rent-payment-form"
        onSubmit={(event) => void handleSubmit(event)}
        className="space-y-4 pt-1"
      >
        <div className="grid grid-cols-3 gap-2 rounded-xl bg-zinc-50 p-3 text-center dark:bg-white/[0.03]">
          <div>
            <p className="text-[10px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
              Period total
            </p>
            <p className="tnum mt-0.5 text-xs font-semibold">
              {formatMoney(totalMinor, currency)}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
              Already paid
            </p>
            <p className="tnum mt-0.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              {formatMoney(paidBefore, currency)}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
              Remaining
            </p>
            <p className="tnum mt-0.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
              {formatMoney(remainingMinor, currency)}
            </p>
          </div>
        </div>

        <div>
          <label
            htmlFor="rent-payment-amount"
            className="text-xs font-semibold text-zinc-600 dark:text-zinc-300"
          >
            Amount
          </label>
          <div className="relative mt-1.5">
            <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-sm font-semibold text-zinc-400 dark:text-zinc-500">
              {currencySymbol(currency)}
            </span>
            <input
              id="rent-payment-amount"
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
          <button
            type="button"
            onClick={() => {
              setAmount(amountToInput(remainingMinor));
              setError('');
            }}
            className="mt-1.5 text-[11px] font-semibold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400"
          >
            Use remaining balance
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="rent-payment-date"
              className="text-xs font-semibold text-zinc-600 dark:text-zinc-300"
            >
              Paid on
            </label>
            <input
              id="rent-payment-date"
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
            <label
              htmlFor="rent-payment-method"
              className="text-xs font-semibold text-zinc-600 dark:text-zinc-300"
            >
              Paid with
            </label>
            <select
              id="rent-payment-method"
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
          <label
            htmlFor="rent-payment-note"
            className="text-xs font-semibold text-zinc-600 dark:text-zinc-300"
          >
            Note <span className="font-normal text-zinc-400 dark:text-zinc-500">(optional)</span>
          </label>
          <textarea
            id="rent-payment-note"
            rows={2}
            maxLength={500}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Receipt number, transfer reference…"
            className="mt-1.5 w-full resize-none rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-white/20 dark:focus:ring-white/10"
          />
        </div>

        <p className="flex items-start gap-2 rounded-xl bg-zinc-50 px-3 py-2.5 text-xs text-zinc-500 dark:bg-white/[0.03] dark:text-zinc-400">
          <Icon name="info" className="mt-0.5 size-3.5 shrink-0" />
          A matching Rent expense is saved in Money. It is managed here, so avoid
          adding the same rent manually.
        </p>

        {overlapsManualRent && (
          <p
            role="status"
            className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-xs font-medium text-amber-700 dark:bg-amber-500/10 dark:text-amber-300"
          >
            <Icon name="alertTriangle" className="mt-0.5 size-3.5 shrink-0" />
            A manual Rent expense already exists in this month. You may be counting
            rent twice in Money.
          </p>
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

        {payment && (
          <button
            type="button"
            onClick={() => void handleDelete()}
            disabled={saving}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-50 disabled:opacity-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
          >
            <Icon name="trash" className="size-3.5" />
            Delete payment
          </button>
        )}
      </form>
    </Modal>
  );
}
