import { describe, expect, it } from 'vitest';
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
import {
  buildIouPaymentMap,
  buildRentPaymentMap,
  computeFinanceSummary,
  iouDisplayStatus,
  iouOutstandingMinor,
  iouSettledMinor,
  iouTotals,
  ledgerCategoryTotals,
  ledgerMonthlySeries,
  ledgerTotals,
  ledgerTotalsForMonth,
  rentObligationTotal,
  rentPaidMinor,
  rentStatus,
  savingsBalance,
  savingsByGoal,
  savingsEntryTotals,
  savingsPercent,
  sortLedgerByNewest,
} from './finance';

const theyOwe: Transaction = {
  id: 'tx-1',
  person: 'Sara',
  direction: 'they_owe',
  amountMinor: 2000,
  date: '2026-12-01',
  note: '',
  status: 'pending',
  createdAt: '2026-12-01T09:00:00.000Z',
  updatedAt: '2026-12-01T09:00:00.000Z',
  paidAt: null,
};

const iOwe: Transaction = {
  ...theyOwe,
  id: 'tx-2',
  person: 'Omar',
  direction: 'i_owe',
  amountMinor: 1000,
};

const legacyPaid: Transaction = {
  ...theyOwe,
  id: 'tx-3',
  person: 'Laila',
  direction: 'i_owe',
  amountMinor: 300,
  status: 'paid',
  paidAt: '2026-11-01T09:00:00.000Z',
};

function payment(transactionId: string, amountMinor: number, id = 'pay-1'): IouPayment {
  return {
    id,
    transactionId,
    amountMinor,
    date: '2026-12-02',
    note: '',
    createdAt: '2026-12-02T09:00:00.000Z',
  };
}

describe('IOU partial repayments', () => {
  it('derives settled, outstanding and status from repayment rows', () => {
    const map = buildIouPaymentMap([payment(iOwe.id, 400)]);
    expect(iouSettledMinor(iOwe, map)).toBe(400);
    expect(iouOutstandingMinor(iOwe, map)).toBe(600);
    expect(iouDisplayStatus(iOwe, map)).toBe('partial');
  });

  it('treats a legacy paid record with no rows as fully settled', () => {
    const map = new Map<string, number>();
    expect(iouSettledMinor(legacyPaid, map)).toBe(300);
    expect(iouOutstandingMinor(legacyPaid, map)).toBe(0);
    expect(iouDisplayStatus(legacyPaid, map)).toBe('paid');
  });

  it('never settles more than the original amount', () => {
    const map = buildIouPaymentMap([payment(iOwe.id, 1500)]);
    expect(iouSettledMinor(iOwe, map)).toBe(1000);
    expect(iouOutstandingMinor(iOwe, map)).toBe(0);
  });

  it('summarizes open balances without double counting settled IOUs', () => {
    const totals = iouTotals(
      [theyOwe, iOwe, legacyPaid],
      [payment(iOwe.id, 400)],
    );

    expect(totals.youOweMinor).toBe(600);
    expect(totals.owedToYouMinor).toBe(2000);
    expect(totals.openCount).toBe(2);
    expect(totals.partialCount).toBe(1);
    expect(totals.settledCount).toBe(1);
    expect(totals.peopleCount).toBe(3);
  });
});

function obligation(id = 'ob-1', charges = [{ label: 'Water', amountMinor: 300 }]): RentObligation {
  return {
    id,
    rentId: 'rent-1',
    periodKey: '2026-12',
    dueDate: '2026-12-01',
    baseMinor: 5000,
    charges,
    note: '',
    createdAt: '2026-12-01T09:00:00.000Z',
    updatedAt: '2026-12-01T09:00:00.000Z',
  };
}

function rentPayment(obligationId: string, amountMinor: number, id = 'rp-1'): RentPayment {
  return {
    id,
    obligationId,
    amountMinor,
    date: '2026-12-02',
    note: '',
    createdAt: '2026-12-02T09:00:00.000Z',
  };
}

describe('rent balances', () => {
  it('includes additional charges in the obligation total', () => {
    expect(rentObligationTotal(obligation())).toBe(5300);
  });

  it('derives pending, partial and paid states', () => {
    const ob = obligation();
    expect(rentStatus(ob, buildRentPaymentMap([]))).toBe('pending');
    expect(rentStatus(ob, buildRentPaymentMap([rentPayment(ob.id, 2000)]))).toBe('partial');
    expect(rentStatus(ob, buildRentPaymentMap([rentPayment(ob.id, 5300)]))).toBe('paid');
  });

  it('caps recorded payments at the obligation total', () => {
    const ob = obligation();
    const map = buildRentPaymentMap([rentPayment(ob.id, 6000)]);
    expect(rentPaidMinor(ob, map)).toBe(5300);
  });
});

function ledger(
  id: string,
  type: 'income' | 'expense',
  amountMinor: number,
  date = '2026-12-01',
): LedgerEntry {
  return {
    id,
    type,
    amountMinor,
    category: type === 'income' ? 'Salary' : 'Food',
    date,
    paymentMethod: 'cash',
    note: '',
    source: 'manual',
    createdAt: '2026-12-01T09:00:00.000Z',
    updatedAt: '2026-12-01T09:00:00.000Z',
  };
}

describe('ledger and savings totals', () => {
  it('totals income and expenses, optionally for one month', () => {
    const entries = [
      ledger('l-1', 'income', 10000),
      ledger('l-2', 'expense', 2500),
      ledger('l-3', 'expense', 1500, '2026-11-30'),
    ];

    expect(ledgerTotals(entries)).toEqual({ incomeMinor: 10000, expenseMinor: 4000 });
    expect(ledgerTotalsForMonth(entries, '2026-12')).toEqual({
      incomeMinor: 10000,
      expenseMinor: 2500,
    });
  });

  it('nets savings contributions against withdrawals', () => {
    const entries: SavingsEntry[] = [
      {
        id: 's-1',
        goalId: 'goal-1',
        type: 'contribution',
        amountMinor: 1000,
        date: '2026-12-01',
        note: '',
        createdAt: '2026-12-01T09:00:00.000Z',
      },
      {
        id: 's-2',
        goalId: 'goal-1',
        type: 'contribution',
        amountMinor: 500,
        date: '2026-12-02',
        note: '',
        createdAt: '2026-12-02T09:00:00.000Z',
      },
      {
        id: 's-3',
        goalId: 'goal-1',
        type: 'withdrawal',
        amountMinor: 300,
        date: '2026-12-03',
        note: '',
        createdAt: '2026-12-03T09:00:00.000Z',
      },
      {
        id: 's-4',
        goalId: 'goal-2',
        type: 'contribution',
        amountMinor: 800,
        date: '2026-12-04',
        note: '',
        createdAt: '2026-12-04T09:00:00.000Z',
      },
    ];

    expect(savingsBalance(entries)).toBe(2000);
    const byGoal = savingsByGoal(entries);
    expect(byGoal.get('goal-1')).toBe(1200);
    expect(byGoal.get('goal-2')).toBe(800);
    expect(savingsPercent(1200, 4000)).toBe(30);
    expect(savingsPercent(5000, 4000)).toBe(100);
    expect(savingsPercent(0, 0)).toBe(0);
  });

  it('separates contributions from withdrawals for a goal history', () => {
    const entries: SavingsEntry[] = [
      {
        id: 's-1',
        goalId: 'goal-1',
        type: 'contribution',
        amountMinor: 1000,
        date: '2026-12-01',
        note: '',
        createdAt: '2026-12-01T09:00:00.000Z',
      },
      {
        id: 's-2',
        goalId: 'goal-1',
        type: 'withdrawal',
        amountMinor: 250,
        date: '2026-12-02',
        note: '',
        createdAt: '2026-12-02T09:00:00.000Z',
      },
    ];

    expect(savingsEntryTotals(entries)).toEqual({
      contributionsMinor: 1000,
      withdrawalsMinor: 250,
      netMinor: 750,
    });
    expect(savingsEntryTotals([])).toEqual({
      contributionsMinor: 0,
      withdrawalsMinor: 0,
      netMinor: 0,
    });
  });
});

describe('money chart data', () => {
  it('builds a month series for the chart', () => {
    const entries = [
      ledger('l-1', 'income', 10000, '2026-10-05'),
      ledger('l-2', 'expense', 2000, '2026-10-10'),
      ledger('l-3', 'expense', 3000, '2026-11-01'),
      ledger('l-4', 'income', 5000, '2026-12-01'),
      ledger('l-5', 'expense', 1000, '2026-12-02'),
      ledger('l-6', 'expense', 999, '2026-09-30'),
    ];

    expect(ledgerMonthlySeries(entries, '2026-12', 3)).toEqual([
      { month: '2026-10', incomeMinor: 10000, expenseMinor: 2000 },
      { month: '2026-11', incomeMinor: 0, expenseMinor: 3000 },
      { month: '2026-12', incomeMinor: 5000, expenseMinor: 1000 },
    ]);
  });

  it('groups one month by category and type', () => {
    const entries = [
      ledger('l-1', 'expense', 2000, '2026-11-02'),
      ledger('l-2', 'expense', 1000, '2026-11-03'),
      ledger('l-3', 'expense', 3000, '2026-11-04'),
      ledger('l-4', 'income', 5000, '2026-11-05'),
    ];
    entries[2] = { ...entries[2], category: 'Bills' };

    const totals = ledgerCategoryTotals(entries, '2026-11', 'expense');
    expect(totals).toHaveLength(2);
    expect(totals.find((item) => item.category === 'Food')?.amountMinor).toBe(3000);
    expect(totals.find((item) => item.category === 'Bills')?.amountMinor).toBe(3000);

    const food = totals.find((item) => item.category === 'Food');
    expect(food?.percent).toBe(50);
  });

  it('sorts ledger entries newest first with a stable tie-breaker', () => {
    const older = ledger('a', 'expense', 100, '2026-12-01');
    const newerCreated = {
      ...ledger('b', 'expense', 200, '2026-12-02'),
      createdAt: '2026-12-02T12:00:00.000Z',
    };
    const olderCreated = {
      ...ledger('c', 'expense', 300, '2026-12-02'),
      createdAt: '2026-12-02T09:00:00.000Z',
    };

    expect([older, olderCreated, newerCreated].sort(sortLedgerByNewest).map((e) => e.id)).toEqual([
      'b',
      'c',
      'a',
    ]);
  });
});

describe('computeFinanceSummary', () => {
  it('counts every family once and keeps savings out of expenses', () => {
    const goal: SavingsGoal = {
      id: 'goal-1',
      name: 'Emergency fund',
      description: '',
      targetMinor: 100000,
      targetDate: null,
      createdAt: '2026-01-01T09:00:00.000Z',
      updatedAt: '2026-01-01T09:00:00.000Z',
    };

    const rentLinked = {
      ...ledger('l-rent', 'expense', 5300),
      source: 'rent' as const,
      linkedRentPaymentId: 'rp-1',
    };

    const statement: CardStatement = {
      id: 'st-1',
      cardId: 'card-1',
      statementMonth: '2026-11',
      closingBalanceMinor: 3000,
      issueDate: '2026-12-06',
      dueDate: '2026-12-27',
      status: 'unpaid',
      paidDate: null,
      note: '',
      createdAt: '2026-12-06T09:00:00.000Z',
      updatedAt: '2026-12-06T09:00:00.000Z',
    };

    const summary = computeFinanceSummary({
      transactions: [iOwe, theyOwe],
      iouPayments: [payment(iOwe.id, 200)],
      ledgerEntries: [ledger('l-1', 'income', 10000), rentLinked],
      cardStatements: [statement],
      savingsEntries: [
        {
          id: 's-1',
          goalId: goal.id,
          type: 'contribution',
          amountMinor: 1500,
          date: '2026-12-01',
          note: '',
          createdAt: '2026-12-01T09:00:00.000Z',
        },
        {
          id: 's-2',
          goalId: goal.id,
          type: 'withdrawal',
          amountMinor: 500,
          date: '2026-12-02',
          note: '',
          createdAt: '2026-12-02T09:00:00.000Z',
        },
      ],
    });

    expect(summary.incomeMinor).toBe(10000);
    expect(summary.expenseMinor).toBe(5300);
    expect(summary.totalSavingsMinor).toBe(1000);
    expect(summary.availableMinor).toBe(3700);
    expect(summary.iouYouOweMinor).toBe(800);
    expect(summary.iouOwedToYouMinor).toBe(2000);
    expect(summary.cardDebtMinor).toBe(3000);
    expect(summary.outstandingDebtsMinor).toBe(3800);
  });
});
