import { useEffect, useMemo } from 'react';
import { useApp } from '../state/AppProvider';
import { buildPeople } from '../lib/people';
import { formatMoney } from '../lib/money';
import { firstName as getFirstName, initials } from '../lib/names';
import { navigate } from '../lib/router';
import { Icon } from '../components/Icon';
import { TransactionRow } from '../components/TransactionRow';

export function PersonDetailView({ personKey }: { personKey: string }) {
  const { transactions, currency, openAddForm } = useApp();

  const people = useMemo(() => buildPeople(transactions), [transactions]);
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
            {person.pendingCount} pending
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
            Tap a record to edit
          </span>
        </div>

        <div className="app-card divide-y divide-black/[0.05] overflow-hidden dark:divide-white/[0.06]">
          {person.transactions.map((transaction) => (
            <TransactionRow key={transaction.id} transaction={transaction} />
          ))}
        </div>

        <p className="mt-3 px-1 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
          Each transaction is kept separately. Marking one as paid only affects that record.
        </p>
      </section>
    </div>
  );
}
