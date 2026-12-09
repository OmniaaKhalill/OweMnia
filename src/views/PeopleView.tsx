import { useMemo } from 'react';
import { useApp } from '../state/AppProvider';
import { buildPeople } from '../lib/people';
import { formatMoney } from '../lib/money';
import { initials } from '../lib/names';
import { EmptyState } from '../components/EmptyState';
import { Icon } from '../components/Icon';

export function PeopleView() {
  const { transactions, iouPayments, currency, openAddForm } = useApp();
  const people = useMemo(
    () => buildPeople(transactions, iouPayments),
    [transactions, iouPayments],
  );

  return (
    <div>
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">People</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Balances update as you record repayments.
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-black/[0.05] px-2.5 py-1 text-[11px] font-semibold text-zinc-600 dark:bg-white/[0.08] dark:text-zinc-300">
          {people.length} {people.length === 1 ? 'person' : 'people'}
        </span>
      </div>

      <div className="mt-4">
        {people.length === 0 ? (
          <EmptyState
            icon="users"
            title="No people yet"
            description="Each person appears here after you add a transaction with their name."
            action={
              <button
                type="button"
                onClick={() => openAddForm()}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                <Icon name="plus" className="size-4" />
                Add transaction
              </button>
            }
          />
        ) : (
          <ul className="space-y-2.5">
            {people.map((person) => {
              const owesYou = person.net > 0;
              const youOwe = person.net < 0;

              return (
                <li key={person.key}>
                  <a
                    href={`#/people/${encodeURIComponent(person.key)}`}
                    className="app-card block px-4 py-3.5 transition-colors hover:border-zinc-300 dark:hover:border-white/20"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={[
                          'flex size-10 shrink-0 items-center justify-center rounded-full text-xs font-bold tracking-wide',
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

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-semibold">{person.name}</p>
                        <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                          {person.pendingCount === 0
                            ? 'Settled up'
                            : `${person.pendingCount} pending · ${person.totalCount} total`}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <div className="text-right">
                          <p className="text-[11px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
                            {owesYou ? 'Owes you' : youOwe ? 'You owe' : 'Balance'}
                          </p>
                          <p
                            className={[
                              'tnum mt-0.5 text-sm font-semibold',
                              owesYou
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : youOwe
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-zinc-500 dark:text-zinc-400',
                            ].join(' ')}
                          >
                            {formatMoney(Math.abs(person.net), currency)}
                          </p>
                        </div>
                        <Icon
                          name="chevronRight"
                          className="size-4 text-zinc-300 dark:text-zinc-600"
                        />
                      </div>
                    </div>
                  </a>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {people.length > 0 && (
        <p className="mt-4 px-1 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
          Settled transactions remain in each person&apos;s history but are excluded
          from outstanding totals. Partial repayments reduce the balance without
          closing the record.
        </p>
      )}
    </div>
  );
}
