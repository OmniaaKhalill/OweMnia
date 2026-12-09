import { describe, expect, it } from 'vitest';
import type { CardStatement, CreditCard } from '../types';
import {
  isStatementOverdue,
  latestExpectedStatementMonth,
  latestStatement,
  missingStatementMonths,
  statementDueDate,
  statementIssueDate,
  totalUnpaidBalance,
  unpaidStatementsByDueDate,
} from './creditCards';

const card: CreditCard = {
  id: 'card-1',
  name: 'Visa',
  bank: 'Bank',
  closingDay: 6,
  createdAt: '2026-01-10T09:00:00.000Z',
  updatedAt: '2026-01-10T09:00:00.000Z',
};

function statement(month: string, status: 'paid' | 'unpaid' = 'unpaid'): CardStatement {
  return {
    id: `statement-${month}`,
    cardId: card.id,
    statementMonth: month,
    closingBalanceMinor: 100000,
    issueDate: statementIssueDate(month, card.closingDay),
    dueDate: statementDueDate(month),
    status,
    paidDate: status === 'paid' ? '2026-12-01' : null,
    note: '',
    createdAt: '2026-12-06T09:00:00.000Z',
    updatedAt: '2026-12-06T09:00:00.000Z',
  };
}

describe('statement dates', () => {
  it('issues on the closing day of the next month', () => {
    expect(statementIssueDate('2025-12', 6)).toBe('2026-01-06');
  });

  it('clamps a closing day to the month length', () => {
    expect(statementIssueDate('2026-01', 31)).toBe('2026-02-28');
    expect(statementIssueDate('2024-01', 31)).toBe('2024-02-29');
  });

  it('sets the due date 56 days after the covered month starts', () => {
    expect(statementDueDate('2025-12')).toBe('2026-01-26');
    expect(statementDueDate('2026-01')).toBe('2026-02-26');
    expect(statementDueDate('2026-02')).toBe('2026-03-29');
  });
});

describe('latestExpectedStatementMonth', () => {
  it('uses the previous month on or after the closing day', () => {
    expect(latestExpectedStatementMonth('2026-12-06', 6)).toBe('2026-11');
    expect(latestExpectedStatementMonth('2026-12-20', 6)).toBe('2026-11');
  });

  it('uses the month before that before the closing day', () => {
    expect(latestExpectedStatementMonth('2026-12-05', 6)).toBe('2026-10');
    expect(latestExpectedStatementMonth('2026-01-01', 6)).toBe('2025-11');
  });

  it('treats a clamped closing day as reached', () => {
    expect(latestExpectedStatementMonth('2026-02-28', 31)).toBe('2026-01');
    expect(latestExpectedStatementMonth('2026-02-27', 31)).toBe('2025-12');
  });
});

describe('missingStatementMonths', () => {
  it('lists unrecorded months newest first', () => {
    const months = missingStatementMonths({
      card,
      statements: [statement('2026-10'), statement('2026-08')],
      todayISO: '2026-12-08',
    });

    expect(months).toEqual([
      '2026-11',
      '2026-09',
      '2026-07',
      '2026-06',
      '2026-05',
      '2026-04',
      '2026-03',
      '2026-02',
      '2026-01',
    ]);
  });

  it('never goes before the month the card was created', () => {
    const months = missingStatementMonths({
      card: { ...card, createdAt: '2026-11-20T09:00:00.000Z' },
      statements: [],
      todayISO: '2026-12-08',
    });
    expect(months).toEqual(['2026-11']);
  });

  it('caps the reminder list', () => {
    const months = missingStatementMonths({
      card: { ...card, createdAt: '2020-01-01T09:00:00.000Z' },
      statements: [],
      todayISO: '2026-12-08',
      limit: 12,
    });
    expect(months).toHaveLength(12);
    expect(months[0]).toBe('2026-11');
    expect(months[11]).toBe('2025-12');
  });

  it('returns nothing when every expected month is recorded', () => {
    const months = missingStatementMonths({
      card: { ...card, createdAt: '2026-11-01T09:00:00.000Z' },
      statements: [statement('2026-11')],
      todayISO: '2026-12-08',
    });
    expect(months).toEqual([]);
  });
});

describe('statement status helpers', () => {
  it('sums only unpaid balances', () => {
    expect(totalUnpaidBalance([statement('2026-10'), statement('2026-11', 'paid')])).toBe(100000);
  });

  it('flags overdue unpaid statements', () => {
    expect(isStatementOverdue(statement('2026-10'), '2026-12-08')).toBe(true);
    expect(isStatementOverdue(statement('2026-10', 'paid'), '2026-12-08')).toBe(false);
    expect(isStatementOverdue(statement('2026-11'), '2026-01-01')).toBe(false);
  });

  it('never treats a zero closing balance as money owed', () => {
    const zero = { ...statement('2026-09'), closingBalanceMinor: 0 };

    expect(isStatementOverdue(zero, '2026-12-08')).toBe(false);
    expect(totalUnpaidBalance([zero])).toBe(0);
    expect(unpaidStatementsByDueDate([zero, statement('2026-10')]).map((row) => row.id)).toEqual([
      'statement-2026-10',
    ]);
  });

  it('orders unpaid statements by due date and finds the latest month', () => {
    const older = statement('2026-10');
    const newer = statement('2026-11');
    const paid = statement('2026-12', 'paid');

    expect(unpaidStatementsByDueDate([newer, older, paid]).map((row) => row.id)).toEqual([
      older.id,
      newer.id,
    ]);
    expect(latestStatement([older, newer, paid])?.id).toBe(paid.id);
  });
});
