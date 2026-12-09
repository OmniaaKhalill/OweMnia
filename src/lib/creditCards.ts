import type { CardStatement, CreditCard } from '../types';
import {
  addDays,
  addMonthsToMonthKey,
  clampDayToMonth,
  firstDayOfMonth,
  monthKeyOf,
  monthRange,
  normalizeMonthKey,
} from './dates';

/** 56 days from the first day of the covered statement month. */
export const PAYMENT_WINDOW_DAYS = 56;

export const DEFAULT_CLOSING_DAY = 6;

/**
 * Statement issued on `closingDay` of the month *after* the covered month,
 * clamped to the month length (31 → 28/29/30).
 */
export function statementIssueDate(statementMonth: string, closingDay = DEFAULT_CLOSING_DAY): string {
  const normalized = normalizeMonthKey(statementMonth);
  if (!normalized) return '';

  const issueMonth = addMonthsToMonthKey(normalized, 1);
  const day = clampDayToMonth(issueMonth, closingDay);
  return `${issueMonth}-${String(day).padStart(2, '0')}`;
}

/**
 * Payment due date for the covered month: first day of that month + 56 days.
 * A December balance is issued on 6 January and due on 26 January.
 */
export function statementDueDate(statementMonth: string): string {
  const normalized = normalizeMonthKey(statementMonth);
  if (!normalized) return '';
  return addDays(firstDayOfMonth(normalized), PAYMENT_WINDOW_DAYS);
}

function monthKeyFromTimestamp(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

/**
 * The latest statement month whose balance should already be available.
 *
 * The statement issued on the closing day of month M covers month M-1. So on
 * or after the closing day the latest expected covered month is M-1; before it,
 * the latest issued statement still covers M-2.
 */
export function latestExpectedStatementMonth(
  todayISO: string,
  closingDay = DEFAULT_CLOSING_DAY,
): string {
  const todayMonth = monthKeyOf(todayISO);
  if (!todayMonth) return '';

  const todayDay = Number(todayISO.slice(8, 10));
  const closingThisMonth = clampDayToMonth(todayMonth, closingDay);
  const monthsBack = todayDay >= closingThisMonth ? -1 : -2;
  return addMonthsToMonthKey(todayMonth, monthsBack);
}

export interface MissingMonthOptions {
  card: CreditCard;
  statements: CardStatement[];
  todayISO: string;
  /** How far back to look, in months. Defaults to 12. */
  limit?: number;
}

/**
 * Months the user still has to enter a closing balance for, newest first.
 * Never includes months before the card record was created and never returns
 * more than `limit` entries. This only computes a reminder; it never creates
 * records.
 */
export function missingStatementMonths({
  card,
  statements,
  todayISO,
  limit = 12,
}: MissingMonthOptions): string[] {
  const expected = latestExpectedStatementMonth(todayISO, card.closingDay);
  const earliest = monthKeyFromTimestamp(card.createdAt);
  if (!expected || !earliest || expected < earliest) return [];

  const recorded = new Set(statements.map((statement) => statement.statementMonth));
  return monthRange(earliest, expected, 1_200)
    .filter((month) => !recorded.has(month))
    .slice(-limit)
    .reverse();
}

/**
 * A statement is overdue only when money is still owed. A zero closing balance
 * needs no payment even if the toggle is still on "Not paid".
 */
export function isStatementOverdue(statement: CardStatement, todayISO: string): boolean {
  return (
    statement.status === 'unpaid' &&
    statement.closingBalanceMinor > 0 &&
    statement.dueDate < todayISO
  );
}

export function latestStatement(statements: CardStatement[]): CardStatement | null {
  let latest: CardStatement | null = null;
  for (const statement of statements) {
    if (!latest || statement.statementMonth > latest.statementMonth) latest = statement;
  }
  return latest;
}

/** Unpaid statements with a balance, ordered by due date (earliest first). */
export function unpaidStatementsByDueDate(statements: CardStatement[]): CardStatement[] {
  return statements
    .filter((statement) => statement.status === 'unpaid' && statement.closingBalanceMinor > 0)
    .sort((a, b) => (a.dueDate === b.dueDate ? 0 : a.dueDate < b.dueDate ? -1 : 1));
}

export function totalUnpaidBalance(statements: CardStatement[]): number {
  return statements.reduce(
    (total, statement) => (statement.status === 'unpaid' ? total + statement.closingBalanceMinor : total),
    0,
  );
}
