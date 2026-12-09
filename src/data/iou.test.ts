import 'fake-indexeddb/auto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { IouPayment, Transaction } from '../types';
import { db } from './db';
import { deleteTransactionFromDb } from '../lib/db';
import {
  addIouPaymentDb,
  clearIouPaymentsForTransactionDb,
  deleteIouPaymentDb,
  updateIouPaymentDb,
} from './iou';

function makeTransaction(overrides: Partial<Transaction> = {}): Transaction {
  return {
    id: 'tx-1',
    person: 'Sara',
    direction: 'i_owe',
    amountMinor: 1000,
    date: '2026-12-01',
    note: '',
    status: 'pending',
    createdAt: '2026-12-01T09:00:00.000Z',
    updatedAt: '2026-12-01T09:00:00.000Z',
    paidAt: null,
    ...overrides,
  };
}

function makePayment(overrides: Partial<IouPayment> = {}): IouPayment {
  return {
    id: 'pay-1',
    transactionId: 'tx-1',
    amountMinor: 400,
    date: '2026-12-02',
    note: '',
    createdAt: '2026-12-02T09:00:00.000Z',
    ...overrides,
  };
}

beforeEach(async () => {
  await db.open();
  await db.transactions.clear();
  await db.iouPayments.clear();
});

afterAll(async () => {
  db.close();
  await db.delete();
});

describe('IOU repayment storage', () => {
  it('keeps a partially repaid IOU open', async () => {
    await db.transactions.put(makeTransaction());

    const updated = await addIouPaymentDb(makePayment(), makeTransaction());

    expect(updated.status).toBe('pending');
    expect(await db.iouPayments.count()).toBe(1);
    expect(await db.transactions.get('tx-1')).toMatchObject({ status: 'pending' });
  });

  it('settles the IOU when repayments cover the full amount', async () => {
    await db.transactions.put(makeTransaction());

    const updated = await addIouPaymentDb(
      makePayment({ amountMinor: 1000 }),
      makeTransaction(),
    );

    expect(updated.status).toBe('paid');
    expect(updated.paidAt).not.toBeNull();
    expect(await db.transactions.get('tx-1')).toMatchObject({ status: 'paid' });
  });

  it('refuses to repay more than the outstanding amount', async () => {
    await db.transactions.put(makeTransaction());

    await expect(
      addIouPaymentDb(makePayment({ amountMinor: 1200 }), makeTransaction()),
    ).rejects.toThrow(/cannot be more/i);

    expect(await db.iouPayments.count()).toBe(0);
    expect(await db.transactions.get('tx-1')).toMatchObject({ status: 'pending' });
  });

  it('treats a legacy paid IOU with no rows as already settled', async () => {
    const legacy = makeTransaction({ status: 'paid', paidAt: '2026-12-03T09:00:00.000Z' });

    await expect(
      addIouPaymentDb(makePayment({ amountMinor: 100 }), legacy),
    ).rejects.toThrow(/already settled/i);
  });

  it('applies the outstanding balance across several repayments', async () => {
    await db.transactions.put(makeTransaction());
    const afterFirst = await addIouPaymentDb(
      makePayment({ amountMinor: 900 }),
      makeTransaction(),
    );
    expect(afterFirst.status).toBe('pending');

    const afterSecond = await addIouPaymentDb(
      makePayment({ id: 'pay-2', amountMinor: 100 }),
      afterFirst,
    );
    expect(afterSecond.status).toBe('paid');
  });

  it('re-checks the balance when a repayment is edited', async () => {
    await db.transactions.put(makeTransaction());
    const afterFirst = await addIouPaymentDb(makePayment(), makeTransaction());
    const afterSecond = await addIouPaymentDb(
      makePayment({ id: 'pay-2', amountMinor: 300 }),
      afterFirst,
    );

    await expect(
      updateIouPaymentDb(
        makePayment({ amountMinor: 800 }),
        afterSecond,
      ),
    ).rejects.toThrow(/cannot be more/i);

    const updated = await updateIouPaymentDb(
      makePayment({ amountMinor: 700 }),
      afterSecond,
    );
    expect(updated.status).toBe('paid');
    expect(await db.iouPayments.get('pay-1')).toMatchObject({ amountMinor: 700 });
  });

  it('reopens an IOU when a repayment is deleted', async () => {
    await db.transactions.put(makeTransaction());
    const paid = await addIouPaymentDb(
      makePayment({ amountMinor: 1000 }),
      makeTransaction(),
    );
    expect(paid.status).toBe('paid');

    const updated = await deleteIouPaymentDb('pay-1', paid);

    expect(updated.status).toBe('pending');
    expect(updated.paidAt).toBeNull();
    expect(await db.iouPayments.count()).toBe(0);
    expect(await db.transactions.get('tx-1')).toMatchObject({ status: 'pending' });
  });

  it('clears every repayment when the IOU is marked unpaid', async () => {
    await db.transactions.put(makeTransaction());
    const afterFirst = await addIouPaymentDb(makePayment(), makeTransaction());

    const updated = await clearIouPaymentsForTransactionDb(afterFirst);

    expect(updated.status).toBe('pending');
    expect(await db.iouPayments.count()).toBe(0);
  });

  it('deletes repayments when their IOU is deleted', async () => {
    await db.transactions.put(makeTransaction());
    await addIouPaymentDb(makePayment(), makeTransaction());

    await deleteTransactionFromDb('tx-1');

    expect(await db.transactions.get('tx-1')).toBeUndefined();
    expect(await db.iouPayments.count()).toBe(0);
  });
});
