import { useMemo, useState } from 'react';
import type { Transaction } from '../types';
import { useApp } from '../state/AppProvider';
import { formatMoney } from '../lib/money';
import { formatListDate } from '../lib/dates';
import { initials } from '../lib/names';
import {
  buildIouPaymentMap,
  iouDisplayStatus,
  iouOutstandingMinor,
  iouSettledMinor,
} from '../lib/finance';
import { Icon } from './Icon';
import { IouPaymentSheet } from './IouPaymentSheet';

const DIRECTION_LABEL = {
  i_owe: 'You owe',
  they_owe: 'Owes you',
} as const;

export function TransactionRow({ transaction }: { transaction: Transaction }) {
  const {
    currency,
    iouPayments,
    openEditForm,
    setTransactionStatus,
    confirm,
    showToast,
  } = useApp();
  const [toggling, setToggling] = useState(false);
  const [repaying, setRepaying] = useState(false);

  const paymentsForTransaction = useMemo(
    () => iouPayments.filter((payment) => payment.transactionId === transaction.id),
    [iouPayments, transaction.id],
  );
  const paymentsByTransaction = useMemo(
    () => buildIouPaymentMap(paymentsForTransaction),
    [paymentsForTransaction],
  );
  const status = iouDisplayStatus(transaction, paymentsByTransaction);
  const settledMinor = iouSettledMinor(transaction, paymentsByTransaction);
  const outstandingMinor = iouOutstandingMinor(transaction, paymentsByTransaction);

  const paid = status === 'paid';
  const partial = status === 'partial';
  const incoming = transaction.direction === 'they_owe';
  const amountColor = incoming
    ? 'text-emerald-600 dark:text-emerald-400'
    : 'text-rose-600 dark:text-rose-400';
  const displayAmount = partial ? outstandingMinor : transaction.amountMinor;
  const percent =
    transaction.amountMinor > 0
      ? Math.min(100, Math.round((settledMinor / transaction.amountMinor) * 100))
      : 0;

  async function handleToggle() {
    if (toggling) return;

    if (paid && paymentsForTransaction.length > 0) {
      const confirmed = await confirm({
        title: 'Mark this IOU as unpaid?',
        description:
          'This removes the recorded repayments and puts the full amount back on the balance.',
        confirmLabel: 'Mark unpaid',
        tone: 'danger',
      });
      if (!confirmed) return;
    }

    setToggling(true);
    try {
      await setTransactionStatus(transaction.id, paid ? 'pending' : 'paid');
    } catch {
      showToast("Couldn't update that transaction. Please try again.", 'error');
    } finally {
      setToggling(false);
    }
  }

  return (
    <>
      <div className="flex items-center gap-2.5 py-2 pr-3 pl-3">
        <button
          type="button"
          onClick={() => openEditForm(transaction)}
          className="-mx-1 flex min-w-0 flex-1 items-center gap-3 rounded-xl px-1 py-1.5 text-left transition-colors hover:bg-zinc-50 dark:hover:bg-white/[0.03]"
          aria-label={`Edit transaction: ${transaction.person}, ${formatMoney(transaction.amountMinor, currency)}`}
        >
          <span
            className={[
              'flex size-9 shrink-0 items-center justify-center rounded-full text-[12px] font-bold tracking-wide',
              incoming
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400'
                : 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-400',
            ].join(' ')}
            aria-hidden="true"
          >
            {initials(transaction.person)}
          </span>

          <span className="min-w-0 flex-1">
            <span className="flex items-baseline justify-between gap-2">
              <span className="truncate text-[15px] font-semibold text-zinc-900 dark:text-zinc-100">
                {transaction.person}
              </span>
              <span
                className={`tnum shrink-0 text-[15px] font-semibold tracking-tight ${paid ? 'opacity-45' : ''} ${amountColor}`}
                title={
                  partial
                    ? `${formatMoney(outstandingMinor, currency)} left of ${formatMoney(transaction.amountMinor, currency)}`
                    : undefined
                }
              >
                {incoming ? '+' : '−'}
                {formatMoney(displayAmount, currency)}
              </span>
            </span>

            <span className="mt-0.5 flex items-center justify-between gap-2 text-xs">
              <span className="flex min-w-0 items-center gap-1.5 text-zinc-500 dark:text-zinc-400">
                <span
                  className={`inline-flex shrink-0 items-center gap-0.5 font-medium ${amountColor}`}
                >
                  <Icon name={incoming ? 'arrowDownLeft' : 'arrowUpRight'} className="size-3" />
                  {DIRECTION_LABEL[transaction.direction]}
                </span>
                {transaction.note && (
                  <>
                    <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-600">
                      ·
                    </span>
                    <span className="truncate">{transaction.note}</span>
                  </>
                )}
              </span>
              <span className="shrink-0 text-[11px] text-zinc-500 dark:text-zinc-400">
                {formatListDate(transaction.date)}
              </span>
            </span>

            {partial && (
              <span className="mt-1.5 block">
                <span
                  role="progressbar"
                  aria-label={`${transaction.person} repayment progress`}
                  aria-valuenow={percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="block h-1 overflow-hidden rounded-full bg-black/[0.07] dark:bg-white/10"
                >
                  <span
                    className="block h-full rounded-full bg-emerald-400/80 dark:bg-emerald-400/70"
                    style={{ width: `${percent}%` }}
                  />
                </span>
                <span className="mt-0.5 block text-[10px] text-zinc-500 dark:text-zinc-400">
                  {formatMoney(settledMinor, currency)} of{' '}
                  {formatMoney(transaction.amountMinor, currency)} paid
                </span>
              </span>
            )}
          </span>
        </button>

        {outstandingMinor > 0 && (
          <button
            type="button"
            onClick={() => setRepaying(true)}
            title="Record a repayment"
            aria-label={`Record a repayment for ${transaction.person}`}
            className="flex size-8 shrink-0 items-center justify-center rounded-full text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700 dark:text-zinc-500 dark:hover:bg-white/10 dark:hover:text-zinc-200"
          >
            <Icon name="coins" className="size-4" />
          </button>
        )}

        {partial ? (
          <button
            type="button"
            onClick={() => setRepaying(true)}
            title="Record a repayment"
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-700 ring-1 ring-amber-600/15 ring-inset transition-colors hover:bg-amber-100 dark:bg-amber-500/10 dark:text-amber-400 dark:ring-amber-400/20 dark:hover:bg-amber-500/20"
          >
            <Icon name="clock" className="size-3" />
            Partial
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void handleToggle()}
            disabled={toggling}
            title={paid ? 'Mark as unpaid' : 'Mark as paid'}
            aria-label={
              paid
                ? `Mark transaction with ${transaction.person} as unpaid`
                : `Mark transaction with ${transaction.person} as paid`
            }
            className={[
              'tnum mb-0.5 inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-semibold ring-1 ring-inset transition-colors disabled:opacity-50',
              paid
                ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/15 hover:bg-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-400 dark:ring-emerald-400/20 dark:hover:bg-emerald-500/20'
                : 'bg-amber-50 text-amber-700 ring-amber-600/15 hover:bg-amber-100 dark:bg-amber-500/10 dark:text-amber-400 dark:ring-amber-400/20 dark:hover:bg-amber-500/20',
            ].join(' ')}
          >
            <Icon name={paid ? 'check' : 'clock'} className="size-3" />
            {paid ? 'Paid' : 'Pending'}
          </button>
        )}
      </div>

      {repaying && (
        <IouPaymentSheet
          transaction={transaction}
          onClose={() => setRepaying(false)}
        />
      )}
    </>
  );
}
