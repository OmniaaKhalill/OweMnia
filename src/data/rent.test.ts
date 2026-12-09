import 'fake-indexeddb/auto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { LedgerEntry, Rent, RentPayment } from '../types';
import { db } from './db';
import {
  addRentPaymentDb,
  deleteRentDb,
  deleteRentPaymentDb,
  saveRentDb,
  syncRentObligations,
} from './rent';

function makeRent(overrides: Partial<Rent> = {}): Rent {
  return {
    id: 'rent-1',
    name: 'Flat',
    amountMinor: 500000,
    frequency: 'monthly',
    dueDay: 25,
    startDate: '2026-01-01',
    endDate: null,
    active: true,
    notes: '',
    createdAt: '2026-01-01T09:00:00.000Z',
    updatedAt: '2026-01-01T09:00:00.000Z',
    ...overrides,
  };
}

function makePayment(overrides: Partial<RentPayment> = {}): RentPayment {
  return {
    id: 'payment-1',
    obligationId: 'obligation-1',
    amountMinor: 500000,
    date: '2026-04-25',
    note: '',
    paymentMethod: 'cash',
    createdAt: '2026-04-25T09:00:00.000Z',
    ...overrides,
  };
}

function makeEntry(overrides: Partial<LedgerEntry> = {}): LedgerEntry {
  return {
    id: 'entry-1',
    type: 'expense',
    amountMinor: 500000,
    category: 'Rent',
    date: '2026-04-25',
    paymentMethod: 'cash',
    note: '',
    source: 'rent',
    linkedRentPaymentId: 'payment-1',
    createdAt: '2026-04-25T09:00:00.000Z',
    updatedAt: '2026-04-25T09:00:00.000Z',
    ...overrides,
  };
}

beforeEach(async () => {
  await db.open();
  await db.rents.clear();
  await db.rentObligations.clear();
  await db.rentPayments.clear();
  await db.ledgerEntries.clear();
});

afterAll(async () => {
  db.close();
  await db.delete();
});

describe('rent obligation generation', () => {
  it('materializes every started period once', async () => {
    const { createdObligations } = await saveRentDb(makeRent(), '2026-04-10');

    expect(createdObligations.map((obligation) => obligation.periodKey)).toEqual([
      '2026-01',
      '2026-02',
      '2026-03',
      '2026-04',
    ]);
    expect(createdObligations[0]).toMatchObject({
      rentId: 'rent-1',
      dueDate: '2026-01-25',
      baseMinor: 500000,
      charges: [],
    });
    expect(await db.rentObligations.count()).toBe(4);
  });

  it('is idempotent and only adds newly started periods on later syncs', async () => {
    await saveRentDb(makeRent(), '2026-04-10');
    expect(await syncRentObligations('2026-04-10')).toMatchObject({ createdObligations: [] });

    const may = await syncRentObligations('2026-05-01');
    expect(may.createdObligations.map((obligation) => obligation.periodKey)).toEqual(['2026-05']);
    expect(await db.rentObligations.count()).toBe(5);
  });

  it('pauses without generating and resumes without duplicates', async () => {
    await saveRentDb(makeRent({ active: false }), '2026-06-10');
    expect(await db.rentObligations.count()).toBe(0);

    await syncRentObligations('2026-06-10');
    expect(await db.rentObligations.count()).toBe(0);

    await saveRentDb(makeRent({ active: true }), '2026-06-10');
    expect(await db.rentObligations.count()).toBe(6);

    await saveRentDb(makeRent({ active: true }), '2026-06-10');
    expect(await db.rentObligations.count()).toBe(6);
  });

  it('keeps earlier amounts when the rent changes later', async () => {
    await saveRentDb(makeRent(), '2026-03-10');
    await saveRentDb(makeRent({ amountMinor: 600000 }), '2026-04-10');

    const obligations = await db.rentObligations.toArray();
    const january = obligations.find((obligation) => obligation.periodKey === '2026-01');
    const april = obligations.find((obligation) => obligation.periodKey === '2026-04');
    expect(january?.baseMinor).toBe(500000);
    expect(april?.baseMinor).toBe(600000);
  });

  it('stops at the rent end date', async () => {
    await saveRentDb(makeRent({ endDate: '2026-03-20' }), '2026-06-10');
    expect(await db.rentObligations.count()).toBe(3);
  });
});

describe('rent payments', () => {
  it('stores a payment and its linked ledger expense together', async () => {
    await addRentPaymentDb(makePayment(), makeEntry());

    expect(await db.rentPayments.count()).toBe(1);
    expect(await db.ledgerEntries.get('entry-1')).toMatchObject({
      source: 'rent',
      linkedRentPaymentId: 'payment-1',
      amountMinor: 500000,
    });
  });

  it('removes the linked expense when a payment is deleted', async () => {
    await addRentPaymentDb(makePayment(), makeEntry());
    await deleteRentPaymentDb('payment-1');

    expect(await db.rentPayments.count()).toBe(0);
    expect(await db.ledgerEntries.count()).toBe(0);
  });

  it('cascades a rent delete without touching manual expenses', async () => {
    await saveRentDb(makeRent(), '2026-04-10');
    const april = await db.rentObligations
      .where('rentId')
      .equals('rent-1')
      .and((obligation) => obligation.periodKey === '2026-04')
      .first();
    expect(april).toBeDefined();

    await addRentPaymentDb(
      makePayment({ obligationId: april!.id }),
      makeEntry({ linkedRentPaymentId: 'payment-1' }),
    );
    await db.ledgerEntries.add(
      makeEntry({
        id: 'manual-1',
        source: 'manual',
        linkedRentPaymentId: undefined,
        category: 'Groceries',
      }),
    );

    await deleteRentDb('rent-1');

    expect(await db.rents.count()).toBe(0);
    expect(await db.rentObligations.count()).toBe(0);
    expect(await db.rentPayments.count()).toBe(0);
    expect(await db.ledgerEntries.count()).toBe(1);
    expect(await db.ledgerEntries.get('manual-1')).toBeDefined();
  });
});
