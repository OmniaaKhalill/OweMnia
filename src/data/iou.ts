import type { IouPayment, Transaction } from '../types';
import {
  buildIouPaymentMap,
  iouOutstandingMinor,
  sumMinor,
} from '../lib/finance';
import { db } from './db';
import { run, ValidationError } from './client';

function settleTransaction(
  transaction: Transaction,
  settledMinor: number,
  now: string,
): Transaction {
  if (settledMinor >= transaction.amountMinor) {
    return {
      ...transaction,
      status: 'paid',
      paidAt: transaction.paidAt ?? now,
      updatedAt: now,
    };
  }

  return {
    ...transaction,
    status: 'pending',
    paidAt: null,
    updatedAt: now,
  };
}

async function writeSettledTransaction(
  transaction: Transaction,
  settledMinor: number,
  now: string,
): Promise<Transaction> {
  const updated = settleTransaction(transaction, settledMinor, now);
  await db.transactions.put(updated);
  return updated;
}

/**
 * Records a repayment and keeps the parent IOU's status in sync. The write is
 * atomic, and a repayment can never exceed what is still outstanding.
 */
export async function addIouPaymentDb(
  payment: IouPayment,
  transaction: Transaction,
): Promise<Transaction> {
  return run(() =>
    db.transaction('rw', db.iouPayments, db.transactions, async () => {
      const rows = await db.iouPayments
        .where('transactionId')
        .equals(transaction.id)
        .toArray();
      const outstanding = iouOutstandingMinor(transaction, buildIouPaymentMap(rows));

      if (payment.amountMinor <= 0) {
        throw new ValidationError('Enter a repayment amount greater than zero.');
      }
      if (payment.amountMinor > outstanding) {
        throw new ValidationError(
          outstanding === 0
            ? 'This IOU is already settled.'
            : 'A repayment cannot be more than the outstanding amount.',
        );
      }

      await db.iouPayments.put(payment);
      return writeSettledTransaction(
        transaction,
        sumMinor(rows.map((row) => row.amountMinor)) + payment.amountMinor,
        new Date().toISOString(),
      );
    }),
  );
}

/** Edits a repayment, re-checking the remaining balance without its old amount. */
export async function updateIouPaymentDb(
  payment: IouPayment,
  transaction: Transaction,
): Promise<Transaction> {
  return run(() =>
    db.transaction('rw', db.iouPayments, db.transactions, async () => {
      const rows = await db.iouPayments
        .where('transactionId')
        .equals(transaction.id)
        .toArray();
      const others = rows.filter((row) => row.id !== payment.id);
      const settledOthers = sumMinor(others.map((row) => row.amountMinor));
      const available = Math.max(0, transaction.amountMinor - settledOthers);

      if (payment.amountMinor <= 0) {
        throw new ValidationError('Enter a repayment amount greater than zero.');
      }
      if (payment.amountMinor > available) {
        throw new ValidationError(
          available === 0
            ? 'This IOU is already settled by other repayments.'
            : 'A repayment cannot be more than the outstanding amount.',
        );
      }

      await db.iouPayments.put(payment);
      return writeSettledTransaction(
        transaction,
        settledOthers + payment.amountMinor,
        new Date().toISOString(),
      );
    }),
  );
}

/** Deletes a repayment and reopens the IOU when money is still outstanding. */
export async function deleteIouPaymentDb(
  paymentId: string,
  transaction: Transaction,
): Promise<Transaction> {
  return run(() =>
    db.transaction('rw', db.iouPayments, db.transactions, async () => {
      await db.iouPayments.delete(paymentId);

      const rows = await db.iouPayments
        .where('transactionId')
        .equals(transaction.id)
        .toArray();
      const settled = sumMinor(rows.map((row) => row.amountMinor));

      return writeSettledTransaction(
        transaction,
        settled,
        new Date().toISOString(),
      );
    }),
  );
}

/**
 * Clears every repayment for an IOU and marks it pending again. Used by the
 * explicit "mark as unpaid" action; the UI confirms before calling it.
 */
export async function clearIouPaymentsForTransactionDb(
  transaction: Transaction,
): Promise<Transaction> {
  return run(() =>
    db.transaction('rw', db.iouPayments, db.transactions, async () => {
      await db.iouPayments.where('transactionId').equals(transaction.id).delete();
      const updated: Transaction = {
        ...transaction,
        status: 'pending',
        paidAt: null,
        updatedAt: new Date().toISOString(),
      };
      await db.transactions.put(updated);
      return updated;
    }),
  );
}
