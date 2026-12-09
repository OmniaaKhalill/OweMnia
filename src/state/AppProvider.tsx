import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type {
  CardStatement,
  CardStatementInput,
  CreditCard,
  CreditCardInput,
  Direction,
  IouPayment,
  IouPaymentInput,
  LedgerEntry,
  LedgerEntryInput,
  RecurringRule,
  RecurringRuleInput,
  Rent,
  RentInput,
  RentObligation,
  RentObligationInput,
  RentPayment,
  RentPaymentInput,
  SavingsEntry,
  SavingsEntryInput,
  SavingsGoal,
  SavingsGoalInput,
  Transaction,
  TransactionInput,
  TransactionStatus,
} from '../types';
import {
  deleteTransactionFromDb,
  putManyTransactions,
  putTransaction,
  replaceAllTransactionsInDb,
} from '../lib/db';
import { clearAllData, loadAllData } from '../data/snapshot';
import {
  deleteLedgerEntryDb,
  deleteRecurringRuleDb,
  putLedgerEntryDb,
  putRecurringRuleDb,
  saveRecurringRuleDb,
  syncRecurringLedger,
} from '../data/money';
import {
  addRentPaymentDb,
  deleteRentDb,
  deleteRentPaymentDb,
  putRentObligationDb,
  saveRentDb,
  syncRentObligations,
  updateRentPaymentDb,
} from '../data/rent';
import {
  deleteCardStatementDb,
  deleteCreditCardDb,
  putCardStatementDb,
  saveCreditCardDb,
} from '../data/cards';
import {
  addSavingsEntryDb,
  deleteSavingsEntryDb,
  deleteSavingsGoalDb,
  putSavingsGoalDb,
  updateSavingsEntryDb,
} from '../data/savings';
import {
  addIouPaymentDb,
  clearIouPaymentsForTransactionDb,
  deleteIouPaymentDb,
  updateIouPaymentDb,
} from '../data/iou';
import { normalizeMonthKey, todayISO } from '../lib/dates';
import { createId } from '../lib/id';
import { cleanPersonName } from '../lib/names';
import { hasManualRentOverlap } from '../lib/rent';
import {
  statementDueDate,
  statementIssueDate,
} from '../lib/creditCards';
import {
  applyTheme,
  loadCurrency,
  loadTheme,
  normalizeTheme,
  saveCurrency,
  saveTheme,
  type ThemePreference,
} from '../lib/settings';
import { normalizeCurrencyCode } from '../lib/money';
import { byNewest } from '../lib/people';
import { buildIouPaymentMap, iouOutstandingMinor, sumMinor } from '../lib/finance';

export type ToastTone = 'success' | 'error' | 'info';

interface ToastState {
  id: number;
  message: string;
  tone: ToastTone;
}

export type TransactionFormState =
  | { mode: 'add'; defaults?: { person?: string; direction?: Direction } }
  | { mode: 'edit'; transaction: Transaction }
  | null;

export interface ConfirmOptions {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
}

interface ConfirmState extends ConfirmOptions {
  id: number;
}

interface AppContextValue {
  transactions: Transaction[];
  iouPayments: IouPayment[];
  ledgerEntries: LedgerEntry[];
  recurringRules: RecurringRule[];
  rents: Rent[];
  rentObligations: RentObligation[];
  rentPayments: RentPayment[];
  creditCards: CreditCard[];
  cardStatements: CardStatement[];
  savingsGoals: SavingsGoal[];
  savingsEntries: SavingsEntry[];
  loading: boolean;
  loadError: string | null;
  reload: () => Promise<void>;

  currency: string;
  setCurrency: (code: string) => void;
  theme: ThemePreference;
  setTheme: (theme: ThemePreference) => void;

  addTransaction: (input: TransactionInput) => Promise<Transaction>;
  updateTransaction: (id: string, input: TransactionInput) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;
  setTransactionStatus: (id: string, status: TransactionStatus) => Promise<void>;
  addIouPayment: (
    transactionId: string,
    input: IouPaymentInput,
  ) => Promise<IouPayment>;
  updateIouPayment: (id: string, input: IouPaymentInput) => Promise<void>;
  deleteIouPayment: (id: string) => Promise<void>;
  mergeTransactions: (imported: Transaction[]) => Promise<{ added: number; skipped: number }>;
  replaceTransactions: (imported: Transaction[]) => Promise<void>;
  clearAll: () => Promise<void>;

  addLedgerEntry: (input: LedgerEntryInput) => Promise<LedgerEntry>;
  updateLedgerEntry: (id: string, input: LedgerEntryInput) => Promise<void>;
  deleteLedgerEntry: (id: string) => Promise<void>;
  createRecurringRule: (
    input: RecurringRuleInput,
  ) => Promise<{ rule: RecurringRule; entries: number }>;
  setRecurringRuleActive: (id: string, active: boolean) => Promise<void>;
  deleteRecurringRule: (id: string) => Promise<void>;

  addRent: (input: RentInput) => Promise<{ rent: Rent; obligations: number }>;
  updateRent: (id: string, input: RentInput) => Promise<void>;
  setRentActive: (id: string, active: boolean) => Promise<void>;
  deleteRent: (id: string) => Promise<void>;
  updateRentObligation: (id: string, input: RentObligationInput) => Promise<void>;
  addRentPayment: (
    obligationId: string,
    input: RentPaymentInput,
  ) => Promise<{ payment: RentPayment; manualOverlap: boolean }>;
  updateRentPayment: (
    paymentId: string,
    input: RentPaymentInput,
  ) => Promise<{ manualOverlap: boolean }>;
  deleteRentPayment: (paymentId: string) => Promise<void>;

  addCreditCard: (input: CreditCardInput) => Promise<CreditCard>;
  updateCreditCard: (id: string, input: CreditCardInput) => Promise<void>;
  deleteCreditCard: (id: string) => Promise<void>;
  addCardStatement: (cardId: string, input: CardStatementInput) => Promise<CardStatement>;
  updateCardStatement: (id: string, input: CardStatementInput) => Promise<void>;
  setCardStatementPaid: (id: string, paid: boolean) => Promise<void>;
  deleteCardStatement: (id: string) => Promise<void>;

  addSavingsGoal: (input: SavingsGoalInput) => Promise<SavingsGoal>;
  updateSavingsGoal: (id: string, input: SavingsGoalInput) => Promise<void>;
  deleteSavingsGoal: (id: string) => Promise<void>;
  addSavingsEntry: (goalId: string, input: SavingsEntryInput) => Promise<SavingsEntry>;
  updateSavingsEntry: (id: string, input: SavingsEntryInput) => Promise<void>;
  deleteSavingsEntry: (id: string) => Promise<void>;

  toast: ToastState | null;
  showToast: (message: string, tone?: ToastTone) => void;
  dismissToast: () => void;

  form: TransactionFormState;
  openAddForm: (defaults?: { person?: string; direction?: Direction }) => void;
  openEditForm: (transaction: Transaction) => void;
  closeForm: () => void;

  confirmDialog: ConfirmState | null;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  resolveConfirm: (value: boolean) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function normalizeInput(input: TransactionInput): TransactionInput {
  return {
    person: cleanPersonName(input.person),
    direction: input.direction,
    amountMinor: input.amountMinor,
    date: input.date,
    note: input.note.trim(),
    status: input.status,
  };
}

function makeTransaction(input: TransactionInput): Transaction {
  const now = new Date().toISOString();
  return {
    id: createId(),
    ...normalizeInput(input),
    createdAt: now,
    updatedAt: now,
    paidAt: input.status === 'paid' ? now : null,
  };
}

function normalizeIouPaymentInput(input: IouPaymentInput): IouPaymentInput {
  return {
    amountMinor: Math.max(1, Math.trunc(input.amountMinor)),
    date: input.date,
    note: input.note.trim(),
  };
}

function normalizeLedgerInput(input: LedgerEntryInput): LedgerEntryInput {
  return {
    type: input.type,
    amountMinor: input.amountMinor,
    category: input.category.replace(/\s+/g, ' ').trim(),
    date: input.date,
    paymentMethod: input.paymentMethod,
    note: input.note.trim(),
  };
}

function normalizeRentInput(input: RentInput): RentInput {
  const dueDay =
    input.frequency === 'monthly'
      ? Math.min(31, Math.max(1, Math.trunc(input.dueDay ?? 1) || 1))
      : null;

  return {
    name: input.name.replace(/\s+/g, ' ').trim(),
    amountMinor: input.amountMinor,
    frequency: input.frequency,
    dueDay,
    startDate: input.startDate,
    endDate: input.endDate,
    active: input.active,
    notes: input.notes.trim(),
  };
}

function normalizeRentCharges(charges: RentObligationInput['charges']) {
  return charges
    .map((charge) => ({
      label: charge.label.replace(/\s+/g, ' ').trim(),
      amountMinor: Math.trunc(charge.amountMinor),
    }))
    .filter((charge) => charge.label !== '' && charge.amountMinor > 0);
}

function normalizeCardInput(input: CreditCardInput): CreditCardInput {
  return {
    name: input.name.replace(/\s+/g, ' ').trim(),
    bank: input.bank.replace(/\s+/g, ' ').trim(),
    closingDay: Math.min(31, Math.max(1, Math.trunc(input.closingDay) || 6)),
  };
}

function normalizeSavingsGoalInput(input: SavingsGoalInput): SavingsGoalInput {
  return {
    name: input.name.replace(/\s+/g, ' ').trim(),
    description: input.description.trim(),
    targetMinor: Math.max(1, Math.trunc(input.targetMinor)),
    targetDate: input.targetDate || null,
  };
}

function normalizeSavingsEntryInput(input: SavingsEntryInput): SavingsEntryInput {
  return {
    type: input.type,
    amountMinor: Math.max(1, Math.trunc(input.amountMinor)),
    date: input.date,
    note: input.note.trim(),
  };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [iouPayments, setIouPayments] = useState<IouPayment[]>([]);
  const [ledgerEntries, setLedgerEntries] = useState<LedgerEntry[]>([]);
  const [recurringRules, setRecurringRules] = useState<RecurringRule[]>([]);
  const [rents, setRents] = useState<Rent[]>([]);
  const [rentObligations, setRentObligations] = useState<RentObligation[]>([]);
  const [rentPayments, setRentPayments] = useState<RentPayment[]>([]);
  const [creditCards, setCreditCards] = useState<CreditCard[]>([]);
  const [cardStatements, setCardStatements] = useState<CardStatement[]>([]);
  const [savingsGoals, setSavingsGoals] = useState<SavingsGoal[]>([]);
  const [savingsEntries, setSavingsEntries] = useState<SavingsEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [currency, setCurrencyState] = useState<string>(() => loadCurrency());
  const [theme, setThemeState] = useState<ThemePreference>(() => loadTheme());

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimer = useRef<number | null>(null);

  const [form, setForm] = useState<TransactionFormState>(null);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmState | null>(null);
  const confirmResolver = useRef<((value: boolean) => void) | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      try {
        await syncRecurringLedger(todayISO());
      } catch {
        // Recurring generation must never stop the rest of the app from loading.
      }
      try {
        await syncRentObligations(todayISO());
      } catch {
        // Rent generation retries on the next load; existing data still opens.
      }
      const data = await loadAllData();
      setTransactions(data.transactions.sort(byNewest));
      setIouPayments(data.iouPayments);
      setLedgerEntries(data.ledgerEntries);
      setRecurringRules(data.recurringRules);
      setRents(data.rents);
      setRentObligations(data.rentObligations);
      setRentPayments(data.rentPayments);
      setCreditCards(data.creditCards);
      setCardStatements(data.cardStatements);
      setSavingsGoals(data.savingsGoals);
      setSavingsEntries(data.savingsEntries);
    } catch (error) {
      setLoadError(
        error instanceof Error
          ? error.message
          : 'Could not load your saved transactions from this device.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    // Ask the browser to keep this origin's local data, reducing eviction risk.
    if (typeof navigator.storage?.persist === 'function') {
      void navigator.storage.persist().catch(() => undefined);
    }
  }, []);

  useEffect(() => {
    applyTheme(theme);

    if (theme !== 'system') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyTheme('system');
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [theme]);

  useEffect(() => {
    return () => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    };
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimer.current !== null) {
      window.clearTimeout(toastTimer.current);
      toastTimer.current = null;
    }
    setToast(null);
  }, []);

  const showToast = useCallback(
    (message: string, tone: ToastTone = 'success') => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
      setToast({ id: Date.now(), message, tone });
      toastTimer.current = window.setTimeout(() => {
        setToast(null);
        toastTimer.current = null;
      }, 3400);
    },
    [],
  );

  const setCurrency = useCallback((code: string) => {
    const normalized = normalizeCurrencyCode(code);
    if (!normalized) return;
    setCurrencyState(normalized);
    saveCurrency(normalized);
  }, []);

  const setTheme = useCallback((nextTheme: ThemePreference) => {
    const normalized = normalizeTheme(nextTheme);
    setThemeState(normalized);
    saveTheme(normalized);
  }, []);

  const addTransaction = useCallback(async (input: TransactionInput) => {
    const transaction = makeTransaction(input);
    await putTransaction(transaction);
    setTransactions((previous) => [transaction, ...previous].sort(byNewest));
    return transaction;
  }, []);

  const updateTransaction = useCallback(
    async (id: string, input: TransactionInput) => {
      const existing = transactions.find((transaction) => transaction.id === id);
      if (!existing) throw new Error('This transaction no longer exists.');

      const now = new Date().toISOString();
      const normalized = normalizeInput(input);
      const recorded = sumMinor(
        iouPayments
          .filter((payment) => payment.transactionId === id)
          .map((payment) => payment.amountMinor),
      );
      if (recorded > normalized.amountMinor) {
        throw new Error(
          'This record already has repayments larger than the new amount. Delete or reduce the repayments first.',
        );
      }

      const status: TransactionStatus =
        recorded > 0
          ? recorded >= normalized.amountMinor
            ? 'paid'
            : 'pending'
          : normalized.status;

      const updated: Transaction = {
        ...existing,
        ...normalized,
        status,
        updatedAt: now,
        paidAt:
          status === 'paid'
            ? existing.status === 'paid'
              ? (existing.paidAt ?? now)
              : now
            : null,
      };

      await putTransaction(updated);
      setTransactions((previous) =>
        previous.map((transaction) => (transaction.id === id ? updated : transaction)).sort(byNewest),
      );
    },
    [transactions, iouPayments],
  );

  const setTransactionStatus = useCallback(
    async (id: string, status: TransactionStatus) => {
      const existing = transactions.find((transaction) => transaction.id === id);
      if (!existing) return;

      const paymentsForTransaction = iouPayments.filter(
        (payment) => payment.transactionId === id,
      );

      if (status === 'paid') {
        const outstanding = iouOutstandingMinor(
          existing,
          buildIouPaymentMap(paymentsForTransaction),
        );
        if (outstanding > 0) {
          const now = new Date().toISOString();
          const payment: IouPayment = {
            id: createId(),
            transactionId: id,
            amountMinor: outstanding,
            date: todayISO(),
            note: 'Marked as paid',
            createdAt: now,
          };
          const updated = await addIouPaymentDb(payment, existing);
          setIouPayments((previous) => [payment, ...previous]);
          setTransactions((previous) =>
            previous.map((transaction) => (transaction.id === id ? updated : transaction)),
          );
          return;
        }
      }

      if (status === 'pending' && paymentsForTransaction.length > 0) {
        const updated = await clearIouPaymentsForTransactionDb(existing);
        setIouPayments((previous) =>
          previous.filter((payment) => payment.transactionId !== id),
        );
        setTransactions((previous) =>
          previous.map((transaction) => (transaction.id === id ? updated : transaction)),
        );
        return;
      }

      await updateTransaction(id, {
        person: existing.person,
        direction: existing.direction,
        amountMinor: existing.amountMinor,
        date: existing.date,
        note: existing.note,
        status,
      });
    },
    [transactions, iouPayments, updateTransaction],
  );

  const addIouPayment = useCallback(
    async (transactionId: string, input: IouPaymentInput) => {
      const transaction = transactions.find(
        (candidate) => candidate.id === transactionId,
      );
      if (!transaction) throw new Error('This IOU no longer exists.');

      const payment: IouPayment = {
        id: createId(),
        transactionId,
        ...normalizeIouPaymentInput(input),
        createdAt: new Date().toISOString(),
      };
      const updated = await addIouPaymentDb(payment, transaction);
      setIouPayments((previous) => [payment, ...previous]);
      setTransactions((previous) =>
        previous.map((item) => (item.id === transactionId ? updated : item)),
      );
      return payment;
    },
    [transactions],
  );

  const updateIouPayment = useCallback(
    async (id: string, input: IouPaymentInput) => {
      const existing = iouPayments.find((payment) => payment.id === id);
      if (!existing) throw new Error('This repayment no longer exists.');

      const transaction = transactions.find(
        (candidate) => candidate.id === existing.transactionId,
      );
      if (!transaction) throw new Error('This IOU no longer exists.');

      const updatedPayment: IouPayment = {
        ...existing,
        ...normalizeIouPaymentInput(input),
      };
      const updated = await updateIouPaymentDb(updatedPayment, transaction);
      setIouPayments((previous) =>
        previous.map((payment) => (payment.id === id ? updatedPayment : payment)),
      );
      setTransactions((previous) =>
        previous.map((item) =>
          item.id === transaction.id ? updated : item,
        ),
      );
    },
    [transactions, iouPayments],
  );

  const deleteIouPayment = useCallback(
    async (id: string) => {
      const existing = iouPayments.find((payment) => payment.id === id);
      if (!existing) return;

      const transaction = transactions.find(
        (candidate) => candidate.id === existing.transactionId,
      );
      if (!transaction) throw new Error('This IOU no longer exists.');

      const updated = await deleteIouPaymentDb(id, transaction);
      setIouPayments((previous) => previous.filter((payment) => payment.id !== id));
      setTransactions((previous) =>
        previous.map((item) =>
          item.id === transaction.id ? updated : item,
        ),
      );
    },
    [transactions, iouPayments],
  );

  const deleteTransaction = useCallback(async (id: string) => {
    await deleteTransactionFromDb(id);
    setTransactions((previous) => previous.filter((transaction) => transaction.id !== id));
    setIouPayments((previous) =>
      previous.filter((payment) => payment.transactionId !== id),
    );
  }, []);

  const mergeTransactions = useCallback(
    async (imported: Transaction[]) => {
      const existingIds = new Set(transactions.map((transaction) => transaction.id));
      const newOnes = imported.filter((transaction) => !existingIds.has(transaction.id));
      const skipped = imported.length - newOnes.length;

      if (newOnes.length > 0) {
        await putManyTransactions(newOnes);
        setTransactions((previous) => [...previous, ...newOnes].sort(byNewest));
      }

      return { added: newOnes.length, skipped };
    },
    [transactions],
  );

  const replaceTransactions = useCallback(async (imported: Transaction[]) => {
    await replaceAllTransactionsInDb(imported);
    setTransactions([...imported].sort(byNewest));
  }, []);

  const clearAll = useCallback(async () => {
    await clearAllData();
    setTransactions([]);
    setIouPayments([]);
    setLedgerEntries([]);
    setRecurringRules([]);
    setRents([]);
    setRentObligations([]);
    setRentPayments([]);
    setCreditCards([]);
    setCardStatements([]);
    setSavingsGoals([]);
    setSavingsEntries([]);
  }, []);

  const addLedgerEntry = useCallback(async (input: LedgerEntryInput) => {
    const now = new Date().toISOString();
    const entry: LedgerEntry = {
      id: createId(),
      ...normalizeLedgerInput(input),
      source: 'manual',
      createdAt: now,
      updatedAt: now,
    };
    await putLedgerEntryDb(entry);
    setLedgerEntries((previous) => [entry, ...previous]);
    return entry;
  }, []);

  const updateLedgerEntry = useCallback(
    async (id: string, input: LedgerEntryInput) => {
      const existing = ledgerEntries.find((entry) => entry.id === id);
      if (!existing) throw new Error('This entry no longer exists.');
      if (existing.source === 'rent') {
        throw new Error('Rent expenses are managed from the Rent module.');
      }

      const updated: LedgerEntry = {
        ...existing,
        ...normalizeLedgerInput(input),
        updatedAt: new Date().toISOString(),
      };
      await putLedgerEntryDb(updated);
      setLedgerEntries((previous) =>
        previous.map((entry) => (entry.id === id ? updated : entry)),
      );
    },
    [ledgerEntries],
  );

  const deleteLedgerEntry = useCallback(
    async (id: string) => {
      const existing = ledgerEntries.find((entry) => entry.id === id);
      if (!existing) return;
      if (existing.source === 'rent') {
        throw new Error('Rent expenses are managed from the Rent module.');
      }

      await deleteLedgerEntryDb(id);
      setLedgerEntries((previous) => previous.filter((entry) => entry.id !== id));
    },
    [ledgerEntries],
  );

  const createRecurringRule = useCallback(async (input: RecurringRuleInput) => {
    const now = new Date().toISOString();
    const rule: RecurringRule = {
      id: createId(),
      type: input.type,
      amountMinor: input.amountMinor,
      category: input.category.replace(/\s+/g, ' ').trim(),
      paymentMethod: input.paymentMethod,
      note: input.note.trim(),
      frequency: input.frequency,
      interval: Math.max(1, Math.trunc(input.interval) || 1),
      startDate: input.startDate,
      endDate: input.endDate,
      nextDueDate: input.startDate,
      lastGeneratedDate: null,
      active: true,
      createdAt: now,
      updatedAt: now,
    };

    const { rule: saved, entries } = await saveRecurringRuleDb(rule, todayISO());
    setRecurringRules((previous) => [saved, ...previous]);
    if (entries.length > 0) {
      setLedgerEntries((previous) => [...previous, ...entries]);
    }

    return { rule: saved, entries: entries.length };
  }, []);

  const setRecurringRuleActive = useCallback(
    async (id: string, active: boolean) => {
      const existing = recurringRules.find((rule) => rule.id === id);
      if (!existing) return;

      const updated: RecurringRule = {
        ...existing,
        active,
        updatedAt: new Date().toISOString(),
      };
      await putRecurringRuleDb(updated);
      setRecurringRules((previous) =>
        previous.map((rule) => (rule.id === id ? updated : rule)),
      );

      if (!active) return;

      try {
        const sync = await syncRecurringLedger(todayISO());
        if (sync.createdEntries.length > 0) {
          setLedgerEntries((previous) => [...previous, ...sync.createdEntries]);
        }
        if (sync.updatedRules.length > 0) {
          setRecurringRules((previous) =>
            previous.map(
              (rule) => sync.updatedRules.find((updatedRule) => updatedRule.id === rule.id) ?? rule,
            ),
          );
        }
      } catch {
        // The rule is active; the next app load will retry the generation.
      }
    },
    [recurringRules],
  );

  const deleteRecurringRule = useCallback(async (id: string) => {
    await deleteRecurringRuleDb(id);
    setRecurringRules((previous) => previous.filter((rule) => rule.id !== id));
  }, []);

  const addRent = useCallback(async (input: RentInput) => {
    const now = new Date().toISOString();
    const rent: Rent = {
      id: createId(),
      ...normalizeRentInput(input),
      createdAt: now,
      updatedAt: now,
    };

    const { createdObligations } = await saveRentDb(rent, todayISO());
    setRents((previous) => [rent, ...previous]);
    if (createdObligations.length > 0) {
      setRentObligations((previous) => [...previous, ...createdObligations]);
    }

    return { rent, obligations: createdObligations.length };
  }, []);

  const updateRent = useCallback(
    async (id: string, input: RentInput) => {
      const existing = rents.find((rent) => rent.id === id);
      if (!existing) throw new Error('This rent no longer exists.');

      const updated: Rent = {
        ...existing,
        ...normalizeRentInput(input),
        updatedAt: new Date().toISOString(),
      };
      const { createdObligations } = await saveRentDb(updated, todayISO());

      setRents((previous) => previous.map((rent) => (rent.id === id ? updated : rent)));
      if (createdObligations.length > 0) {
        setRentObligations((previous) => [...previous, ...createdObligations]);
      }
    },
    [rents],
  );

  const setRentActive = useCallback(
    async (id: string, active: boolean) => {
      const existing = rents.find((rent) => rent.id === id);
      if (!existing) return;

      const updated: Rent = { ...existing, active, updatedAt: new Date().toISOString() };
      const { createdObligations } = await saveRentDb(updated, todayISO());
      setRents((previous) => previous.map((rent) => (rent.id === id ? updated : rent)));
      if (createdObligations.length > 0) {
        setRentObligations((previous) => [...previous, ...createdObligations]);
      }
    },
    [rents],
  );

  const deleteRent = useCallback(
    async (id: string) => {
      const obligationIds = new Set(
        rentObligations.filter((obligation) => obligation.rentId === id).map((item) => item.id),
      );
      const paymentIds = new Set(
        rentPayments
          .filter((payment) => obligationIds.has(payment.obligationId))
          .map((payment) => payment.id),
      );

      await deleteRentDb(id);
      setRents((previous) => previous.filter((rent) => rent.id !== id));
      setRentObligations((previous) =>
        previous.filter((obligation) => obligation.rentId !== id),
      );
      setRentPayments((previous) =>
        previous.filter((payment) => !paymentIds.has(payment.id)),
      );
      setLedgerEntries((previous) =>
        previous.filter(
          (entry) =>
            !entry.linkedRentPaymentId || !paymentIds.has(entry.linkedRentPaymentId),
        ),
      );
    },
    [rentObligations, rentPayments],
  );

  const updateRentObligation = useCallback(
    async (id: string, input: RentObligationInput) => {
      const existing = rentObligations.find((obligation) => obligation.id === id);
      if (!existing) throw new Error('This rent period no longer exists.');

      const updated: RentObligation = {
        ...existing,
        charges: normalizeRentCharges(input.charges),
        note: input.note.trim(),
        updatedAt: new Date().toISOString(),
      };
      await putRentObligationDb(updated);
      setRentObligations((previous) =>
        previous.map((obligation) => (obligation.id === id ? updated : obligation)),
      );
    },
    [rentObligations],
  );

  const addRentPayment = useCallback(
    async (obligationId: string, input: RentPaymentInput) => {
      const obligation = rentObligations.find((item) => item.id === obligationId);
      if (!obligation) throw new Error('This rent period no longer exists.');
      const rent = rents.find((item) => item.id === obligation.rentId);

      const now = new Date().toISOString();
      const payment: RentPayment = {
        id: createId(),
        obligationId,
        amountMinor: input.amountMinor,
        date: input.date,
        note: input.note.trim(),
        paymentMethod: input.paymentMethod,
        createdAt: now,
      };
      const entry: LedgerEntry = {
        id: createId(),
        type: 'expense',
        amountMinor: input.amountMinor,
        category: 'Rent',
        date: input.date,
        paymentMethod: input.paymentMethod,
        note: input.note.trim() || `Rent · ${rent?.name ?? 'payment'}`,
        source: 'rent',
        linkedRentPaymentId: payment.id,
        createdAt: now,
        updatedAt: now,
      };

      await addRentPaymentDb(payment, entry);
      const manualOverlap = hasManualRentOverlap(ledgerEntries, payment.date);

      setRentPayments((previous) => [payment, ...previous]);
      setLedgerEntries((previous) => [entry, ...previous]);

      return { payment, manualOverlap };
    },
    [rentObligations, rents, ledgerEntries],
  );

  const updateRentPayment = useCallback(
    async (paymentId: string, input: RentPaymentInput) => {
      const existing = rentPayments.find((payment) => payment.id === paymentId);
      if (!existing) throw new Error('This payment no longer exists.');

      const now = new Date().toISOString();
      const updated: RentPayment = {
        ...existing,
        amountMinor: input.amountMinor,
        date: input.date,
        note: input.note.trim(),
        paymentMethod: input.paymentMethod,
      };
      const linked = ledgerEntries.find(
        (entry) => entry.linkedRentPaymentId === paymentId,
      );
      const obligation = rentObligations.find(
        (item) => item.id === existing.obligationId,
      );
      const rent = rents.find((item) => item.id === obligation?.rentId);
      const updatedEntry: LedgerEntry | null = linked
        ? {
            ...linked,
            amountMinor: input.amountMinor,
            date: input.date,
            paymentMethod: input.paymentMethod,
            note: input.note.trim() || `Rent · ${rent?.name ?? 'payment'}`,
            updatedAt: now,
          }
        : null;

      await updateRentPaymentDb(updated, updatedEntry);
      const manualOverlap = hasManualRentOverlap(
        ledgerEntries.filter((entry) => entry.linkedRentPaymentId !== paymentId),
        updated.date,
      );

      setRentPayments((previous) =>
        previous.map((payment) => (payment.id === paymentId ? updated : payment)),
      );
      if (updatedEntry) {
        setLedgerEntries((previous) =>
          previous.map((entry) =>
            entry.linkedRentPaymentId === paymentId ? updatedEntry : entry,
          ),
        );
      }

      return { manualOverlap };
    },
    [rentPayments, ledgerEntries, rentObligations, rents],
  );

  const deleteRentPayment = useCallback(async (paymentId: string) => {
    await deleteRentPaymentDb(paymentId);
    setRentPayments((previous) =>
      previous.filter((payment) => payment.id !== paymentId),
    );
    setLedgerEntries((previous) =>
      previous.filter((entry) => entry.linkedRentPaymentId !== paymentId),
    );
  }, []);

  const addCreditCard = useCallback(async (input: CreditCardInput) => {
    const now = new Date().toISOString();
    const card: CreditCard = {
      id: createId(),
      ...normalizeCardInput(input),
      createdAt: now,
      updatedAt: now,
    };
    await saveCreditCardDb(card);
    setCreditCards((previous) => [card, ...previous]);
    return card;
  }, []);

  const updateCreditCard = useCallback(
    async (id: string, input: CreditCardInput) => {
      const existing = creditCards.find((card) => card.id === id);
      if (!existing) throw new Error('This card no longer exists.');

      const now = new Date().toISOString();
      const updated: CreditCard = {
        ...existing,
        ...normalizeCardInput(input),
        updatedAt: now,
      };
      const refreshedStatements = cardStatements
        .filter((statement) => statement.cardId === id)
        .map((statement) => ({
          ...statement,
          issueDate: statementIssueDate(statement.statementMonth, updated.closingDay),
          updatedAt: now,
        }));

      await saveCreditCardDb(updated, refreshedStatements);
      setCreditCards((previous) =>
        previous.map((card) => (card.id === id ? updated : card)),
      );
      if (refreshedStatements.length > 0) {
        setCardStatements((previous) =>
          previous.map(
            (statement) =>
              refreshedStatements.find((item) => item.id === statement.id) ?? statement,
          ),
        );
      }
    },
    [creditCards, cardStatements],
  );

  const deleteCreditCard = useCallback(
    async (id: string) => {
      await deleteCreditCardDb(id);
      setCreditCards((previous) => previous.filter((card) => card.id !== id));
      setCardStatements((previous) =>
        previous.filter((statement) => statement.cardId !== id),
      );
    },
    [],
  );

  const addCardStatement = useCallback(
    async (cardId: string, input: CardStatementInput) => {
      const card = creditCards.find((item) => item.id === cardId);
      if (!card) throw new Error('This card no longer exists.');
      const month = normalizeMonthKey(input.statementMonth);
      if (!month) throw new Error('Choose a valid statement month.');

      const now = new Date().toISOString();
      const statement: CardStatement = {
        id: createId(),
        cardId,
        statementMonth: month,
        closingBalanceMinor: Math.max(0, Math.trunc(input.closingBalanceMinor)),
        issueDate: statementIssueDate(month, card.closingDay),
        dueDate: statementDueDate(month),
        status: 'unpaid',
        paidDate: null,
        note: input.note.trim(),
        createdAt: now,
        updatedAt: now,
      };

      await putCardStatementDb(statement);
      setCardStatements((previous) => [statement, ...previous]);
      return statement;
    },
    [creditCards],
  );

  const updateCardStatement = useCallback(
    async (id: string, input: CardStatementInput) => {
      const existing = cardStatements.find((statement) => statement.id === id);
      if (!existing) throw new Error('This statement no longer exists.');
      const card = creditCards.find((item) => item.id === existing.cardId);
      if (!card) throw new Error('This card no longer exists.');
      const month = normalizeMonthKey(input.statementMonth);
      if (!month) throw new Error('Choose a valid statement month.');

      const updated: CardStatement = {
        ...existing,
        statementMonth: month,
        closingBalanceMinor: Math.max(0, Math.trunc(input.closingBalanceMinor)),
        issueDate: statementIssueDate(month, card.closingDay),
        dueDate: statementDueDate(month),
        note: input.note.trim(),
        updatedAt: new Date().toISOString(),
      };

      await putCardStatementDb(updated);
      setCardStatements((previous) =>
        previous.map((statement) => (statement.id === id ? updated : statement)),
      );
    },
    [cardStatements, creditCards],
  );

  const setCardStatementPaid = useCallback(
    async (id: string, paid: boolean) => {
      const existing = cardStatements.find((statement) => statement.id === id);
      if (!existing) return;

      const updated: CardStatement = {
        ...existing,
        status: paid ? 'paid' : 'unpaid',
        paidDate: paid ? todayISO() : null,
        updatedAt: new Date().toISOString(),
      };
      await putCardStatementDb(updated);
      setCardStatements((previous) =>
        previous.map((statement) => (statement.id === id ? updated : statement)),
      );
    },
    [cardStatements],
  );

  const deleteCardStatement = useCallback(async (id: string) => {
    await deleteCardStatementDb(id);
    setCardStatements((previous) =>
      previous.filter((statement) => statement.id !== id),
    );
  }, []);

  const addSavingsGoal = useCallback(async (input: SavingsGoalInput) => {
    const now = new Date().toISOString();
    const goal: SavingsGoal = {
      id: createId(),
      ...normalizeSavingsGoalInput(input),
      createdAt: now,
      updatedAt: now,
    };
    await putSavingsGoalDb(goal);
    setSavingsGoals((previous) => [goal, ...previous]);
    return goal;
  }, []);

  const updateSavingsGoal = useCallback(
    async (id: string, input: SavingsGoalInput) => {
      const existing = savingsGoals.find((goal) => goal.id === id);
      if (!existing) throw new Error('This savings goal no longer exists.');

      const updated: SavingsGoal = {
        ...existing,
        ...normalizeSavingsGoalInput(input),
        updatedAt: new Date().toISOString(),
      };
      await putSavingsGoalDb(updated);
      setSavingsGoals((previous) =>
        previous.map((goal) => (goal.id === id ? updated : goal)),
      );
    },
    [savingsGoals],
  );

  const deleteSavingsGoal = useCallback(async (id: string) => {
    await deleteSavingsGoalDb(id);
    setSavingsGoals((previous) => previous.filter((goal) => goal.id !== id));
    setSavingsEntries((previous) => previous.filter((entry) => entry.goalId !== id));
  }, []);

  const addSavingsEntry = useCallback(
    async (goalId: string, input: SavingsEntryInput) => {
      const goal = savingsGoals.find((item) => item.id === goalId);
      if (!goal) throw new Error('This savings goal no longer exists.');

      const entry: SavingsEntry = {
        id: createId(),
        goalId,
        ...normalizeSavingsEntryInput(input),
        createdAt: new Date().toISOString(),
      };
      await addSavingsEntryDb(entry);
      setSavingsEntries((previous) => [entry, ...previous]);
      return entry;
    },
    [savingsGoals],
  );

  const updateSavingsEntry = useCallback(
    async (id: string, input: SavingsEntryInput) => {
      const existing = savingsEntries.find((entry) => entry.id === id);
      if (!existing) throw new Error('This savings entry no longer exists.');

      const updated: SavingsEntry = {
        ...existing,
        ...normalizeSavingsEntryInput(input),
      };
      await updateSavingsEntryDb(updated);
      setSavingsEntries((previous) =>
        previous.map((entry) => (entry.id === id ? updated : entry)),
      );
    },
    [savingsEntries],
  );

  const deleteSavingsEntry = useCallback(async (id: string) => {
    await deleteSavingsEntryDb(id);
    setSavingsEntries((previous) => previous.filter((entry) => entry.id !== id));
  }, []);

  const openAddForm = useCallback((defaults?: { person?: string; direction?: Direction }) => {
    setForm({ mode: 'add', defaults });
  }, []);

  const openEditForm = useCallback((transaction: Transaction) => {
    setForm({ mode: 'edit', transaction });
  }, []);

  const closeForm = useCallback(() => setForm(null), []);

  const confirm = useCallback((options: ConfirmOptions) => {
    confirmResolver.current?.(false);
    return new Promise<boolean>((resolve) => {
      confirmResolver.current = resolve;
      setConfirmDialog({ ...options, id: Date.now() });
    });
  }, []);

  const resolveConfirm = useCallback((value: boolean) => {
    confirmResolver.current?.(value);
    confirmResolver.current = null;
    setConfirmDialog(null);
  }, []);

  useEffect(() => {
    // Keep the edit sheet in sync if the same record is updated elsewhere.
    if (form?.mode !== 'edit') return;
    const fresh = transactions.find((transaction) => transaction.id === form.transaction.id);
    if (!fresh) setForm(null);
  }, [transactions, form]);

  const value = useMemo<AppContextValue>(
    () => ({
      transactions,
      iouPayments,
      ledgerEntries,
      recurringRules,
      rents,
      rentObligations,
      rentPayments,
      creditCards,
      cardStatements,
      savingsGoals,
      savingsEntries,
      loading,
      loadError,
      reload,
      currency,
      setCurrency,
      theme,
      setTheme,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      setTransactionStatus,
      addIouPayment,
      updateIouPayment,
      deleteIouPayment,
      mergeTransactions,
      replaceTransactions,
      clearAll,
      addLedgerEntry,
      updateLedgerEntry,
      deleteLedgerEntry,
      createRecurringRule,
      setRecurringRuleActive,
      deleteRecurringRule,
      addRent,
      updateRent,
      setRentActive,
      deleteRent,
      updateRentObligation,
      addRentPayment,
      updateRentPayment,
      deleteRentPayment,
      addCreditCard,
      updateCreditCard,
      deleteCreditCard,
      addCardStatement,
      updateCardStatement,
      setCardStatementPaid,
      deleteCardStatement,
      addSavingsGoal,
      updateSavingsGoal,
      deleteSavingsGoal,
      addSavingsEntry,
      updateSavingsEntry,
      deleteSavingsEntry,
      toast,
      showToast,
      dismissToast,
      form,
      openAddForm,
      openEditForm,
      closeForm,
      confirmDialog,
      confirm,
      resolveConfirm,
    }),
    [
      transactions,
      iouPayments,
      ledgerEntries,
      recurringRules,
      rents,
      rentObligations,
      rentPayments,
      creditCards,
      cardStatements,
      savingsGoals,
      savingsEntries,
      loading,
      loadError,
      reload,
      currency,
      setCurrency,
      theme,
      setTheme,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      setTransactionStatus,
      addIouPayment,
      updateIouPayment,
      deleteIouPayment,
      mergeTransactions,
      replaceTransactions,
      clearAll,
      addLedgerEntry,
      updateLedgerEntry,
      deleteLedgerEntry,
      createRecurringRule,
      setRecurringRuleActive,
      deleteRecurringRule,
      addRent,
      updateRent,
      setRentActive,
      deleteRent,
      updateRentObligation,
      addRentPayment,
      updateRentPayment,
      deleteRentPayment,
      addCreditCard,
      updateCreditCard,
      deleteCreditCard,
      addCardStatement,
      updateCardStatement,
      setCardStatementPaid,
      deleteCardStatement,
      addSavingsGoal,
      updateSavingsGoal,
      deleteSavingsGoal,
      addSavingsEntry,
      updateSavingsEntry,
      deleteSavingsEntry,
      toast,
      showToast,
      dismissToast,
      form,
      openAddForm,
      openEditForm,
      closeForm,
      confirmDialog,
      confirm,
      resolveConfirm,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used inside AppProvider.');
  return context;
}
