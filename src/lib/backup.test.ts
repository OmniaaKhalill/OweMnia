import { describe, expect, it } from 'vitest';
import { BackupError, createBackup, parseBackupJSON } from './backup';
import type { Transaction } from '../types';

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

function backupWith(transactions: unknown[]): string {
  return JSON.stringify({
    app: 'OweMnia',
    version: 1,
    exportedAt: '2026-12-08T12:00:00.000Z',
    currency: 'EGP',
    transactions,
  });
}

describe('createBackup', () => {
  it('round-trips transactions and metadata', () => {
    const backup = createBackup([transaction], 'EGP');
    const parsed = parseBackupJSON(JSON.stringify(backup));

    expect(parsed.app).toBe('OweMnia');
    expect(parsed.currency).toBe('EGP');
    expect(parsed.transactions).toHaveLength(1);
    expect(parsed.transactions[0]).toEqual(transaction);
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
    expect(() => parseBackupJSON(JSON.stringify({ app: 'OweMnia', version: 99, transactions: [] }))).toThrow(
      /newer version/,
    );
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
