import { describe, expect, it } from 'vitest';
import { BackupError, createBackup, parseBackupJSON, type BackupData } from './backup';
import type {
  CardStatement,
  CreditCard,
  IouPayment,
  LedgerEntry,
  RecurringRule,
  Rent,
  RentObligation,
  RentPayment,
  SavingsEntry,
  SavingsGoal,
  Transaction,
} from '../types';

const transaction: Transaction = {
  id: 'tx-1',
  person: 'Sara',
  direction: 'i_owe',
  amountMinor: 1250,
  date: '2026-12-01',
  note: 'Coffee',
  status: 'pending',
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
  paidAt: null,
};

const iouPayment: IouPayment = {
  id: 'pay-1',
  transactionId: transaction.id,
  amountMinor: 500,
  date: '2026-12-05',
  note: 'Cash',
  createdAt: '2026-12-05T10:00:00.000Z',
};

const ledgerEntry: LedgerEntry = {
  id: 'entry-1',
  type: 'income',
  amountMinor: 900_000,
  category: 'Salary',
  date: '2026-12-01',
  paymentMethod: 'bank',
  note: 'December',
  source: 'manual',
  createdAt: '2026-12-01T09:00:00.000Z',
  updatedAt: '2026-12-01T09:00:00.000Z',
};

const recurringRule: RecurringRule = {
  id: 'rule-1',
  type: 'expense',
  amountMinor: 25_000,
  category: 'Phone',
  paymentMethod: 'card',
  note: '',
  frequency: 'monthly',
  interval: 1,
  startDate: '2026-01-01',
  endDate: null,
  nextDueDate: '2026-12-01',
  lastGeneratedDate: '2026-11-01',
  active: true,
  createdAt: '2026-01-01T08:00:00.000Z',
  updatedAt: '2026-11-01T08:00:00.000Z',
};

const rent: Rent = {
  id: 'rent-1',
  name: 'Flat',
  amountMinor: 500_000,
  frequency: 'monthly',
  dueDay: 5,
  startDate: '2026-01-01',
  endDate: null,
  active: true,
  notes: '',
  createdAt: '2026-01-01T08:00:00.000Z',
  updatedAt: '2026-01-01T08:00:00.000Z',
};

const rentObligation: RentObligation = {
  id: 'obligation-1',
  rentId: rent.id,
  periodKey: '2026-12',
  dueDate: '2026-12-05',
  baseMinor: 500_000,
  charges: [{ label: 'Water', amountMinor: 5000 }],
  note: '',
  createdAt: '2026-12-01T08:00:00.000Z',
  updatedAt: '2026-12-01T08:00:00.000Z',
};

const rentPayment: RentPayment = {
  id: 'rent-payment-1',
  obligationId: rentObligation.id,
  amountMinor: 505_000,
  date: '2026-12-05',
  note: '',
  paymentMethod: 'bank',
  createdAt: '2026-12-05T08:00:00.000Z',
};

const creditCard: CreditCard = {
  id: 'card-1',
  name: 'Visa',
  bank: 'Bank',
  closingDay: 6,
  createdAt: '2026-01-01T08:00:00.000Z',
  updatedAt: '2026-01-01T08:00:00.000Z',
};

const cardStatement: CardStatement = {
  id: 'statement-1',
  cardId: creditCard.id,
  statementMonth: '2026-11',
  closingBalanceMinor: 0,
  issueDate: '2026-12-06',
  dueDate: '2026-12-27',
  status: 'unpaid',
  paidDate: null,
  note: '',
  createdAt: '2026-12-06T08:00:00.000Z',
  updatedAt: '2026-12-06T08:00:00.000Z',
};

const savingsGoal: SavingsGoal = {
  id: 'goal-1',
  name: 'Laptop',
  description: '',
  targetMinor: 3_000_000,
  targetDate: null,
  createdAt: '2026-01-01T08:00:00.000Z',
  updatedAt: '2026-01-01T08:00:00.000Z',
};

const savingsEntry: SavingsEntry = {
  id: 'savings-1',
  goalId: savingsGoal.id,
  type: 'contribution',
  amountMinor: 250_000,
  date: '2026-02-01',
  note: '',
  createdAt: '2026-02-01T08:00:00.000Z',
};

function sampleData(): BackupData {
  return {
    transactions: [transaction],
    iouPayments: [iouPayment],
    ledgerEntries: [ledgerEntry],
    recurringRules: [recurringRule],
    rents: [rent],
    rentObligations: [rentObligation],
    rentPayments: [rentPayment],
    creditCards: [creditCard],
    cardStatements: [cardStatement],
    savingsGoals: [savingsGoal],
    savingsEntries: [savingsEntry],
  };
}

function backupWith(transactions: unknown[]): string {
  return JSON.stringify({
    app: 'OweMnia',
    version: 2,
    exportedAt: '2026-12-08T12:00:00.000Z',
    currency: 'EGP',
    transactions,
  });
}

describe('createBackup', () => {
  it('round-trips every record family and metadata', () => {
    const backup = createBackup(sampleData(), 'EGP');
    const parsed = parseBackupJSON(JSON.stringify(backup));

    expect(parsed.app).toBe('OweMnia');
    expect(parsed.currency).toBe('EGP');
    expect(parsed.transactions).toEqual([transaction]);
    expect(parsed.iouPayments).toEqual([iouPayment]);
    expect(parsed.ledgerEntries).toEqual([ledgerEntry]);
    expect(parsed.recurringRules).toEqual([recurringRule]);
    expect(parsed.rents).toEqual([rent]);
    expect(parsed.rentObligations).toEqual([rentObligation]);
    expect(parsed.rentPayments).toEqual([rentPayment]);
    expect(parsed.creditCards).toEqual([creditCard]);
    expect(parsed.cardStatements).toEqual([cardStatement]);
    expect(parsed.savingsGoals).toEqual([savingsGoal]);
    expect(parsed.savingsEntries).toEqual([savingsEntry]);
  });

  it('never includes card secrets, even when they are present in the input JSON', () => {
    const parsed = parseBackupJSON(
      JSON.stringify({
        ...createBackup(sampleData(), 'EGP'),
        cardSecrets: [{ cardId: creditCard.id, ciphertext: 'x', salt: 'y', iv: 'z' }],
      }),
    );

    expect('cardSecrets' in parsed).toBe(false);
    expect(JSON.stringify(parsed)).not.toContain('ciphertext');
  });

  it('reads version 1 backups that only contain transactions', () => {
    const parsed = parseBackupJSON(
      JSON.stringify({
        app: 'OweMnia',
        version: 1,
        exportedAt: '2026-12-08T12:00:00.000Z',
        transactions: [transaction],
      }),
    );

    expect(parsed.transactions).toEqual([transaction]);
    expect(parsed.iouPayments).toEqual([]);
    expect(parsed.ledgerEntries).toEqual([]);
    expect(parsed.rents).toEqual([]);
    expect(parsed.cardStatements).toEqual([]);
    expect(parsed.savingsEntries).toEqual([]);
  });
});

describe('parseBackupJSON validation', () => {
  it('rejects invalid JSON and foreign files', () => {
    expect(() => parseBackupJSON('not json')).toThrow(BackupError);
    expect(() => parseBackupJSON(JSON.stringify({ app: 'Other', transactions: [] }))).toThrow(
      /not exported from OweMnia/,
    );
    expect(() => parseBackupJSON(JSON.stringify({ app: 'OweMnia' }))).toThrow(
      /transactions list/,
    );
  });

  it('rejects backups from a newer version', () => {
    expect(() =>
      parseBackupJSON(JSON.stringify({ app: 'OweMnia', version: 99, transactions: [] })),
    ).toThrow(/newer version/);
  });

  it('rejects invalid amounts, dates, direction and status', () => {
    expect(() => parseBackupJSON(backupWith([{ ...transaction, amountMinor: 0 }]))).toThrow(
      /invalid amount/,
    );
    expect(() => parseBackupJSON(backupWith([{ ...transaction, amountMinor: 12.5 }]))).toThrow(
      /invalid amount/,
    );
    expect(() => parseBackupJSON(backupWith([{ ...transaction, date: '2026-02-30' }]))).toThrow(
      /invalid date/,
    );
    expect(() => parseBackupJSON(backupWith([{ ...transaction, direction: 'maybe' }]))).toThrow(
      /invalid direction/,
    );
    expect(() => parseBackupJSON(backupWith([{ ...transaction, status: 'unknown' }]))).toThrow(
      /invalid status/,
    );
    expect(() => parseBackupJSON(backupWith([{ ...transaction, person: '   ' }]))).toThrow(
      /person's name/,
    );
  });

  it('rejects duplicate IDs', () => {
    expect(() => parseBackupJSON(backupWith([transaction, transaction]))).toThrow(
      /duplicate transaction IDs/,
    );
  });

  it('rejects invalid statement months', () => {
    expect(() =>
      parseBackupJSON(
        JSON.stringify({
          ...createBackup(sampleData(), 'EGP'),
          cardStatements: [{ ...cardStatement, statementMonth: '2026-13' }],
        }),
      ),
    ).toThrow(/invalid month/);
  });

  it('normalizes paid records and trims names', () => {
    const parsed = parseBackupJSON(
      backupWith([
        {
          ...transaction,
          person: '  Sara  Ali ',
          status: 'paid',
          paidAt: '2026-12-02T10:00:00.000Z',
        },
      ]),
    );
    expect(parsed.transactions[0].person).toBe('Sara Ali');
    expect(parsed.transactions[0].status).toBe('paid');
    expect(parsed.transactions[0].paidAt).toBe('2026-12-02T10:00:00.000Z');
  });

  it('clears paidAt for pending records', () => {
    const parsed = parseBackupJSON(
      backupWith([{ ...transaction, status: 'pending', paidAt: '2026-12-02T10:00:00.000Z' }]),
    );
    expect(parsed.transactions[0].paidAt).toBeNull();
  });
});
