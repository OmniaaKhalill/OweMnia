export type Direction = 'i_owe' | 'they_owe';
export type TransactionStatus = 'pending' | 'paid';

export interface Transaction {
  id: string;
  /** Display name exactly as entered. */
  person: string;
  direction: Direction;
  /** Integer minor units (e.g. cents/piastres) to avoid floating point errors. */
  amountMinor: number;
  /** The day the expense happened, local calendar date: YYYY-MM-DD. */
  date: string;
  note: string;
  status: TransactionStatus;
  /** ISO timestamps, kept for stable sorting and history. */
  createdAt: string;
  updatedAt: string;
  paidAt: string | null;
}

export interface TransactionInput {
  person: string;
  direction: Direction;
  amountMinor: number;
  date: string;
  note: string;
  status: TransactionStatus;
}
