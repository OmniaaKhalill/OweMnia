import { useDeferredValue, useMemo, useState, type ReactNode } from 'react';
import type { Direction } from '../types';
import { useApp } from '../state/AppProvider';
import { filterTransactions } from '../lib/people';
import { EmptyState } from '../components/EmptyState';
import { Icon } from '../components/Icon';
import { TransactionRow } from '../components/TransactionRow';

type StatusFilter = 'all' | 'pending' | 'paid';
type Order = 'newest' | 'oldest';

export function TransactionsView() {
  const { transactions, openAddForm } = useApp();

  const [search, setSearch] = useState('');
  const [direction, setDirection] = useState<Direction | 'all'>('all');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [order, setOrder] = useState<Order>('newest');

  const deferredSearch = useDeferredValue(search);

  const filtered = useMemo(
    () =>
      filterTransactions(transactions, {
        search: deferredSearch,
        direction,
        status,
        order,
      }),
    [transactions, deferredSearch, direction, status, order],
  );

  const hasFilters =
    search.trim() !== '' || direction !== 'all' || status !== 'all' || order !== 'newest';

  function resetFilters() {
    setSearch('');
    setDirection('all');
    setStatus('all');
    setOrder('newest');
  }

  return (
    <div>
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Transactions</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Every record, still yours to edit.
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-black/[0.05] px-2.5 py-1 text-[11px] font-semibold text-zinc-600 dark:bg-white/[0.08] dark:text-zinc-300">
          {transactions.length} total
        </span>
      </div>

      <section className="app-card mt-4 p-3" aria-label="Search and filters">
        <div className="relative">
          <Icon
            name="search"
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-500 dark:text-zinc-400"
          />
          <input
            type="text"
            inputMode="search"
            enterKeyHint="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by person"
            aria-label="Search by person's name"
            autoComplete="off"
            className="h-11 w-full rounded-xl border border-zinc-200 bg-zinc-50 pr-9 pl-9 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-white/20 dark:focus:ring-white/10"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute top-1/2 right-1.5 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-zinc-400 hover:bg-zinc-200/60 hover:text-zinc-700 dark:hover:bg-white/10 dark:hover:text-white"
              aria-label="Clear search"
            >
              <Icon name="x" className="size-3.5" />
            </button>
          )}
        </div>

        <div
          className="mt-2.5 grid grid-cols-3 gap-1 rounded-xl bg-zinc-100 p-1 dark:bg-white/[0.05]"
          role="group"
          aria-label="Filter by direction"
        >
          {(
            [
              { value: 'all', label: 'All' },
              { value: 'i_owe', label: 'I owe' },
              { value: 'they_owe', label: 'They owe' },
            ] as const
          ).map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setDirection(option.value)}
              aria-pressed={direction === option.value}
              className={[
                'h-8 rounded-lg text-xs font-semibold transition-colors',
                direction === option.value
                  ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-700 dark:text-white'
                  : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200',
              ].join(' ')}
            >
              {option.label}
            </button>
          ))}
        </div>

        <div className="mt-2 grid grid-cols-2 gap-2">
          <FilterSelect
            label="Filter by status"
            value={status}
            onChange={(value) => setStatus(value as StatusFilter)}
          >
            <option value="all">All statuses</option>
            <option value="pending">Pending</option>
            <option value="paid">Paid</option>
          </FilterSelect>

          <FilterSelect
            label="Sort transactions"
            value={order}
            onChange={(value) => setOrder(value as Order)}
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </FilterSelect>
        </div>
      </section>

      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="text-xs text-zinc-500 dark:text-zinc-400" aria-live="polite">
          {transactions.length === 0
            ? 'No transactions yet'
            : `Showing ${filtered.length} of ${transactions.length}`}
        </p>
        {hasFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="text-xs font-semibold text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
          >
            Clear filters
          </button>
        )}
      </div>

      <div className="mt-2">
        {filtered.length > 0 ? (
          <div className="app-card divide-y divide-black/[0.05] overflow-hidden dark:divide-white/[0.06]">
            {filtered.map((transaction) => (
              <TransactionRow key={transaction.id} transaction={transaction} />
            ))}
          </div>
        ) : transactions.length === 0 ? (
          <EmptyState
            icon="receipt"
            title="No transactions yet"
            description="Add money you borrowed or paid for someone, and it will show up here."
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
          <EmptyState
            icon="search"
            title="No matches"
            description="Try another name, or clear the direction and status filters."
            action={
              <button
                type="button"
                onClick={resetFilters}
                className="h-10 rounded-xl border border-zinc-200 bg-white px-4 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/10"
              >
                Clear filters
              </button>
            }
          />
        )}
      </div>
    </div>
  );
}

interface FilterSelectProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}

function FilterSelect({ label, value, onChange, children }: FilterSelectProps) {
  return (
    <div className="relative">
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-10 w-full appearance-none rounded-xl border border-zinc-200 bg-white pr-8 pl-3 text-xs font-semibold text-zinc-700 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-200 dark:focus:border-white/20 dark:focus:ring-white/10"
      >
        {children}
      </select>
      <Icon
        name="chevronDown"
        className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-zinc-500 dark:text-zinc-400"
      />
    </div>
  );
}
