import type {
  CardStatement,
  IouPayment,
  LedgerEntry,
  RentObligation,
  RentPayment,
  SavingsEntry,
  SavingsGoal,
  Transaction,
} from '../types';
import { personKey } from './names';
import { totalUnpaidBalance } from './creditCards';
import { addMonthsToMonthKey, monthRange } from './dates';

export type IouDisplayStatus = 'pending' | 'partial' | 'paid';
export type RentStatus = 'pending' | 'partial' | 'paid';

export function sumMinor(values: number[]): number {
  let total = 0;
  for (const value of values) total += value;
  return total;
}

/** Total recorded repayments per IOU transaction. */
export function buildIouPaymentMap(payments: IouPayment[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const payment of payments) {
    map.set(payment.transactionId, (map.get(payment.transactionId) ?? 0) + payment.amountMinor);
  }
  return map;
}

/**
 * Settled amount for an IOU. Records imported from v1 may have `status: paid`
 * with no repayment rows; those count as fully settled without inventing history.
 */
export function iouSettledMinor(
  transaction: Transaction,
  paymentsByTransaction: Map<string, number>,
): number {
  const recorded = paymentsByTransaction.get(transaction.id) ?? 0;
  if (recorded > 0) return Math.min(recorded, transaction.amountMinor);
  return transaction.status === 'paid' ? transaction.amountMinor : 0;
}

export function iouOutstandingMinor(
  transaction: Transaction,
  paymentsByTransaction: Map<string, number>,
): number {
  return Math.max(0, transaction.amountMinor - iouSettledMinor(transaction, paymentsByTransaction));
}

export function iouDisplayStatus(
  transaction: Transaction,
  paymentsByTransaction: Map<string, number>,
): IouDisplayStatus {
  const settled = iouSettledMinor(transaction, paymentsByTransaction);
  if (settled <= 0) return 'pending';
  if (settled >= transaction.amountMinor) return 'paid';
  return 'partial';
}

export interface IouTotals {
  youOweMinor: number;
  owedToYouMinor: number;
  /** Transactions with money still outstanding (pending + partially paid). */
  openCount: number;
  partialCount: number;
  settledCount: number;
  peopleCount: number;
}

export function iouTotals(
  transactions: Transaction[],
  payments: IouPayment[],
): IouTotals {
  const paymentsByTransaction = buildIouPaymentMap(payments);
  const people = new Set<string>();

  let youOweMinor = 0;
  let owedToYouMinor = 0;
  let openCount = 0;
  let partialCount = 0;
  let settledCount = 0;

  for (const transaction of transactions) {
    people.add(personKey(transaction.person));

    const settled = iouSettledMinor(transaction, paymentsByTransaction);
    const outstanding = Math.max(0, transaction.amountMinor - settled);

    if (outstanding === 0) {
      settledCount += 1;
      continue;
    }

    openCount += 1;
    if (settled > 0) partialCount += 1;
    if (transaction.direction === 'i_owe') youOweMinor += outstanding;
    else owedToYouMinor += outstanding;
  }

  return {
    youOweMinor,
    owedToYouMinor,
    openCount,
    partialCount,
    settledCount,
    peopleCount: people.size,
  };
}

export function rentObligationTotal(obligation: RentObligation): number {
  return obligation.baseMinor + sumMinor(obligation.charges.map((charge) => charge.amountMinor));
}

/** Total recorded payments per rent obligation. */
export function buildRentPaymentMap(payments: RentPayment[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const payment of payments) {
    map.set(payment.obligationId, (map.get(payment.obligationId) ?? 0) + payment.amountMinor);
  }
  return map;
}

export function rentPaidMinor(
  obligation: RentObligation,
  paymentsByObligation: Map<string, number>,
): number {
  return Math.min(rentObligationTotal(obligation), paymentsByObligation.get(obligation.id) ?? 0);
}

export function rentStatus(
  obligation: RentObligation,
  paymentsByObligation: Map<string, number>,
): RentStatus {
  const total = rentObligationTotal(obligation);
  const paid = rentPaidMinor(obligation, paymentsByObligation);
  if (paid <= 0 || total <= 0) return 'pending';
  if (paid >= total) return 'paid';
  return 'partial';
}

export function isRentOverdue(
  obligation: RentObligation,
  paymentsByObligation: Map<string, number>,
  todayISO: string,
): boolean {
  return obligation.dueDate < todayISO && rentStatus(obligation, paymentsByObligation) !== 'paid';
}

export interface LedgerTotals {
  incomeMinor: number;
  expenseMinor: number;
}

export function ledgerTotals(entries: LedgerEntry[]): LedgerTotals {
  let incomeMinor = 0;
  let expenseMinor = 0;
  for (const entry of entries) {
    if (entry.type === 'income') incomeMinor += entry.amountMinor;
    else expenseMinor += entry.amountMinor;
  }
  return { incomeMinor, expenseMinor };
}

export function ledgerTotalsForMonth(entries: LedgerEntry[], monthKey: string): LedgerTotals {
  return ledgerTotals(entries.filter((entry) => entry.date.startsWith(`${monthKey}-`)));
}

export function sortLedgerByNewest(a: LedgerEntry, b: LedgerEntry): number {
  if (a.date !== b.date) return a.date < b.date ? 1 : -1;
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? 1 : -1;
  return a.id < b.id ? 1 : -1;
}

export interface CategoryTotal {
  category: string;
  amountMinor: number;
  /** Share of the selected month's total for this type, 0-100. */
  percent: number;
}

/** Totals per category for one month, largest first. */
export function ledgerCategoryTotals(
  entries: LedgerEntry[],
  monthKey: string,
  type: LedgerEntry['type'],
): CategoryTotal[] {
  const totals = new Map<string, number>();
  let overall = 0;

  for (const entry of entries) {
    if (entry.type !== type || !entry.date.startsWith(`${monthKey}-`)) continue;
    totals.set(entry.category, (totals.get(entry.category) ?? 0) + entry.amountMinor);
    overall += entry.amountMinor;
  }

  return [...totals.entries()]
    .map(([category, amountMinor]) => ({
      category,
      amountMinor,
      percent: overall > 0 ? Math.round((amountMinor / overall) * 100) : 0,
    }))
    .sort((a, b) => b.amountMinor - a.amountMinor);
}

export interface MonthSeriesPoint {
  /** YYYY-MM */
  month: string;
  incomeMinor: number;
  expenseMinor: number;
}

/** Income and expense totals for the last `count` months ending at endMonth. */
export function ledgerMonthlySeries(
  entries: LedgerEntry[],
  endMonth: string,
  count = 6,
): MonthSeriesPoint[] {
  const safeCount = Math.max(1, Math.min(24, Math.trunc(count) || 6));
  const startMonth = addMonthsToMonthKey(endMonth, -(safeCount - 1));
  const months = monthRange(startMonth, endMonth, safeCount);
  const byMonth = new Map<string, MonthSeriesPoint>();

  for (const month of months) {
    byMonth.set(month, { month, incomeMinor: 0, expenseMinor: 0 });
  }

  for (const entry of entries) {
    const point = byMonth.get(entry.date.slice(0, 7));
    if (!point) continue;
    if (entry.type === 'income') point.incomeMinor += entry.amountMinor;
    else point.expenseMinor += entry.amountMinor;
  }

  return months.map((month) => byMonth.get(month)!);
}

/** Sum of contributions minus withdrawals across every savings entry. */
export function savingsBalance(entries: SavingsEntry[]): number {
  let balance = 0;
  for (const entry of entries) {
    balance += entry.type === 'contribution' ? entry.amountMinor : -entry.amountMinor;
  }
  return balance;
}

export function savingsByGoal(entries: SavingsEntry[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const entry of entries) {
    const delta = entry.type === 'contribution' ? entry.amountMinor : -entry.amountMinor;
    map.set(entry.goalId, (map.get(entry.goalId) ?? 0) + delta);
  }
  return map;
}

/** 0-100, capped for display. A non-positive target reports 0. */
export function savingsPercent(currentMinor: number, targetMinor: number): number {
  if (targetMinor <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((currentMinor / targetMinor) * 100)));
}

export function goalBalance(goal: SavingsGoal, balances: Map<string, number>): number {
  return Math.max(0, balances.get(goal.id) ?? 0);
}

export interface SavingsEntryTotals {
  contributionsMinor: number;
  withdrawalsMinor: number;
  netMinor: number;
}

/** Contribution and withdrawal totals for one goal's history. */
export function savingsEntryTotals(entries: SavingsEntry[]): SavingsEntryTotals {
  let contributionsMinor = 0;
  let withdrawalsMinor = 0;
  for (const entry of entries) {
    if (entry.type === 'contribution') contributionsMinor += entry.amountMinor;
    else withdrawalsMinor += entry.amountMinor;
  }
  return {
    contributionsMinor,
    withdrawalsMinor,
    netMinor: contributionsMinor - withdrawalsMinor,
  };
}

export interface FinanceSnapshot {
  transactions: Transaction[];
  iouPayments: IouPayment[];
  ledgerEntries: LedgerEntry[];
  cardStatements: CardStatement[];
  savingsEntries: SavingsEntry[];
}

export interface FinanceSummary {
  incomeMinor: number;
  expenseMinor: number;
  /** Income − expenses − savings contributions + withdrawals. */
  availableMinor: number;
  totalSavingsMinor: number;
  iouYouOweMinor: number;
  iouOwedToYouMinor: number;
  iouOpenCount: number;
  cardDebtMinor: number;
  /** IOU you owe plus unpaid credit card balances. */
  outstandingDebtsMinor: number;
}

/**
 * Dashboard totals. Each record family is counted exactly once:
 * rent is already in the ledger via its linked entry, while IOU and card
 * settlements never enter the ledger.
 */
export function computeFinanceSummary(snapshot: FinanceSnapshot): FinanceSummary {
  const ledger = ledgerTotals(snapshot.ledgerEntries);
  const savingsNet = savingsBalance(snapshot.savingsEntries);
  const iou = iouTotals(snapshot.transactions, snapshot.iouPayments);
  const cardDebtMinor = totalUnpaidBalance(snapshot.cardStatements);

  return {
    incomeMinor: ledger.incomeMinor,
    expenseMinor: ledger.expenseMinor,
    availableMinor: ledger.incomeMinor - ledger.expenseMinor - savingsNet,
    totalSavingsMinor: savingsNet,
    iouYouOweMinor: iou.youOweMinor,
    iouOwedToYouMinor: iou.owedToYouMinor,
    iouOpenCount: iou.openCount,
    cardDebtMinor,
    outstandingDebtsMinor: iou.youOweMinor + cardDebtMinor,
  };
}
