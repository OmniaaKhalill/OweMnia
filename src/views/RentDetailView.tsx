import { useMemo, useState } from 'react';
import type { RentObligation, RentPayment } from '../types';
import { useApp } from '../state/AppProvider';
import { formatDate, formatMonth, todayISO } from '../lib/dates';
import { formatMoney } from '../lib/money';
import {
  buildRentPaymentMap,
  isRentOverdue,
  rentObligationTotal,
  rentPaidMinor,
  rentStatus,
  type RentStatus,
} from '../lib/finance';
import { frequencyLabel, paymentMethodLabel } from '../lib/categories';
import { hasManualRentOverlap } from '../lib/rent';
import { RentSheet, type RentSheetState } from '../components/RentSheet';
import { RentPaymentSheet } from '../components/RentPaymentSheet';
import { RentObligationSheet } from '../components/RentObligationSheet';
import { EmptyState } from '../components/EmptyState';
import { Icon } from '../components/Icon';

export function RentDetailView({ rentId }: { rentId: string }) {
  const {
    rents,
    rentObligations,
    rentPayments,
    ledgerEntries,
    currency,
    setRentActive,
    deleteRentPayment,
    confirm,
    showToast,
  } = useApp();

  const [rentSheet, setRentSheet] = useState<RentSheetState | null>(null);
  const [paymentSheet, setPaymentSheet] = useState<{
    obligation: RentObligation;
    payment?: RentPayment;
  } | null>(null);
  const [obligationSheet, setObligationSheet] = useState<RentObligation | null>(null);
  const [showPaid, setShowPaid] = useState(false);

  const rent = rents.find((item) => item.id === rentId);
  const today = todayISO();

  const obligations = useMemo(
    () => rentObligations.filter((obligation) => obligation.rentId === rentId),
    [rentObligations, rentId],
  );
  const paymentsByObligation = useMemo(
    () => buildRentPaymentMap(rentPayments),
    [rentPayments],
  );

  const stats = useMemo(() => {
    let totalMinor = 0;
    let paidMinor = 0;
    let overdueCount = 0;

    for (const obligation of obligations) {
      totalMinor += rentObligationTotal(obligation);
      paidMinor += rentPaidMinor(obligation, paymentsByObligation);
      if (isRentOverdue(obligation, paymentsByObligation, today)) overdueCount += 1;
    }

    return { totalMinor, paidMinor, overdueCount, openMinor: totalMinor - paidMinor };
  }, [obligations, paymentsByObligation, today]);

  const openObligations = obligations
    .filter(
      (obligation) =>
        rentPaidMinor(obligation, paymentsByObligation) < rentObligationTotal(obligation),
    )
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const paidObligations = obligations
    .filter(
      (obligation) =>
        rentPaidMinor(obligation, paymentsByObligation) >= rentObligationTotal(obligation),
    )
    .sort((a, b) => b.dueDate.localeCompare(a.dueDate));

  const paymentsForObligation = (obligationId: string) =>
    rentPayments
      .filter((payment) => payment.obligationId === obligationId)
      .sort((a, b) => b.date.localeCompare(a.date));

  async function toggleActive() {
    if (!rent) return;
    try {
      await setRentActive(rent.id, !rent.active);
      showToast(rent.active ? 'Rent paused' : 'Rent active');
    } catch {
      showToast("Couldn't update this rent.", 'error');
    }
  }

  async function removePayment(payment: RentPayment) {
    const confirmed = await confirm({
      title: 'Delete this payment?',
      description: 'The linked Rent expense is also removed from Money.',
      confirmLabel: 'Delete payment',
      tone: 'danger',
    });
    if (!confirmed) return;

    try {
      await deleteRentPayment(payment.id);
      showToast('Payment deleted', 'info');
    } catch {
      showToast("Couldn't delete that payment.", 'error');
    }
  }

  if (!rent) {
    return (
      <div>
        <a
          href="#/rent"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
        >
          <Icon name="arrowLeft" className="size-4" />
          All rent
        </a>
        <div className="mt-6">
          <EmptyState
            icon="building"
            title="Rent not found"
            description="It may have been deleted. Your other records are safe."
            action={
              <a
                href="#/rent"
                className="inline-flex h-10 items-center rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white dark:bg-white dark:text-zinc-900"
              >
                Back to rent
              </a>
            }
          />
        </div>
      </div>
    );
  }

  return (
    <div>
      <a
        href="#/rent"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
      >
        <Icon name="arrowLeft" className="size-4" />
        All rent
      </a>

      <div className="mt-3 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-semibold tracking-tight">{rent.name}</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            {formatMoney(rent.amountMinor, currency)} · {frequencyLabel(rent.frequency)}
            {rent.frequency === 'monthly' && rent.dueDay ? ` · due day ${rent.dueDay}` : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setRentSheet({ mode: 'edit', rent })}
          className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/10"
        >
          <Icon name="edit" className="size-4" />
          Edit
        </button>
      </div>

      <section className="app-card mt-4 p-4" aria-label="Rent summary">
        <div className="grid grid-cols-3 gap-2 text-center">
          <div>
            <p className="text-[10px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
              Billed
            </p>
            <p className="tnum mt-1 text-xs font-semibold">
              {formatMoney(stats.totalMinor, currency)}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
              Paid
            </p>
            <p className="tnum mt-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              {formatMoney(stats.paidMinor, currency)}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
              Open
            </p>
            <p
              className={[
                'tnum mt-1 text-xs font-semibold',
                stats.openMinor > 0
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-zinc-900 dark:text-zinc-100',
              ].join(' ')}
            >
              {formatMoney(stats.openMinor, currency)}
            </p>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between gap-3 border-t border-black/[0.06] pt-3 dark:border-white/[0.08]">
          <div className="min-w-0">
            <p className="text-xs font-semibold">
              {rent.active ? 'Active' : 'Paused'}
              {stats.overdueCount > 0 && (
                <span className="ml-2 font-medium text-rose-600 dark:text-rose-400">
                  {stats.overdueCount} overdue
                </span>
              )}
            </p>
            <p className="mt-0.5 truncate text-[11px] text-zinc-500 dark:text-zinc-400">
              From {formatDate(rent.startDate)}
              {rent.endDate ? ` to ${formatDate(rent.endDate)}` : ''}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={rent.active}
            aria-label={rent.active ? 'Pause rent' : 'Activate rent'}
            onClick={() => void toggleActive()}
            className={[
              'relative h-6 w-10 shrink-0 rounded-full transition-colors',
              rent.active ? 'bg-emerald-500' : 'bg-zinc-300 dark:bg-zinc-600',
            ].join(' ')}
          >
            <span
              className={[
                'absolute top-0.5 size-5 rounded-full bg-white shadow transition-transform',
                rent.active ? 'translate-x-[18px]' : 'translate-x-0.5',
              ].join(' ')}
            />
          </button>
        </div>

        {!rent.active && (
          <p className="mt-3 flex items-start gap-2 rounded-xl bg-zinc-50 px-3 py-2.5 text-xs text-zinc-500 dark:bg-white/[0.03] dark:text-zinc-400">
            <Icon name="info" className="mt-0.5 size-3.5 shrink-0" />
            Paused rents keep their history but stop creating new periods.
          </p>
        )}

        {rent.notes && (
          <p className="mt-3 border-t border-black/[0.06] pt-3 text-xs leading-relaxed whitespace-pre-wrap text-zinc-600 dark:border-white/[0.08] dark:text-zinc-300">
            {rent.notes}
          </p>
        )}
      </section>

      <section className="mt-5" aria-labelledby="open-periods-heading">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="open-periods-heading" className="text-sm font-semibold">
            Open periods
          </h2>
          <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
            {openObligations.length}
          </span>
        </div>

        {openObligations.length === 0 ? (
          <p className="app-card mt-2 px-4 py-5 text-center text-xs text-zinc-500 dark:text-zinc-400">
            Nothing due. Every started period is fully paid.
          </p>
        ) : (
          <div className="mt-2 space-y-2.5">
            {openObligations.map((obligation) => (
              <ObligationCard
                key={obligation.id}
                obligation={obligation}
                currency={currency}
                payments={paymentsForObligation(obligation.id)}
                paymentsByObligation={paymentsByObligation}
                today={today}
                overlapsManualRent={hasManualRentOverlap(ledgerEntries, obligation.dueDate)}
                onPay={() => setPaymentSheet({ obligation })}
                onEdit={() => setObligationSheet(obligation)}
                onEditPayment={(payment) => setPaymentSheet({ obligation, payment })}
                onDeletePayment={(payment) => void removePayment(payment)}
              />
            ))}
          </div>
        )}
      </section>

      <section className="mt-6" aria-labelledby="paid-periods-heading">
        <button
          type="button"
          onClick={() => setShowPaid((value) => !value)}
          aria-expanded={showPaid}
          className="flex w-full items-center justify-between gap-3 text-left"
        >
          <h2 id="paid-periods-heading" className="text-sm font-semibold">
            Paid periods
          </h2>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
            {paidObligations.length}
            <Icon
              name="chevronDown"
              className={[
                'size-3.5 transition-transform',
                showPaid ? 'rotate-180' : '',
              ].join(' ')}
            />
          </span>
        </button>

        {showPaid && (
          <div className="mt-2 space-y-2.5">
            {paidObligations.length === 0 ? (
              <p className="app-card px-4 py-5 text-center text-xs text-zinc-500 dark:text-zinc-400">
                No fully paid periods yet.
              </p>
            ) : (
              paidObligations.map((obligation) => (
                <ObligationCard
                  key={obligation.id}
                  obligation={obligation}
                  currency={currency}
                  payments={paymentsForObligation(obligation.id)}
                  paymentsByObligation={paymentsByObligation}
                  today={today}
                  overlapsManualRent={hasManualRentOverlap(ledgerEntries, obligation.dueDate)}
                  onPay={() => setPaymentSheet({ obligation })}
                  onEdit={() => setObligationSheet(obligation)}
                  onEditPayment={(payment) => setPaymentSheet({ obligation, payment })}
                  onDeletePayment={(payment) => void removePayment(payment)}
                />
              ))
            )}
          </div>
        )}
      </section>

      {paymentSheet && (
        <RentPaymentSheet
          obligation={paymentSheet.obligation}
          payment={paymentSheet.payment}
          onClose={() => setPaymentSheet(null)}
        />
      )}

      {obligationSheet && (
        <RentObligationSheet
          obligation={obligationSheet}
          onClose={() => setObligationSheet(null)}
        />
      )}

      {rentSheet && <RentSheet state={rentSheet} onClose={() => setRentSheet(null)} />}
    </div>
  );
}

function periodLabel(periodKey: string): string {
  if (/^\d{4}-\d{2}$/.test(periodKey)) return formatMonth(periodKey);
  if (/^\d{4}-Q[1-4]$/.test(periodKey)) {
    return `${periodKey.slice(5)} ${periodKey.slice(0, 4)}`;
  }
  if (/^\d{4}$/.test(periodKey)) return periodKey;
  return formatDate(periodKey);
}

function ObligationCard({
  obligation,
  currency,
  payments,
  paymentsByObligation,
  today,
  overlapsManualRent,
  onPay,
  onEdit,
  onEditPayment,
  onDeletePayment,
}: {
  obligation: RentObligation;
  currency: string;
  payments: RentPayment[];
  paymentsByObligation: Map<string, number>;
  today: string;
  overlapsManualRent: boolean;
  onPay: () => void;
  onEdit: () => void;
  onEditPayment: (payment: RentPayment) => void;
  onDeletePayment: (payment: RentPayment) => void;
}) {
  const totalMinor = rentObligationTotal(obligation);
  const paidMinor = rentPaidMinor(obligation, paymentsByObligation);
  const remainingMinor = Math.max(0, totalMinor - paidMinor);
  const status = rentStatus(obligation, paymentsByObligation);
  const overdue = isRentOverdue(obligation, paymentsByObligation, today);
  const chargesTotal = obligation.charges.reduce((sum, charge) => sum + charge.amountMinor, 0);

  return (
    <article className="app-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{periodLabel(obligation.periodKey)}</p>
          <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
            Due {formatDate(obligation.dueDate)}
          </p>
        </div>
        <RentStatusPill status={status} overdue={overdue} />
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-zinc-50 p-2.5 text-center dark:bg-white/[0.03]">
        <div>
          <p className="text-[9px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
            Total
          </p>
          <p className="tnum mt-0.5 text-[11px] font-semibold">
            {formatMoney(totalMinor, currency)}
          </p>
        </div>
        <div>
          <p className="text-[9px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
            Paid
          </p>
          <p className="tnum mt-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
            {formatMoney(paidMinor, currency)}
          </p>
        </div>
        <div>
          <p className="text-[9px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
            Left
          </p>
          <p className="tnum mt-0.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
            {formatMoney(remainingMinor, currency)}
          </p>
        </div>
      </div>

      {obligation.charges.length > 0 && (
        <div className="mt-2.5">
          <p className="text-[10px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
            Base {formatMoney(obligation.baseMinor, currency)} + charges{' '}
            {formatMoney(chargesTotal, currency)}
          </p>
          <ul className="mt-1 space-y-0.5">
            {obligation.charges.map((charge, index) => (
              <li
                key={`${charge.label}-${index}`}
                className="flex items-baseline justify-between gap-3 text-[11px] text-zinc-500 dark:text-zinc-400"
              >
                <span className="truncate">{charge.label}</span>
                <span className="tnum shrink-0">{formatMoney(charge.amountMinor, currency)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {obligation.note && (
        <p className="mt-2.5 text-[11px] leading-relaxed whitespace-pre-wrap text-zinc-500 dark:text-zinc-400">
          {obligation.note}
        </p>
      )}

      {overlapsManualRent && (
        <p className="mt-2.5 flex items-start gap-1.5 rounded-lg bg-amber-50 px-2.5 py-2 text-[11px] font-medium text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
          <Icon name="alertTriangle" className="mt-0.5 size-3 shrink-0" />
          A manual Rent expense exists in this month. Check Money for double counting.
        </p>
      )}

      <div className="mt-3 flex items-center gap-2">
        {remainingMinor > 0 && (
          <button
            type="button"
            onClick={onPay}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-900 px-3 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            <Icon name="wallet" className="size-3.5" />
            Record payment
          </button>
        )}
        <button
          type="button"
          onClick={onEdit}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/10"
        >
          <Icon name="edit" className="size-3.5" />
          Charges & note
        </button>
      </div>

      {payments.length > 0 && (
        <ul className="mt-3 divide-y divide-black/[0.05] border-t border-black/[0.06] pt-1 dark:divide-white/[0.06] dark:border-white/[0.08]">
          {payments.map((payment) => (
            <li key={payment.id} className="flex items-center gap-2 py-2">
              <button
                type="button"
                onClick={() => onEditPayment(payment)}
                className="min-w-0 flex-1 text-left"
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-xs font-medium">
                    {formatDate(payment.date)}
                  </span>
                  <span className="tnum shrink-0 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    {formatMoney(payment.amountMinor, currency)}
                  </span>
                </span>
                <span className="mt-0.5 block truncate text-[10px] text-zinc-400 dark:text-zinc-500">
                  {paymentMethodLabel(payment.paymentMethod ?? 'cash')}
                  {payment.note ? ` · ${payment.note}` : ''}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onDeletePayment(payment)}
                aria-label={`Delete payment on ${formatDate(payment.date)}`}
                className="flex size-8 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
              >
                <Icon name="trash" className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

function RentStatusPill({ status, overdue }: { status: RentStatus; overdue: boolean }) {
  const label = overdue ? 'Overdue' : status === 'paid' ? 'Paid' : status === 'partial' ? 'Partial' : 'Pending';
  const tone = overdue
    ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300'
    : status === 'paid'
      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'
      : status === 'partial'
        ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300'
        : 'bg-zinc-100 text-zinc-600 dark:bg-white/10 dark:text-zinc-300';

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${tone}`}
    >
      {status === 'paid' && !overdue && <Icon name="check" className="size-2.5" />}
      {label}
    </span>
  );
}
