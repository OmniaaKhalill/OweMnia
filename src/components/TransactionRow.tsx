import { useState } from 'react';
import type { Transaction } from '../types';
import { useApp } from '../state/AppProvider';
import { formatMoney } from '../lib/money';
import { formatListDate } from '../lib/dates';
import { initials } from '../lib/names';
import { Icon } from './Icon';

const DIRECTION_LABEL = {
  i_owe: 'You owe',
  they_owe: 'Owes you',
} as const;

export function TransactionRow({ transaction }: { transaction: Transaction }) {
  const { currency, openEditForm, setTransactionStatus, showToast } = useApp();
  const [toggling, setToggling] = useState(false);

  const paid = transaction.status === 'paid';
  const incoming = transaction.direction === 'they_owe';
  const amountColor = incoming
    ? 'text-emerald-600 dark:text-emerald-400'
    : 'text-rose-600 dark:text-rose-400';

  async function handleToggle() {
    if (toggling) return;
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
            >
              {incoming ? '+' : '−'}
              {formatMoney(transaction.amountMinor, currency)}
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
        </span>
      </button>

      <button
        type="button"
        onClick={handleToggle}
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
    </div>
  );
}
