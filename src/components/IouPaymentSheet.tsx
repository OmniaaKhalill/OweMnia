import { useMemo, useState, type FormEvent } from 'react';
import type { IouPayment, Transaction } from '../types';
import { useApp } from '../state/AppProvider';
import { todayISO } from '../lib/dates';
import {
  amountToInput,
  currencySymbol,
  formatMoney,
  parseAmountToMinor,
} from '../lib/money';
import {
  buildIouPaymentMap,
  iouOutstandingMinor,
  iouSettledMinor,
} from '../lib/finance';
import { Modal } from './Modal';
import { Icon } from './Icon';

interface IouPaymentSheetProps {
  transaction: Transaction;
  payment?: IouPayment;
  onClose: () => void;
}

export function IouPaymentSheet({
  transaction,
  payment,
  onClose,
}: IouPaymentSheetProps) {
  const {
    iouPayments,
    currency,
    addIouPayment,
    updateIouPayment,
    deleteIouPayment,
    confirm,
    showToast,
  } = useApp();

  const paymentsForTransaction = useMemo(
    () => iouPayments.filter((item) => item.transactionId === transaction.id),
    [iouPayments, transaction.id],
  );
  const paymentsByTransaction = useMemo(
    () => buildIouPaymentMap(paymentsForTransaction),
    [paymentsForTransaction],
  );
  const settledMinor = iouSettledMinor(transaction, paymentsByTransaction);
  const outstandingMinor = iouOutstandingMinor(transaction, paymentsByTransaction);
  const availableMinor = payment
    ? Math.max(
        0,
        transaction.amountMinor -
          (settledMinor - Math.min(payment.amountMinor, settledMinor)),
      )
    : outstandingMinor;

  const [amount, setAmount] = useState(
    amountToInput(payment ? payment.amountMinor : outstandingMinor),
  );
  const [date, setDate] = useState(payment?.date ?? todayISO());
  const [note, setNote] = useState(payment?.note ?? '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const incoming = transaction.direction === 'they_owe';
  const percent =
    transaction.amountMinor > 0
      ? Math.min(100, Math.round((settledMinor / transaction.amountMinor) * 100))
      : 0;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;

    const amountMinor = parseAmountToMinor(amount);
    if (amountMinor === null) {
      setError('Enter a repayment amount greater than zero.');
      return;
    }
    if (amountMinor > availableMinor) {
      setError(
        availableMinor === 0
          ? 'This IOU is already settled.'
          : `You can record at most ${formatMoney(availableMinor, currency)}.`,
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
      const input = { amountMinor, date, note };
      if (payment) {
        await updateIouPayment(payment.id, input);
        showToast('Repayment updated');
      } else {
        await addIouPayment(transaction.id, input);
        showToast(
          amountMinor >= outstandingMinor
            ? 'IOU settled'
            : 'Partial repayment recorded',
        );
      }
      onClose();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : 'Could not save this repayment.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!payment) return;

    const confirmed = await confirm({
      title: 'Delete this repayment?',
      description:
        'The outstanding balance goes back up and this entry disappears from the history.',
      confirmLabel: 'Delete repayment',
      tone: 'danger',
    });
    if (!confirmed) return;

    setSaving(true);
    try {
      await deleteIouPayment(payment.id);
      showToast('Repayment deleted', 'info');
      onClose();
    } catch {
      setError('Could not delete this repayment.');
      setSaving(false);
    }
  }

  return (
    <Modal
      title={payment ? 'Edit repayment' : 'Record repayment'}
      description={`${transaction.person} · ${incoming ? 'owes you' : 'you owe'} ${formatMoney(transaction.amountMinor, currency)}`}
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
            form="iou-payment-form"
            disabled={saving}
            className="h-11 flex-[1.6] rounded-xl bg-zinc-900 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            {saving
              ? 'Saving…'
              : payment
                ? 'Save changes'
                : outstandingMinor > 0
                  ? 'Record payment'
                  : 'Settled'}
          </button>
        </div>
      }
    >
      <form
        id="iou-payment-form"
        onSubmit={(event) => void handleSubmit(event)}
        className="space-y-4 pt-1"
      >
        <div className="rounded-xl bg-zinc-50 px-3.5 py-3 dark:bg-white/[0.03]">
          <div className="flex items-baseline justify-between gap-3 text-xs">
            <span className="text-zinc-500 dark:text-zinc-400">Paid so far</span>
            <span className="tnum font-semibold">
              {formatMoney(settledMinor, currency)} of{' '}
              {formatMoney(transaction.amountMinor, currency)}
            </span>
          </div>
          <div
            role="progressbar"
            aria-label="Repayment progress"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
            className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/[0.07] dark:bg-white/10"
          >
            <div
              className="h-full rounded-full bg-emerald-500"
              style={{ width: `${percent}%` }}
            />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-3 text-xs">
            <span className="text-zinc-500 dark:text-zinc-400">Still outstanding</span>
            <span
              className={[
                'tnum font-semibold',
                incoming
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400',
              ].join(' ')}
            >
              {formatMoney(outstandingMinor, currency)}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <label
                htmlFor="iou-payment-amount"
                className="text-xs font-semibold text-zinc-600 dark:text-zinc-300"
              >
                Amount
              </label>
              {availableMinor > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setAmount(amountToInput(availableMinor));
                    setError('');
                  }}
                  className="text-[10px] font-semibold text-zinc-500 underline-offset-2 hover:underline dark:text-zinc-400"
                >
                  Pay remaining
                </button>
              )}
            </div>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[11px] font-semibold text-zinc-400 dark:text-zinc-500">
                {currencySymbol(currency)}
              </span>
              <input
                id="iou-payment-amount"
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
              htmlFor="iou-payment-date"
              className="text-xs font-semibold text-zinc-600 dark:text-zinc-300"
            >
              Date
            </label>
            <input
              id="iou-payment-date"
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

        <div>
          <label
            htmlFor="iou-payment-note"
            className="text-xs font-semibold text-zinc-600 dark:text-zinc-300"
          >
            Note <span className="font-normal text-zinc-400 dark:text-zinc-500">(optional)</span>
          </label>
          <input
            id="iou-payment-note"
            autoComplete="off"
            maxLength={500}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Cash, transfer, or anything to remember."
            className="mt-1.5 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-white/20 dark:focus:ring-white/10"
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

        <p className="flex items-start gap-1.5 text-[10px] leading-relaxed text-zinc-400 dark:text-zinc-500">
          <Icon name="info" className="mt-0.5 size-3 shrink-0" />
          Repayments are settlements, not expenses, so they never change your Money
          totals.
        </p>

        {payment && (
          <button
            type="button"
            onClick={() => void handleDelete()}
            disabled={saving}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-50 disabled:opacity-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
          >
            <Icon name="trash" className="size-3.5" />
            Delete repayment
          </button>
        )}
      </form>
    </Modal>
  );
}
