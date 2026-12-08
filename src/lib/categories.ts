import type { Frequency, LedgerType, PaymentMethod } from '../types';

export const EXPENSE_CATEGORIES = [
  'Food',
  'Groceries',
  'Transport',
  'Bills',
  'Rent',
  'Health',
  'Shopping',
  'Entertainment',
  'Education',
  'Gifts',
  'Other',
];

export const INCOME_CATEGORIES = [
  'Salary',
  'Freelance',
  'Business',
  'Investment',
  'Gift',
  'Refund',
  'Other',
];

export function categoriesFor(type: LedgerType): string[] {
  return type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
}

export function defaultCategory(type: LedgerType): string {
  return type === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0];
}

export const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card' },
  { value: 'bank', label: 'Bank' },
  { value: 'wallet', label: 'Wallet' },
  { value: 'other', label: 'Other' },
];

export function paymentMethodLabel(method: PaymentMethod): string {
  return PAYMENT_METHODS.find((option) => option.value === method)?.label ?? method;
}

export const FREQUENCIES: { value: Frequency; label: string; every: string }[] = [
  { value: 'weekly', label: 'Weekly', every: 'week' },
  { value: 'monthly', label: 'Monthly', every: 'month' },
  { value: 'quarterly', label: 'Quarterly', every: '3 months' },
  { value: 'yearly', label: 'Yearly', every: 'year' },
];

export function frequencyLabel(frequency: Frequency): string {
  return FREQUENCIES.find((option) => option.value === frequency)?.label ?? frequency;
}
