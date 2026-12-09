import { useMemo, useState } from 'react';
import type { Rent, RentObligation } from '../types';
import { useApp } from '../state/AppProvider';
import { formatDate, todayISO } from '../lib/dates';
import { formatMoney } from '../lib/money';
import {
  buildRentPaymentMap,
  isRentOverdue,
  rentObligationTotal,
  rentPaidMinor,
  type RentStatus,
} from '../lib/finance';
import { frequencyLabel } from '../lib/categories';
import { RentSheet, type RentSheetState } from '../components/RentSheet';
import { EmptyState } from '../components/EmptyState';
import { Icon } from '../components/Icon';

export function RentView() {
  const { rents, rentObligations, rentPayments, currency } = useApp();
  const [sheet, setSheet] = useState<RentSheetState | null>(null);

  const today = todayISO();
  const month = today.slice(0, 7);
  const paymentsByObligation = useMemo(
    () => buildRentPaymentMap(rentPayments),
    [rentPayments],
  );

  const stats = useMemo(() => {
    let openMinor = 0;
    let dueThisMonthMinor = 0;
    let overdueMinor = 0;
    let overdueCount = 0;

    for (const obligation of rentObligations) {
      const total = rentObligationTotal(obligation);
      const paid = rentPaidMinor(obligation, paymentsByObligation);
      const outstanding = Math.max(0, total - paid);
      openMinor += outstanding;
      if (obligation.dueDate.startsWith(`${month}-`)) dueThisMonthMinor += outstanding;
      if (isRentOverdue(obligation, paymentsByObligation, today)) {
        overdueMinor += outstanding;
        overdueCount += 1;
      }
    }

    return { openMinor, dueThisMonthMinor, overdueMinor, overdueCount };
  }, [rentObligations, paymentsByObligation, month, today]);

  const sortedRents = useMemo(
    () =>
      [...rents].sort((a, b) => {
        if (a.active !== b.active) return a.active ? -1 : 1;
        return a.name.localeCompare(b.name);
      }),
    [rents],
  );

  return (
    <div>
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Rent</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Periods, payments and linked expenses.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setSheet({ mode: 'add' })}
          className="hidden h-10 shrink-0 items-center gap-1.5 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white hover:bg-zinc-800 sm:inline-flex dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          <Icon name="plus" className="size-4" />
          Add rent
        </button>
      </div>

      {rents.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon="building"
            title="No rent tracked yet"
            description="Add a rent and OweMnia will create one period per cycle, track partial payments and keep Money in sync."
            action={
              <button
                type="button"
                onClick={() => setSheet({ mode: 'add' })}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                <Icon name="plus" className="size-4" />
                Add rent
              </button>
            }
          />
        </div>
      ) : (
        <>
          <section className="mt-4 grid grid-cols-2 gap-3" aria-label="Rent summary">
            <div className="app-card p-3.5">
              <p className="text-[10px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
                Outstanding
              </p>
              <p className="tnum mt-1 text-base font-semibold break-words">
                {formatMoney(stats.openMinor, currency)}
              </p>
              <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                Across every period
              </p>
            </div>
            <div
              className={[
                'app-card p-3.5',
                stats.overdueCount > 0 ? 'ring-1 ring-rose-200 dark:ring-rose-500/20' : '',
              ].join(' ')}
            >
              <p className="text-[10px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
                Overdue
              </p>
              <p
                className={[
                  'tnum mt-1 text-base font-semibold break-words',
                  stats.overdueCount > 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-zinc-900 dark:text-zinc-100',
                ].join(' ')}
              >
                {formatMoney(stats.overdueMinor, currency)}
              </p>
              <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                {stats.overdueCount === 0
                  ? 'Nothing past due'
                  : `${stats.overdueCount} ${stats.overdueCount === 1 ? 'period' : 'periods'}`}
              </p>
            </div>
          </section>

          <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-zinc-50 px-3.5 py-2.5 text-xs dark:bg-white/[0.03]">
            <span className="text-zinc-500 dark:text-zinc-400">Due this month</span>
            <span className="tnum font-semibold">
              {formatMoney(stats.dueThisMonthMinor, currency)}
            </span>
          </div>

          <section className="mt-5" aria-labelledby="rent-list-heading">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="rent-list-heading" className="text-sm font-semibold">
                Your rents
              </h2>
              <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
                {rents.filter((rent) => rent.active).length} active
              </span>
            </div>

            <div className="mt-2 space-y-2.5">
              {sortedRents.map((rent) => (
                <RentCard
                  key={rent.id}
                  rent={rent}
                  currency={currency}
                  obligations={rentObligations.filter(
                    (obligation) => obligation.rentId === rent.id,
                  )}
                  paymentsByObligation={paymentsByObligation}
                  today={today}
                />
              ))}
            </div>
          </section>
        </>
      )}

      <button
        type="button"
        onClick={() => setSheet({ mode: 'add' })}
        aria-label="Add rent"
        className="fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 flex size-14 items-center justify-center rounded-full bg-zinc-900 text-white shadow-lg shadow-black/20 transition-colors hover:bg-zinc-800 md:hidden dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
      >
        <Icon name="plus" className="size-6" />
      </button>

      {sheet && <RentSheet state={sheet} onClose={() => setSheet(null)} />}
    </div>
  );
}

function RentCard({
  rent,
  currency,
  obligations,
  paymentsByObligation,
  today,
}: {
  rent: Rent;
  currency: string;
  obligations: RentObligation[];
  paymentsByObligation: Map<string, number>;
  today: string;
}) {
  const overdueCount = obligations.filter((obligation) =>
    isRentOverdue(obligation, paymentsByObligation, today),
  ).length;
  const openMinor = obligations.reduce(
    (sum, obligation) =>
      sum +
      Math.max(
        0,
        rentObligationTotal(obligation) - rentPaidMinor(obligation, paymentsByObligation),
      ),
    0,
  );

  const nextUnpaid = [...obligations]
    .filter(
      (obligation) =>
        obligation.dueDate >= today &&
        rentPaidMinor(obligation, paymentsByObligation) < rentObligationTotal(obligation),
    )
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];

  const latest = [...obligations].sort((a, b) => b.dueDate.localeCompare(a.dueDate))[0];
  const latestStatus: RentStatus | null = latest
    ? rentPaidMinor(latest, paymentsByObligation) >= rentObligationTotal(latest)
      ? 'paid'
      : rentPaidMinor(latest, paymentsByObligation) > 0
        ? 'partial'
        : 'pending'
    : null;

  const detail = !rent.active
    ? 'Paused'
    : obligations.length === 0
      ? `Starts ${formatDate(rent.startDate)}`
      : overdueCount > 0
        ? `${overdueCount} ${overdueCount === 1 ? 'period' : 'periods'} overdue`
        : nextUnpaid
          ? `Next due ${formatDate(nextUnpaid.dueDate)}`
          : 'All periods paid';

  return (
    <a
      href={`#/rent/${encodeURIComponent(rent.id)}`}
      className="app-card block p-4 transition-colors hover:bg-black/[0.015] dark:hover:bg-white/[0.02]"
    >
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
          <Icon name="building" className="size-5" />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <p className="truncate text-sm font-semibold">{rent.name}</p>
            {!rent.active && (
              <span className="shrink-0 rounded-full bg-zinc-100 px-1.5 py-0.5 text-[9px] font-semibold text-zinc-500 dark:bg-white/10 dark:text-zinc-400">
                Paused
              </span>
            )}
            {overdueCount > 0 && (
              <span className="shrink-0 rounded-full bg-rose-50 px-1.5 py-0.5 text-[9px] font-semibold text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                Overdue
              </span>
            )}
            {overdueCount === 0 && latestStatus === 'partial' && (
              <span className="shrink-0 rounded-full bg-amber-50 px-1.5 py-0.5 text-[9px] font-semibold text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
                Partial
              </span>
            )}
          </div>
          <p className="mt-0.5 truncate text-[11px] text-zinc-500 dark:text-zinc-400">
            {formatMoney(rent.amountMinor, currency)} · {frequencyLabel(rent.frequency)}
            {rent.frequency === 'monthly' && rent.dueDay ? ` · day ${rent.dueDay}` : ''}
          </p>
          <p className="mt-1 truncate text-[11px] font-medium text-zinc-600 dark:text-zinc-300">
            {detail}
          </p>
        </div>

        <div className="shrink-0 text-right">
          <p className="text-[10px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
            Open
          </p>
          <p className="tnum mt-0.5 text-sm font-semibold">
            {formatMoney(openMinor, currency)}
          </p>
        </div>
        <Icon
          name="chevronRight"
          className="mt-2 size-4 shrink-0 text-zinc-300 dark:text-zinc-600"
        />
      </div>
    </a>
  );
}
