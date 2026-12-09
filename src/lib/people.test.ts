import { describe, expect, it } from 'vitest';
import type { IouPayment, Transaction } from '../types';
import {
  buildPeople,
  filterTransactions,
  getTotals,
  sortByDate,
} from './people';

let counter = 0;

function makeTransaction(overrides: Partial<Transaction> = {}): Transaction {
  counter += 1;
  return {
    id: `tx-${counter}`,
    person: 'Sara',
    direction: 'i_owe',
    amountMinor: 1000,
    date: '2026-12-01',
    note: '',
    status: 'pending',
    createdAt: `2026-12-01T10:00:${String(counter).padStart(2, '0')}Z`,
    updatedAt: `2026-12-01T10:00:${String(counter).padStart(2, '0')}Z`,
    paidAt: null,
    ...overrides,
  };
}

describe('getTotals', () => {
  it('only counts pending transactions toward outstanding totals', () => {
    const totals = getTotals([
      makeTransaction({ direction: 'i_owe', amountMinor: 1000 }),
      makeTransaction({ direction: 'they_owe', amountMinor: 2500 }),
      makeTransaction({ direction: 'i_owe', amountMinor: 500, status: 'paid' }),
      makeTransaction({ direction: 'they_owe', amountMinor: 900, status: 'paid' }),
    ]);

    expect(totals.youOwe).toBe(1000);
    expect(totals.owedToYou).toBe(2500);
    expect(totals.net).toBe(1500);
    expect(totals.pendingCount).toBe(2);
    expect(totals.paidCount).toBe(2);
    expect(totals.youOweCount).toBe(1);
    expect(totals.owedToYouCount).toBe(1);
    expect(totals.peopleCount).toBe(1);
  });

  it('can be in the user’s debt overall', () => {
    const totals = getTotals([
      makeTransaction({ direction: 'i_owe', amountMinor: 5000 }),
      makeTransaction({ direction: 'they_owe', amountMinor: 1000 }),
    ]);
    expect(totals.net).toBe(-4000);
  });

  it('subtracts partial repayments from outstanding totals', () => {
    const owed = makeTransaction({ direction: 'i_owe', amountMinor: 1000 });
    const settled = makeTransaction({ direction: 'they_owe', amountMinor: 500 });
    const payments: IouPayment[] = [
      {
        id: 'pay-1',
        transactionId: owed.id,
        amountMinor: 400,
        date: '2026-12-02',
        note: '',
        createdAt: '2026-12-02T09:00:00.000Z',
      },
      {
        id: 'pay-2',
        transactionId: settled.id,
        amountMinor: 500,
        date: '2026-12-03',
        note: '',
        createdAt: '2026-12-03T09:00:00.000Z',
      },
    ];

    const totals = getTotals([owed, settled], payments);

    expect(totals.youOwe).toBe(600);
    expect(totals.owedToYou).toBe(0);
    expect(totals.net).toBe(-600);
    expect(totals.pendingCount).toBe(1);
    expect(totals.paidCount).toBe(1);
    expect(totals.youOweCount).toBe(1);
    expect(totals.owedToYouCount).toBe(0);
  });
});

describe('buildPeople', () => {
  it('groups names case-insensitively without merging transactions', () => {
    const people = buildPeople([
      makeTransaction({ person: 'Sara Ali', updatedAt: '2026-12-01T10:00:00Z' }),
      makeTransaction({
        person: 'sara  ali',
        direction: 'they_owe',
        status: 'paid',
        updatedAt: '2026-12-02T10:00:00Z',
      }),
    ]);

    expect(people).toHaveLength(1);
    expect(people[0].name).toBe('sara ali');
    expect(people[0].transactions).toHaveLength(2);
    expect(people[0].youOwe).toBe(1000);
    expect(people[0].owedToYou).toBe(0);
    expect(people[0].pendingCount).toBe(1);
    expect(people[0].totalCount).toBe(2);
  });

  it('calculates per-person net balances from pending records only', () => {
    const [person] = buildPeople([
      makeTransaction({ person: 'Omar', direction: 'i_owe', amountMinor: 3000 }),
      makeTransaction({ person: 'Omar', direction: 'they_owe', amountMinor: 5000 }),
      makeTransaction({
        person: 'Omar',
        direction: 'i_owe',
        amountMinor: 9999,
        status: 'paid',
      }),
    ]);

    expect(person.youOwe).toBe(3000);
    expect(person.owedToYou).toBe(5000);
    expect(person.net).toBe(2000);
  });

  it('sorts people with pending balances before settled people', () => {
    const people = buildPeople([
      makeTransaction({ person: 'Settled', status: 'paid', date: '2026-12-05' }),
      makeTransaction({ person: 'Pending', date: '2026-12-01' }),
    ]);

    expect(people[0].name).toBe('Pending');
    expect(people[1].name).toBe('Settled');
  });

  it('uses partial repayments for the person balance and activity date', () => {
    const partial = makeTransaction({
      person: 'Omar',
      direction: 'i_owe',
      amountMinor: 2000,
      date: '2026-12-01',
    });
    const closed = makeTransaction({
      person: 'Omar',
      direction: 'they_owe',
      amountMinor: 500,
      date: '2026-12-02',
    });
    const payments: IouPayment[] = [
      {
        id: 'pay-1',
        transactionId: partial.id,
        amountMinor: 750,
        date: '2026-12-06',
        note: '',
        createdAt: '2026-12-06T09:00:00.000Z',
      },
      {
        id: 'pay-2',
        transactionId: closed.id,
        amountMinor: 500,
        date: '2026-12-03',
        note: '',
        createdAt: '2026-12-03T09:00:00.000Z',
      },
    ];

    const [person] = buildPeople([partial, closed], payments);

    expect(person.youOwe).toBe(1250);
    expect(person.owedToYou).toBe(0);
    expect(person.net).toBe(-1250);
    expect(person.pendingCount).toBe(1);
    expect(person.totalCount).toBe(2);
    expect(person.lastActivity).toBe('2026-12-06');
  });

  it('does not count fully repaid records as pending', () => {
    const transaction = makeTransaction({
      person: 'Lina',
      direction: 'they_owe',
      amountMinor: 900,
    });

    const [person] = buildPeople([transaction], [
      {
        id: 'pay-1',
        transactionId: transaction.id,
        amountMinor: 900,
        date: '2026-12-04',
        note: '',
        createdAt: '2026-12-04T09:00:00.000Z',
      },
    ]);

    expect(person.owedToYou).toBe(0);
    expect(person.pendingCount).toBe(0);
  });
});

describe('filterTransactions', () => {
  const transactions = [
    makeTransaction({ person: 'Sara', direction: 'i_owe', status: 'pending', date: '2026-12-01' }),
    makeTransaction({
      person: 'Omar',
      direction: 'they_owe',
      status: 'paid',
      date: '2026-12-03',
    }),
    makeTransaction({ person: 'Lina', direction: 'they_owe', status: 'pending', date: '2026-12-02' }),
  ];

  it('searches by person name case-insensitively', () => {
    const result = filterTransactions(transactions, {
      search: '  SARA ',
      direction: 'all',
      status: 'all',
      order: 'newest',
    });
    expect(result.map((item) => item.person)).toEqual(['Sara']);
  });

  it('filters direction and status together', () => {
    const result = filterTransactions(transactions, {
      search: '',
      direction: 'they_owe',
      status: 'pending',
      order: 'newest',
    });
    expect(result.map((item) => item.person)).toEqual(['Lina']);
  });

  it('sorts newest and oldest by expense date', () => {
    expect(
      filterTransactions(transactions, {
        search: '',
        direction: 'all',
        status: 'all',
        order: 'newest',
      }).map((item) => item.date),
    ).toEqual(['2026-12-03', '2026-12-02', '2026-12-01']);

    expect(
      sortByDate(transactions, 'oldest').map((item) => item.date),
    ).toEqual(['2026-12-01', '2026-12-02', '2026-12-03']);
  });
});
