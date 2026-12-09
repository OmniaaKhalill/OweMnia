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
  CreditCard,
  Direction,
  IouPayment,
  LedgerEntry,
  LedgerEntryInput,
  RecurringRule,
  RecurringRuleInput,
  Rent,
  RentObligation,
  RentPayment,
  SavingsEntry,
  SavingsGoal,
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
import { todayISO } from '../lib/dates';
import { createId } from '../lib/id';
import { cleanPersonName } from '../lib/names';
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
      const updated: Transaction = {
        ...existing,
        ...normalized,
        updatedAt: now,
        paidAt:
          normalized.status === 'paid'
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
    [transactions],
  );

  const setTransactionStatus = useCallback(
    async (id: string, status: TransactionStatus) => {
      const existing = transactions.find((transaction) => transaction.id === id);
      if (!existing) return;

      await updateTransaction(id, {
        person: existing.person,
        direction: existing.direction,
        amountMinor: existing.amountMinor,
        date: existing.date,
        note: existing.note,
        status,
      });
    },
    [transactions, updateTransaction],
  );

  const deleteTransaction = useCallback(async (id: string) => {
    await deleteTransactionFromDb(id);
    setTransactions((previous) => previous.filter((transaction) => transaction.id !== id));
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
      mergeTransactions,
      replaceTransactions,
      clearAll,
      addLedgerEntry,
      updateLedgerEntry,
      deleteLedgerEntry,
      createRecurringRule,
      setRecurringRuleActive,
      deleteRecurringRule,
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
      mergeTransactions,
      replaceTransactions,
      clearAll,
      addLedgerEntry,
      updateLedgerEntry,
      deleteLedgerEntry,
      createRecurringRule,
      setRecurringRuleActive,
      deleteRecurringRule,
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
