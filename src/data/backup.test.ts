import 'fake-indexeddb/auto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type {
  CardSecret,
  CardStatement,
  Rent,
  RentObligation,
  Transaction,
} from '../types';
import { db } from './db';
import { mergeAllData, replaceAllData, type AppData } from './snapshot';

function makeTransaction(overrides: Partial<Transaction> = {}): Transaction {
  return {
    id: 'tx-1',
    person: 'Sara',
    direction: 'i_owe',
    amountMinor: 1250,
    date: '2026-12-01',
    note: '',
    status: 'pending',
    createdAt: '2026-12-01T09:00:00.000Z',
    updatedAt: '2026-12-01T09:00:00.000Z',
    paidAt: null,
    ...overrides,
  };
}

function makeRent(): Rent {
  return {
    id: 'rent-1',
    name: 'Flat',
    amountMinor: 500_000,
    frequency: 'monthly',
    dueDay: 5,
    startDate: '2026-01-01',
    endDate: null,
    active: true,
    notes: '',
    createdAt: '2026-01-01T09:00:00.000Z',
    updatedAt: '2026-01-01T09:00:00.000Z',
  };
}

function makeObligation(overrides: Partial<RentObligation> = {}): RentObligation {
  return {
    id: 'period-1',
    rentId: 'rent-1',
    periodKey: '2026-12',
    dueDate: '2026-12-05',
    baseMinor: 500_000,
    charges: [],
    note: '',
    createdAt: '2026-12-01T09:00:00.000Z',
    updatedAt: '2026-12-01T09:00:00.000Z',
    ...overrides,
  };
}

function makeStatement(overrides: Partial<CardStatement> = {}): CardStatement {
  return {
    id: 'statement-1',
    cardId: 'card-1',
    statementMonth: '2026-11',
    closingBalanceMinor: 10_000,
    issueDate: '2026-12-06',
    dueDate: '2026-12-27',
    status: 'unpaid',
    paidDate: null,
    note: '',
    createdAt: '2026-12-06T09:00:00.000Z',
    updatedAt: '2026-12-06T09:00:00.000Z',
    ...overrides,
  };
}

function emptyData(): AppData {
  return {
    transactions: [],
    iouPayments: [],
    ledgerEntries: [],
    recurringRules: [],
    rents: [],
    rentObligations: [],
    rentPayments: [],
    creditCards: [],
    cardStatements: [],
    savingsGoals: [],
    savingsEntries: [],
  };
}

beforeEach(async () => {
  await db.open();
  await Promise.all(db.tables.map((table) => table.clear()));
});

afterAll(async () => {
  db.close();
  await db.delete();
});

describe('replaceAllData', () => {
  it('replaces every store and erases the card vault', async () => {
    const secret: CardSecret = {
      cardId: 'card-1',
      ciphertext: 'cipher',
      iv: 'iv',
      salt: 'salt',
      iterations: 600_000,
      createdAt: '2026-12-01T09:00:00.000Z',
      updatedAt: '2026-12-01T09:00:00.000Z',
    };
    await db.transactions.put(makeTransaction());
    await db.cardSecrets.put(secret);

    const data = emptyData();
    data.transactions = [makeTransaction({ id: 'tx-2', person: 'Ali' })];

    await replaceAllData(data);

    expect(await db.transactions.toArray()).toEqual([
      makeTransaction({ id: 'tx-2', person: 'Ali' }),
    ]);
    expect(await db.cardSecrets.count()).toBe(0);
  });
});

describe('mergeAllData', () => {
  it('skips duplicate IDs and natural-key conflicts, then adds new records', async () => {
    await db.transactions.put(makeTransaction());
    await db.rents.put(makeRent());
    await db.rentObligations.put(makeObligation());
    await db.cardStatements.put(makeStatement());

    const data = emptyData();
    data.transactions = [
      makeTransaction(),
      makeTransaction({ id: 'tx-2', person: 'Ali' }),
    ];
    data.rents = [makeRent()];
    data.rentObligations = [
      makeObligation({ id: 'period-duplicate' }),
      makeObligation({ id: 'period-2', periodKey: '2027-01', dueDate: '2027-01-05' }),
    ];
    data.cardStatements = [
      makeStatement({ id: 'statement-duplicate' }),
      makeStatement({
        id: 'statement-2',
        statementMonth: '2026-12',
        issueDate: '2027-01-06',
        dueDate: '2027-01-27',
      }),
    ];

    const summary = await mergeAllData(data);

    expect(summary).toEqual({ added: 3, skipped: 4 });
    expect(await db.transactions.count()).toBe(2);
    expect(await db.rentObligations.count()).toBe(2);
    expect(await db.cardStatements.count()).toBe(2);
  });
});
