import { useDeferredValue, useMemo, useState } from 'react';
import type { LedgerEntry, LedgerType } from '../types';
import { useApp } from '../state/AppProvider';
import {
  addMonthsToMonthKey,
  formatDate,
  formatListDate,
  formatMonth,
  monthKeyOf,
  todayISO,
} from '../lib/dates';
import { formatMoney } from '../lib/money';
import {
  ledgerCategoryTotals,
  ledgerMonthlySeries,
  ledgerTotals,
  sortLedgerByNewest,
} from '../lib/finance';
import { frequencyLabel, paymentMethodLabel } from '../lib/categories';
import { EntrySheet, type EntrySheetState } from '../components/EntrySheet';
import { MonthBars, MonthBarsLegend } from '../components/MonthBars';
import { EmptyState } from '../components/EmptyState';
import { Icon } from '../components/Icon';

type TypeFilter = 'all' | LedgerType;
type SortOrder = 'newest' | 'oldest' | 'largest';

export function MoneyView() {
  const {
    ledgerEntries,
    recurringRules,
    currency,
    setRecurringRuleActive,
    deleteRecurringRule,
    confirm,
    showToast,
  } = useApp();

  const today = todayISO();
  const currentMonth = monthKeyOf(today);

  const [month, setMonth] = useState(currentMonth);
  const [form, setForm] = useState<EntrySheetState | null>(null);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sort, setSort] = useState<SortOrder>('newest');
  const [showRules, setShowRules] = useState(false);

  const deferredSearch = useDeferredValue(search);

  const monthEntries = useMemo(
    () => ledgerEntries.filter((entry) => entry.date.startsWith(`${month}-`)),
    [ledgerEntries, month],
  );
  const totals = useMemo(() => ledgerTotals(monthEntries), [monthEntries]);
  const yearEntries = useMemo(
    () => ledgerEntries.filter((entry) => entry.date.startsWith(`${month.slice(0, 4)}-`)),
    [ledgerEntries, month],
  );
  const yearTotals = useMemo(() => ledgerTotals(yearEntries), [yearEntries]);
  const series = useMemo(() => ledgerMonthlySeries(ledgerEntries, month, 6), [ledgerEntries, month]);
  const categories = useMemo(
    () => [...new Set(monthEntries.map((entry) => entry.category))].sort((a, b) => a.localeCompare(b)),
    [monthEntries],
  );
  const breakdown = useMemo(
    () => ledgerCategoryTotals(monthEntries, month, typeFilter === 'income' ? 'income' : 'expense'),
    [monthEntries, month, typeFilter],
  );

  const filtered = useMemo(() => {
    const term = deferredSearch.trim().toLocaleLowerCase();
    const entries = monthEntries.filter((entry) => {
      if (typeFilter !== 'all' && entry.type !== typeFilter) return false;
      if (categoryFilter !== 'all' && entry.category !== categoryFilter) return false;
      if (!term) return true;
      return (
        entry.category.toLocaleLowerCase().includes(term) ||
        entry.note.toLocaleLowerCase().includes(term) ||
        paymentMethodLabel(entry.paymentMethod).toLocaleLowerCase().includes(term)
      );
    });

    if (sort === 'oldest') return [...entries].sort(sortLedgerByNewest).reverse();
    if (sort === 'largest') {
      return [...entries].sort((a, b) => b.amountMinor - a.amountMinor);
    }
    return [...entries].sort(sortLedgerByNewest);
  }, [monthEntries, deferredSearch, typeFilter, categoryFilter, sort]);

  const groups = useMemo(() => {
    const map = new Map<string, LedgerEntry[]>();
    for (const entry of filtered) {
      const list = map.get(entry.date);
      if (list) list.push(entry);
      else map.set(entry.date, [entry]);
    }
    return [...map.entries()];
  }, [filtered]);

  const netMinor = totals.incomeMinor - totals.expenseMinor;
  const yearNetMinor = yearTotals.incomeMinor - yearTotals.expenseMinor;

  function shiftMonth(delta: number) {
    setMonth((value) => addMonthsToMonthKey(value, delta));
    setCategoryFilter('all');
    setSearch('');
  }

  function clearFilters() {
    setSearch('');
    setTypeFilter('all');
    setCategoryFilter('all');
    setSort('newest');
  }

  function openEdit(entry: LedgerEntry) {
    if (entry.source === 'rent') {
      showToast('This expense is managed from the Rent module.', 'info');
      return;
    }
    setForm({ mode: 'edit', entry });
  }

  async function toggleRule(ruleId: string, active: boolean) {
    try {
      await setRecurringRuleActive(ruleId, active);
    } catch {
      showToast("Couldn't update that recurring rule.", 'error');
    }
  }

  async function removeRule(ruleId: string) {
    const confirmed = await confirm({
      title: 'Delete recurring rule?',
      description: 'Entries already created stay in your ledger. Future entries stop being added.',
      confirmLabel: 'Delete rule',
      tone: 'danger',
    });
    if (!confirmed) return;

    try {
      await deleteRecurringRule(ruleId);
      showToast('Recurring rule deleted', 'info');
    } catch {
      showToast("Couldn't delete that recurring rule.", 'error');
    }
  }

  return (
    <div>
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Money</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Income and expenses, stored on this device.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setForm({ mode: 'add' })}
          className="hidden h-10 shrink-0 items-center gap-1.5 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white hover:bg-zinc-800 sm:inline-flex dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          <Icon name="plus" className="size-4" />
          Add entry
        </button>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 rounded-2xl border border-black/[0.06] bg-white p-1.5 dark:border-white/[0.08] dark:bg-[#10151a]">
        <button
          type="button"
          onClick={() => shiftMonth(-1)}
          aria-label="Previous month"
          className="flex size-9 items-center justify-center rounded-xl text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white"
        >
          <Icon name="arrowLeft" className="size-4" />
        </button>
        <div className="min-w-0 text-center">
          <p className="truncate text-sm font-semibold">{formatMonth(month)}</p>
          {month === currentMonth ? (
            <p className="text-[11px] text-zinc-400 dark:text-zinc-500">This month</p>
          ) : (
            <button
              type="button"
              onClick={() => setMonth(currentMonth)}
              className="text-[11px] font-semibold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400"
            >
              Back to this month
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => shiftMonth(1)}
          aria-label="Next month"
          className="flex size-9 items-center justify-center rounded-xl text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white"
        >
          <Icon name="chevronRight" className="size-4" />
        </button>
      </div>

      <section className="app-card mt-3 p-4" aria-label="Month summary">
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-emerald-50/70 p-3 dark:bg-emerald-500/[0.07]">
            <p className="flex items-center gap-1 text-[10px] font-semibold tracking-wide text-emerald-700 uppercase dark:text-emerald-300">
              <Icon name="arrowDownLeft" className="size-3" />
              Income
            </p>
            <p className="tnum mt-1.5 text-lg leading-tight font-semibold break-words text-emerald-700 dark:text-emerald-300">
              {formatMoney(totals.incomeMinor, currency)}
            </p>
          </div>
          <div className="rounded-xl bg-rose-50/70 p-3 dark:bg-rose-500/[0.07]">
            <p className="flex items-center gap-1 text-[10px] font-semibold tracking-wide text-rose-700 uppercase dark:text-rose-300">
              <Icon name="arrowUpRight" className="size-3" />
              Expenses
            </p>
            <p className="tnum mt-1.5 text-lg leading-tight font-semibold break-words text-rose-700 dark:text-rose-300">
              {formatMoney(totals.expenseMinor, currency)}
            </p>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-black/[0.06] pt-2.5 dark:border-white/[0.08]">
          <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">Net this month</span>
          <span
            className={[
              'tnum text-sm font-semibold',
              netMinor > 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : netMinor < 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-zinc-500 dark:text-zinc-400',
            ].join(' ')}
          >
            {netMinor > 0 ? '+' : ''}
            {formatMoney(netMinor, currency)}
          </span>
        </div>

        <div className="mt-4 flex items-center justify-between">
          <p className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">Last 6 months</p>
          <MonthBarsLegend />
        </div>
        <div className="mt-2">
          <MonthBars points={series} currency={currency} />
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-zinc-50 p-2.5 text-center dark:bg-white/[0.03]">
          <div>
            <p className="text-[10px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
              {month.slice(0, 4)} in
            </p>
            <p className="tnum mt-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
              {formatMoney(yearTotals.incomeMinor, currency)}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
              {month.slice(0, 4)} out
            </p>
            <p className="tnum mt-0.5 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
              {formatMoney(yearTotals.expenseMinor, currency)}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
              Year net
            </p>
            <p className="tnum mt-0.5 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200">
              {formatMoney(yearNetMinor, currency)}
            </p>
          </div>
        </div>
      </section>

      {breakdown.length > 0 && (
        <section className="app-card mt-3 p-4" aria-label="Category breakdown">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-sm font-semibold">
              {typeFilter === 'income' ? 'Where it came from' : 'Where it went'}
            </h2>
            <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
              {breakdown.length} {breakdown.length === 1 ? 'category' : 'categories'}
            </span>
          </div>
          <ul className="mt-3 space-y-2.5">
            {breakdown.slice(0, 5).map((item) => (
              <li key={item.category}>
                <div className="flex items-baseline justify-between gap-3 text-xs">
                  <span className="truncate font-medium">{item.category}</span>
                  <span className="tnum shrink-0 text-zinc-500 dark:text-zinc-400">
                    {formatMoney(item.amountMinor, currency)}
                  </span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-white/[0.06]">
                  <div
                    className={[
                      'h-full rounded-full',
                      typeFilter === 'income' ? 'bg-emerald-500' : 'bg-rose-400',
                    ].join(' ')}
                    style={{ width: `${Math.max(2, item.percent)}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-5" aria-labelledby="ledger-heading">
        <div className="flex items-center justify-between gap-3">
          <h2 id="ledger-heading" className="text-sm font-semibold">
            Your ledger
          </h2>
          <button
            type="button"
            onClick={() => setShowRules((value) => !value)}
            aria-expanded={showRules}
            className={[
              'inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-semibold transition-colors',
              showRules
                ? 'border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-900'
                : 'border-black/[0.08] text-zinc-600 hover:bg-zinc-100 dark:border-white/10 dark:text-zinc-300 dark:hover:bg-white/10',
            ].join(' ')}
          >
            <Icon name="refresh" className="size-3.5" />
            Recurring
            {recurringRules.length > 0 && <span>{recurringRules.length}</span>}
          </button>
        </div>

        {showRules && (
          <div className="app-card mt-2.5 overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-black/[0.06] px-4 py-3 dark:border-white/[0.08]">
              <p className="text-[11px] leading-snug text-zinc-500 dark:text-zinc-400">
                Due entries are added automatically.
              </p>
              <button
                type="button"
                onClick={() => setForm({ mode: 'add', repeat: true })}
                className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-zinc-900 px-2.5 text-[11px] font-semibold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                <Icon name="plus" className="size-3.5" />
                New
              </button>
            </div>

            {recurringRules.length === 0 ? (
              <p className="px-4 py-5 text-center text-xs text-zinc-500 dark:text-zinc-400">
                No recurring entries yet. Turn on “Repeat this entry” when adding one.
              </p>
            ) : (
              <ul className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                {recurringRules.map((rule) => {
                  const ended = Boolean(rule.endDate && rule.endDate < today);
                  const detail = !rule.active
                    ? 'Paused'
                    : ended
                      ? 'Ended'
                      : `Next ${formatDate(rule.nextDueDate)}`;
                  return (
                    <li key={rule.id} className="flex items-center gap-3 px-4 py-3">
                      <span
                        className={[
                          'flex size-8 shrink-0 items-center justify-center rounded-xl text-[11px] font-semibold',
                          rule.type === 'income'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'
                            : 'bg-zinc-100 text-zinc-600 dark:bg-white/[0.06] dark:text-zinc-300',
                        ].join(' ')}
                      >
                        {rule.category.slice(0, 1).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{rule.category}</p>
                        <p className="mt-0.5 truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                          {frequencyLabel(rule.frequency)} · {detail} ·{' '}
                          <span className="tnum">{formatMoney(rule.amountMinor, currency)}</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={rule.active}
                        aria-label={rule.active ? `Pause ${rule.category}` : `Resume ${rule.category}`}
                        onClick={() => void toggleRule(rule.id, !rule.active)}
                        className={[
                          'relative h-6 w-10 shrink-0 rounded-full transition-colors',
                          rule.active ? 'bg-emerald-500' : 'bg-zinc-300 dark:bg-zinc-600',
                        ].join(' ')}
                      >
                        <span
                          className={[
                            'absolute top-0.5 size-5 rounded-full bg-white shadow transition-transform',
                            rule.active ? 'translate-x-[18px]' : 'translate-x-0.5',
                          ].join(' ')}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => void removeRule(rule.id)}
                        aria-label={`Delete ${rule.category} rule`}
                        className="flex size-8 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                      >
                        <Icon name="trash" className="size-4" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}

        {monthEntries.length > 0 && (
          <div className="mt-3">
            <div className="relative">
              <Icon
                name="search"
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500"
              />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search category, note or method"
                aria-label="Search ledger"
                className="h-10 w-full rounded-xl border border-zinc-200 bg-white pr-3 pl-9 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-white/20 dark:focus:ring-white/10"
              />
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {(['all', 'expense', 'income'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setTypeFilter(option)}
                  aria-pressed={typeFilter === option}
                  className={[
                    'h-7 rounded-full px-2.5 text-[11px] font-semibold capitalize transition-colors',
                    typeFilter === option
                      ? option === 'income'
                        ? 'bg-emerald-600 text-white'
                        : option === 'expense'
                          ? 'bg-rose-500 text-white'
                          : 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                      : 'bg-black/[0.04] text-zinc-600 hover:bg-black/[0.08] dark:bg-white/[0.06] dark:text-zinc-300 dark:hover:bg-white/10',
                  ].join(' ')}
                >
                  {option === 'all' ? 'All' : option === 'income' ? 'Income' : 'Expenses'}
                </button>
              ))}

              <select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(event) => setCategoryFilter(event.target.value)}
                className="h-7 max-w-[9.5rem] rounded-full border border-black/[0.08] bg-white px-2 text-[11px] font-semibold text-zinc-600 focus:outline-none dark:border-white/10 dark:bg-[#10151a] dark:text-zinc-300"
              >
                <option value="all">All categories</option>
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>

              <select
                aria-label="Sort entries"
                value={sort}
                onChange={(event) => setSort(event.target.value as SortOrder)}
                className="h-7 rounded-full border border-black/[0.08] bg-white px-2 text-[11px] font-semibold text-zinc-600 focus:outline-none dark:border-white/10 dark:bg-[#10151a] dark:text-zinc-300"
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="largest">Largest first</option>
              </select>
            </div>
          </div>
        )}

        {monthEntries.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              icon="wallet"
              title={`Nothing in ${formatMonth(month, 'short')}`}
              description="Add income or an expense to start this month's ledger."
              action={
                <button
                  type="button"
                  onClick={() => setForm({ mode: 'add' })}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
                >
                  <Icon name="plus" className="size-4" />
                  Add entry
                </button>
              }
            />
          </div>
        ) : filtered.length === 0 ? (
          <div className="app-card mt-3 px-5 py-8 text-center">
            <p className="text-sm font-semibold">No matching entries</p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Try a different search or clear the filters.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="mt-3 inline-flex h-9 items-center rounded-lg border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/10"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className="mt-3 space-y-4">
            {groups.map(([date, entries]) => {
              const dayNet = entries.reduce(
                (sum, entry) =>
                  sum + (entry.type === 'income' ? entry.amountMinor : -entry.amountMinor),
                0,
              );
              return (
                <div key={date}>
                  <div className="flex items-baseline justify-between gap-3 px-1">
                    <h3 className="text-[11px] font-semibold tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
                      {formatListDate(date)}
                    </h3>
                    <span
                      className={[
                        'tnum text-[11px] font-semibold',
                        dayNet > 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : dayNet < 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-zinc-400',
                      ].join(' ')}
                    >
                      {dayNet > 0 ? '+' : ''}
                      {formatMoney(dayNet, currency)}
                    </span>
                  </div>
                  <div className="app-card mt-1.5 divide-y divide-black/[0.05] overflow-hidden dark:divide-white/[0.06]">
                    {entries.map((entry) => (
                      <LedgerRow
                        key={entry.id}
                        entry={entry}
                        currency={currency}
                        onOpen={() => openEdit(entry)}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <button
        type="button"
        onClick={() => setForm({ mode: 'add' })}
        aria-label="Add income or expense"
        className="fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 flex size-14 items-center justify-center rounded-full bg-zinc-900 text-white shadow-lg shadow-black/20 transition-colors hover:bg-zinc-800 md:hidden dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
      >
        <Icon name="plus" className="size-6" />
      </button>

      {form && (
        <EntrySheet key={form.mode === 'edit' ? form.entry.id : `add-${String(form.repeat)}`} state={form} onClose={() => setForm(null)} />
      )}
    </div>
  );
}

function LedgerRow({
  entry,
  currency,
  onOpen,
}: {
  entry: LedgerEntry;
  currency: string;
  onOpen: () => void;
}) {
  const income = entry.type === 'income';

  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.02]"
    >
      <span
        className={[
          'flex size-9 shrink-0 items-center justify-center rounded-xl text-[11px] font-semibold',
          income
            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'
            : 'bg-zinc-100 text-zinc-600 dark:bg-white/[0.06] dark:text-zinc-300',
        ].join(' ')}
        aria-hidden="true"
      >
        {entry.category.slice(0, 1).toUpperCase() || '?'}
      </span>

      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-sm font-semibold">{entry.category}</span>
          {entry.recurrenceId && (
            <Icon
              name="refresh"
              className="size-3 shrink-0 text-zinc-400 dark:text-zinc-500"
            />
          )}
          {entry.source === 'rent' && (
            <span className="shrink-0 rounded-full bg-amber-50 px-1.5 py-0.5 text-[9px] font-semibold text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
              Rent
            </span>
          )}
        </span>
        <span className="mt-0.5 block truncate text-xs text-zinc-500 dark:text-zinc-400">
          {entry.note || paymentMethodLabel(entry.paymentMethod)}
        </span>
      </span>

      <span
        className={[
          'tnum shrink-0 text-sm font-semibold',
          income ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-900 dark:text-zinc-100',
        ].join(' ')}
      >
        {income ? '+' : '−'}
        {formatMoney(entry.amountMinor, currency)}
      </span>
    </button>
  );
}
