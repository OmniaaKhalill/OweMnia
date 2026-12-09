import type { LedgerEntry, Rent, RentObligation, RentPayment } from '../types';
import { db } from './db';
import { run } from './client';
import { createId } from '../lib/id';
import { todayISO } from '../lib/dates';
import { rentPeriods, type RentPeriod } from '../lib/rent';

const PERIOD_LIMIT = 600;

function makeObligation(rent: Rent, period: RentPeriod, now: string): RentObligation {
  return {
    id: createId(),
    rentId: rent.id,
    periodKey: period.periodKey,
    dueDate: period.dueDate,
    baseMinor: rent.amountMinor,
    charges: [],
    note: '',
    createdAt: now,
    updatedAt: now,
  };
}

function missingPeriods(
  rent: Rent,
  existingKeys: Set<string>,
  throughDate: string,
): RentPeriod[] {
  return rentPeriods(rent, throughDate, PERIOD_LIMIT).filter(
    (period) => !existingKeys.has(period.periodKey),
  );
}

export interface SavedRent {
  rent: Rent;
  createdObligations: RentObligation[];
}

/**
 * Stores a rent and materializes every period that has already started.
 * Existing obligations are never rewritten, so amount changes only affect the
 * periods created from now on.
 */
export async function saveRentDb(rent: Rent, today = todayISO()): Promise<SavedRent> {
  return run(() =>
    db.transaction('rw', db.rents, db.rentObligations, async () => {
      await db.rents.put(rent);

      const createdObligations: RentObligation[] = [];
      if (rent.active) {
        const existing = await db.rentObligations.where('rentId').equals(rent.id).toArray();
        const keys = new Set(existing.map((obligation) => obligation.periodKey));
        const now = new Date().toISOString();

        for (const period of missingPeriods(rent, keys, today)) {
          createdObligations.push(makeObligation(rent, period, now));
          keys.add(period.periodKey);
        }

        if (createdObligations.length > 0) {
          await db.rentObligations.bulkAdd(createdObligations);
        }
      }

      return { rent, createdObligations };
    }),
  );
}

export interface RentSyncResult {
  createdObligations: RentObligation[];
}

/**
 * Creates the obligations of every active rent whose period has started.
 * Safe on every app load: the `[rentId+periodKey]` index and the in-memory key
 * check both stop a period from being recorded twice.
 */
export async function syncRentObligations(today = todayISO()): Promise<RentSyncResult> {
  return run(() =>
    db.transaction('rw', db.rents, db.rentObligations, async () => {
      const activeRents = (await db.rents.toArray()).filter((rent) => rent.active);
      if (activeRents.length === 0) return { createdObligations: [] };

      const allObligations = await db.rentObligations.toArray();
      const keysByRent = new Map<string, Set<string>>();
      for (const obligation of allObligations) {
        const keys = keysByRent.get(obligation.rentId) ?? new Set<string>();
        keys.add(obligation.periodKey);
        keysByRent.set(obligation.rentId, keys);
      }

      const now = new Date().toISOString();
      const createdObligations: RentObligation[] = [];

      for (const rent of activeRents) {
        const keys = keysByRent.get(rent.id) ?? new Set<string>();
        for (const period of missingPeriods(rent, keys, today)) {
          createdObligations.push(makeObligation(rent, period, now));
          keys.add(period.periodKey);
        }
        keysByRent.set(rent.id, keys);
      }

      if (createdObligations.length > 0) {
        await db.rentObligations.bulkAdd(createdObligations);
      }

      return { createdObligations };
    }),
  );
}

export async function putRentObligationDb(obligation: RentObligation): Promise<void> {
  await run(() => db.rentObligations.put(obligation));
}

/** Stores a payment and the one expense that mirrors it in the Money ledger. */
export async function addRentPaymentDb(
  payment: RentPayment,
  entry: LedgerEntry,
): Promise<void> {
  await run(() =>
    db.transaction('rw', db.rentPayments, db.ledgerEntries, async () => {
      await db.rentPayments.put(payment);
      await db.ledgerEntries.put(entry);
    }),
  );
}

/** Updates a payment and its linked expense together. */
export async function updateRentPaymentDb(
  payment: RentPayment,
  entry: LedgerEntry | null,
): Promise<void> {
  await run(() =>
    db.transaction('rw', db.rentPayments, db.ledgerEntries, async () => {
      await db.rentPayments.put(payment);
      if (entry) await db.ledgerEntries.put(entry);
    }),
  );
}

/** Removes a payment and every expense linked to it. */
export async function deleteRentPaymentDb(paymentId: string): Promise<void> {
  await run(() =>
    db.transaction('rw', db.rentPayments, db.ledgerEntries, async () => {
      const linked = await db.ledgerEntries
        .where('linkedRentPaymentId')
        .equals(paymentId)
        .toArray();
      if (linked.length > 0) {
        await db.ledgerEntries.bulkDelete(linked.map((entry) => entry.id));
      }
      await db.rentPayments.delete(paymentId);
    }),
  );
}

/**
 * Removes a rent, its obligations, its payments and their linked ledger
 * expenses in one transaction, so no orphaned expense can inflate spending.
 */
export async function deleteRentDb(rentId: string): Promise<void> {
  await run(() =>
    db.transaction(
      'rw',
      db.rents,
      db.rentObligations,
      db.rentPayments,
      db.ledgerEntries,
      async () => {
        const obligations = await db.rentObligations.where('rentId').equals(rentId).toArray();
        const obligationIds = obligations.map((obligation) => obligation.id);
        const payments =
          obligationIds.length > 0
            ? await db.rentPayments.where('obligationId').anyOf(obligationIds).toArray()
            : [];
        const paymentIds = payments.map((payment) => payment.id);
        const entries =
          paymentIds.length > 0
            ? await db.ledgerEntries.where('linkedRentPaymentId').anyOf(paymentIds).toArray()
            : [];

        if (entries.length > 0) {
          await db.ledgerEntries.bulkDelete(entries.map((entry) => entry.id));
        }
        if (paymentIds.length > 0) {
          await db.rentPayments.bulkDelete(paymentIds);
        }
        if (obligationIds.length > 0) {
          await db.rentObligations.bulkDelete(obligationIds);
        }
        await db.rents.delete(rentId);
      },
    ),
  );
}
