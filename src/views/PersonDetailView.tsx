import { useEffect, useMemo, useState } from 'react';
import type { IouPayment, Transaction } from '../types';
import { useApp } from '../state/AppProvider';
import { buildPeople } from '../lib/people';
import { formatMoney } from '../lib/money';
import { formatDate } from '../lib/dates';
import { firstName as getFirstName, initials } from '../lib/names';
import {
  buildIouPaymentMap,
  iouDisplayStatus,
  iouOutstandingMinor,
  iouSettledMinor,
} from '../lib/finance';
import { navigate } from '../lib/router';
import { Icon } from '../components/Icon';
import { IouPaymentSheet } from '../components/IouPaymentSheet';

export function PersonDetailView({ personKey }: { personKey: string }) {
  const { transactions, iouPayments, currency, openAddForm } = useApp();

  const people = useMemo(
    () => buildPeople(transactions, iouPayments),
    [transactions, iouPayments],
  );
  const person = people.find((candidate) => candidate.key === personKey);

  useEffect(() => {
    if (!person) navigate('/people', { replace: true });
  }, [person]);

  if (!person) return null;

  const owesYou = person.net > 0;
  const youOwe = person.net < 0;
  const firstName = getFirstName(person.name);

  const statusLine = owesYou
    ? `${firstName} owes you`
    : youOwe
      ? `You owe ${firstName}`
      : person.pendingCount > 0
        ? 'Pending amounts cancel out'
        : 'All settled up';

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <a
          href="#/people"
          className="-ml-1 inline-flex h-9 items-center gap-1 rounded-lg px-1 text-sm font-semibold text-zinc-500 transition-colors hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
        >
          <Icon name="arrowLeft" className="size-4" />
          People
        </a>
        <button
          type="button"
          onClick={() => openAddForm({ person: person.name })}
          className="inline-flex h-9 max-w-[55%] items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-50 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/10"
        >
          <Icon name="plus" className="size-3.5 shrink-0" />
          <span className="truncate">Add for {firstName}</span>
        </button>
      </div>

      <div className="mt-4 flex items-center gap-3">
        <span
          className={[
            'flex size-12 items-center justify-center rounded-full text-sm font-bold tracking-wide',
            person.pendingCount === 0
              ? 'bg-zinc-100 text-zinc-500 dark:bg-white/[0.06] dark:text-zinc-400'
              : owesYou
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400'
                : 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-400',
          ].join(' ')}
          aria-hidden="true"
        >
          {initials(person.name)}
        </span>
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-semibold tracking-tight">{person.name}</h1>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            {person.totalCount} {person.totalCount === 1 ? 'transaction' : 'transactions'} ·{' '}
            {person.pendingCount} open
          </p>
        </div>
      </div>

      <section
        className={[
          'mt-4 rounded-2xl border p-4',
          owesYou
            ? 'border-emerald-200/70 bg-emerald-50/60 dark:border-emerald-400/15 dark:bg-emerald-500/[0.07]'
            : youOwe
              ? 'border-rose-200/70 bg-rose-50/60 dark:border-rose-400/15 dark:bg-rose-500/[0.07]'
              : 'border-black/[0.06] bg-white dark:border-white/[0.08] dark:bg-[#10151a]',
        ].join(' ')}
        aria-label="Outstanding balance"
      >
        <p className="text-[11px] font-semibold tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
          Outstanding balance
        </p>
        <p
          className={[
            'tnum mt-1.5 text-3xl font-semibold tracking-tight',
            owesYou
              ? 'text-emerald-700 dark:text-emerald-300'
              : youOwe
                ? 'text-rose-700 dark:text-rose-300'
                : 'text-zinc-500 dark:text-zinc-400',
          ].join(' ')}
        >
          {formatMoney(Math.abs(person.net), currency)}
        </p>
        <p
          className={[
            'mt-1 text-xs font-medium',
            owesYou
              ? 'text-emerald-700/80 dark:text-emerald-300/80'
              : youOwe
                ? 'text-rose-700/80 dark:text-rose-300/80'
                : 'text-zinc-500 dark:text-zinc-400',
          ].join(' ')}
        >
          {statusLine}
        </p>

        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-black/[0.06] pt-3 dark:border-white/10">
          <div>
            <p className="text-[11px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
              You owe them
            </p>
            <p
              className={[
                'tnum mt-0.5 text-sm font-semibold',
                person.youOwe > 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-zinc-500 dark:text-zinc-400',
              ].join(' ')}
            >
              {formatMoney(person.youOwe, currency)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[11px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
              They owe you
            </p>
            <p
              className={[
                'tnum mt-0.5 text-sm font-semibold',
                person.owedToYou > 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-zinc-500 dark:text-zinc-400',
              ].join(' ')}
            >
              {formatMoney(person.owedToYou, currency)}
            </p>
          </div>
        </div>
      </section>

      <section className="mt-6" aria-labelledby="person-history">
        <div className="mb-2.5 flex items-baseline justify-between">
          <h2 id="person-history" className="text-sm font-semibold">
            History
          </h2>
          <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Balances use recorded repayments
          </span>
        </div>

        <div className="space-y-2.5">
          {person.transactions.map((transaction) => (
            <PersonIouCard
              key={transaction.id}
              transaction={transaction}
              payments={iouPayments.filter(
                (payment) => payment.transactionId === transaction.id,
              )}
            />
          ))}
        </div>

        <p className="mt-3 px-1 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
          Each transaction is kept separately. Record part of a repayment and the
          balance updates immediately; settle the rest later.
        </p>
      </section>
    </div>
  );
}

function PersonIouCard({
  transaction,
  payments,
}: {
  transaction: Transaction;
  payments: IouPayment[];
}) {
  const { currency, openEditForm } = useApp();
  const [recording, setRecording] = useState(false);
  const [editingPayment, setEditingPayment] = useState<IouPayment | null>(null);

  const paymentsByTransaction = useMemo(
    () => buildIouPaymentMap(payments),
    [payments],
  );
  const settledMinor = iouSettledMinor(transaction, paymentsByTransaction);
  const outstandingMinor = iouOutstandingMinor(transaction, paymentsByTransaction);
  const status = iouDisplayStatus(transaction, paymentsByTransaction);
  const incoming = transaction.direction === 'they_owe';
  const percent =
    transaction.amountMinor > 0
      ? Math.min(100, Math.round((settledMinor / transaction.amountMinor) * 100))
      : 0;

  const sortedPayments = useMemo(
    () =>
      [...payments].sort((a, b) => {
        if (a.date !== b.date) return a.date < b.date ? 1 : -1;
        return a.createdAt < b.createdAt ? 1 : -1;
      }),
    [payments],
  );

  return (
    <div className="app-card p-4">
      <div className="flex items-start justify-between gap-2">
        <span
          className={[
            'inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-semibold ring-1 ring-inset',
            incoming
              ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/15 dark:bg-emerald-500/10 dark:text-emerald-400 dark:ring-emerald-400/20'
              : 'bg-rose-50 text-rose-700 ring-rose-600/15 dark:bg-rose-500/10 dark:text-rose-400 dark:ring-rose-400/20',
          ].join(' ')}
        >
          <Icon name={incoming ? 'arrowDownLeft' : 'arrowUpRight'} className="size-3" />
          {incoming ? 'Owes you' : 'You owe'}
        </span>

        <div className="flex items-center gap-1.5">
          <span
            className={[
              'rounded-full px-2 py-1 text-[10px] font-semibold',
              status === 'paid'
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400'
                : status === 'partial'
                  ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400'
                  : 'bg-zinc-100 text-zinc-600 dark:bg-white/[0.07] dark:text-zinc-300',
            ].join(' ')}
          >
            {status === 'paid' ? 'Paid' : status === 'partial' ? 'Partial' : 'Pending'}
          </span>
          <button
            type="button"
            onClick={() => openEditForm(transaction)}
            aria-label={`Edit transaction with ${transaction.person} on ${formatDate(transaction.date)}`}
            className="flex size-7 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-white/10 dark:hover:text-zinc-200"
          >
            <Icon name="edit" className="size-3.5" />
          </button>
        </div>
      </div>

      <div className="mt-2.5 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="tnum text-lg font-semibold tracking-tight">
            {formatMoney(transaction.amountMinor, currency)}
          </p>
          <p className="mt-0.5 truncate text-[11px] text-zinc-500 dark:text-zinc-400">
            {formatDate(transaction.date)}
            {transaction.note ? ` · ${transaction.note}` : ''}
          </p>
        </div>
        <p className="shrink-0 text-right text-[11px] text-zinc-500 dark:text-zinc-400">
          <span className="block text-[9px] font-semibold tracking-wide uppercase">
            Left
          </span>
          <span
            className={[
              'tnum text-sm font-semibold',
              outstandingMinor > 0
                ? incoming
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
                : 'text-zinc-400 dark:text-zinc-500',
            ].join(' ')}
          >
            {formatMoney(outstandingMinor, currency)}
          </span>
        </p>
      </div>

      <div
        role="progressbar"
        aria-label="Repayment progress"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-black/[0.07] dark:bg-white/10"
      >
        <div
          className={[
            'h-full rounded-full',
            status === 'paid'
              ? 'bg-emerald-500'
              : 'bg-emerald-400/80 dark:bg-emerald-400/70',
          ].join(' ')}
          style={{ width: `${percent}%` }}
        />
      </div>
      <div className="mt-1 flex items-baseline justify-between gap-3 text-[10px] text-zinc-500 dark:text-zinc-400">
        <span>
          {formatMoney(settledMinor, currency)} of{' '}
          {formatMoney(transaction.amountMinor, currency)} repaid
        </span>
        <span className="tnum font-semibold">{percent}%</span>
      </div>

      {outstandingMinor > 0 && (
        <button
          type="button"
          onClick={() => setRecording(true)}
          className="mt-3 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-50 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/10"
        >
          <Icon name="coins" className="size-3.5" />
          Record repayment
        </button>
      )}

      {sortedPayments.length > 0 && (
        <div className="mt-3 border-t border-black/[0.06] pt-2.5 dark:border-white/[0.08]">
          <p className="text-[10px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
            Repayments
          </p>
          <ul className="mt-1 divide-y divide-black/[0.04] dark:divide-white/[0.05]">
            {sortedPayments.map((payment) => (
              <li key={payment.id}>
                <button
                  type="button"
                  onClick={() => setEditingPayment(payment)}
                  className="flex w-full items-center gap-2 py-1.5 text-left transition-colors hover:text-zinc-900 dark:hover:text-white"
                >
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">
                    <Icon name="check" className="size-3" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[11px] font-medium">
                      {formatDate(payment.date)}
                      {payment.note ? ` · ${payment.note}` : ''}
                    </span>
                  </span>
                  <span className="tnum shrink-0 text-[11px] font-semibold">
                    {formatMoney(payment.amountMinor, currency)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {recording && (
        <IouPaymentSheet
          transaction={transaction}
          onClose={() => setRecording(false)}
        />
      )}

      {editingPayment && (
        <IouPaymentSheet
          transaction={transaction}
          payment={editingPayment}
          onClose={() => setEditingPayment(null)}
        />
      )}
    </div>
  );
}
