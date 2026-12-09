import type { Direction, IouPayment, Transaction } from '../types';
import { buildIouPaymentMap, iouOutstandingMinor } from './finance';
import { cleanPersonName, personKey } from './names';

export interface Totals {
  /** Outstanding money the user owes others (pending only). */
  youOwe: number;
  /** Outstanding money others owe the user (pending only). */
  owedToYou: number;
  /** Positive = in the user's favour. */
  net: number;
  pendingCount: number;
  paidCount: number;
  peopleCount: number;
  youOweCount: number;
  owedToYouCount: number;
}

export function getTotals(
  transactions: Transaction[],
  payments: IouPayment[] = [],
): Totals {
  const paymentsByTransaction = buildIouPaymentMap(payments);
  let youOwe = 0;
  let owedToYou = 0;
  let pendingCount = 0;
  let paidCount = 0;
  let youOweCount = 0;
  let owedToYouCount = 0;
  const people = new Set<string>();

  for (const tx of transactions) {
    people.add(personKey(tx.person));
    const outstanding = iouOutstandingMinor(tx, paymentsByTransaction);
    if (outstanding > 0) {
      pendingCount += 1;
      if (tx.direction === 'i_owe') {
        youOwe += outstanding;
        youOweCount += 1;
      } else {
        owedToYou += outstanding;
        owedToYouCount += 1;
      }
    } else {
      paidCount += 1;
    }
  }

  return {
    youOwe,
    owedToYou,
    net: owedToYou - youOwe,
    pendingCount,
    paidCount,
    peopleCount: people.size,
    youOweCount,
    owedToYouCount,
  };
}

export interface PersonSummary {
  key: string;
  name: string;
  transactions: Transaction[];
  /** Pending totals. Paid records remain in the history but no longer affect balances. */
  youOwe: number;
  owedToYou: number;
  net: number;
  pendingCount: number;
  totalCount: number;
  lastActivity: string;
}

interface PersonGroup extends PersonSummary {
  nameUpdatedAt: string;
}

export function buildPeople(
  transactions: Transaction[],
  payments: IouPayment[] = [],
): PersonSummary[] {
  const groups = new Map<string, PersonGroup>();
  const paymentsByTransaction = buildIouPaymentMap(payments);
  const latestPaymentByTransaction = new Map<string, string>();

  for (const payment of payments) {
    const previous = latestPaymentByTransaction.get(payment.transactionId) ?? '';
    if (payment.date > previous) {
      latestPaymentByTransaction.set(payment.transactionId, payment.date);
    }
  }

  for (const tx of transactions) {
    const key = personKey(tx.person);
    if (!key) continue;

    let person = groups.get(key);
    if (!person) {
      person = {
        key,
        name: cleanPersonName(tx.person),
        transactions: [],
        youOwe: 0,
        owedToYou: 0,
        net: 0,
        pendingCount: 0,
        totalCount: 0,
        lastActivity: tx.date,
        nameUpdatedAt: '',
      };
      groups.set(key, person);
    }

    person.transactions.push(tx);
    person.totalCount += 1;

    const outstanding = iouOutstandingMinor(tx, paymentsByTransaction);
    if (outstanding > 0) {
      person.pendingCount += 1;
      if (tx.direction === 'i_owe') person.youOwe += outstanding;
      else person.owedToYou += outstanding;
    }

    if (tx.date > person.lastActivity) person.lastActivity = tx.date;
    const latestPayment = latestPaymentByTransaction.get(tx.id);
    if (latestPayment && latestPayment > person.lastActivity) {
      person.lastActivity = latestPayment;
    }

    // Keep the most recently edited spelling of the person's name.
    if (tx.updatedAt >= person.nameUpdatedAt) {
      person.name = cleanPersonName(tx.person);
      person.nameUpdatedAt = tx.updatedAt;
    }
  }

  const people = [...groups.values()];
  for (const person of people) {
    person.net = person.owedToYou - person.youOwe;
    person.transactions.sort(byNewest);
  }

  return people.sort((a, b) => {
    const aPending = a.pendingCount > 0 ? 1 : 0;
    const bPending = b.pendingCount > 0 ? 1 : 0;
    if (aPending !== bPending) return bPending - aPending;
    if (a.lastActivity !== b.lastActivity) return b.lastActivity < a.lastActivity ? 1 : -1;
    return a.name.localeCompare(b.name);
  });
}

/** Newest first by the day the expense happened, then by creation time. */
export function byNewest(a: Transaction, b: Transaction): number {
  if (a.date !== b.date) return a.date < b.date ? 1 : -1;
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? 1 : -1;
  return a.id < b.id ? 1 : -1;
}

export function sortByDate(transactions: Transaction[], order: 'newest' | 'oldest'): Transaction[] {
  const sorted = [...transactions].sort(byNewest);
  return order === 'oldest' ? sorted.reverse() : sorted;
}

export interface FilterOptions {
  search: string;
  direction: Direction | 'all';
  status: 'pending' | 'paid' | 'all';
  order: 'newest' | 'oldest';
}

export function filterTransactions(
  transactions: Transaction[],
  { search, direction, status, order }: FilterOptions,
): Transaction[] {
  const term = search.trim().toLocaleLowerCase();

  return sortByDate(
    transactions.filter((tx) => {
      if (term && !tx.person.toLocaleLowerCase().includes(term)) return false;
      if (direction !== 'all' && tx.direction !== direction) return false;
      if (status !== 'all' && tx.status !== status) return false;
      return true;
    }),
    order,
  );
}
