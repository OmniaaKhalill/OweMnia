import { useId, useMemo, useRef, useState, type FormEvent } from 'react';
import type { Direction, TransactionInput, TransactionStatus } from '../types';
import { useApp, type TransactionFormState } from '../state/AppProvider';
import { amountToInput, currencySymbol, formatMoney, parseAmountToMinor } from '../lib/money';
import { isValidISODate, todayISO } from '../lib/dates';
import { cleanPersonName } from '../lib/names';
import { Icon } from './Icon';
import { Modal } from './Modal';

const NOTE_SUGGESTIONS = ['Coffee', 'Lunch', 'Uber', 'Groceries'];

export function TransactionSheet() {
  const { form } = useApp();
  if (!form) return null;
  return (
    <TransactionForm
      key={form.mode === 'edit' ? form.transaction.id : 'new'}
      form={form}
    />
  );
}

function TransactionForm({ form }: { form: NonNullable<TransactionFormState> }) {
  const {
    transactions,
    currency,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    closeForm,
    confirm,
    showToast,
  } = useApp();

  const editing = form.mode === 'edit';
  const existing = editing ? form.transaction : null;
  const defaults = form.mode === 'add' ? form.defaults : undefined;

  const [person, setPerson] = useState(existing?.person ?? defaults?.person ?? '');
  const [direction, setDirection] = useState<Direction>(
    existing?.direction ?? defaults?.direction ?? 'i_owe',
  );
  const [amount, setAmount] = useState(existing ? amountToInput(existing.amountMinor) : '');
  const [date, setDate] = useState(existing?.date ?? todayISO());
  const [note, setNote] = useState(existing?.note ?? '');
  const [status, setStatus] = useState<TransactionStatus>(existing?.status ?? 'pending');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const personRef = useRef<HTMLInputElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  const dateRef = useRef<HTMLInputElement>(null);

  const formId = useId();
  const peopleListId = useId();

  const people = useMemo(() => {
    const names = new Map<string, string>();
    for (const transaction of transactions) names.set(transaction.person, transaction.person);
    return [...names.values()].sort((a, b) => a.localeCompare(b));
  }, [transactions]);

  const parsedAmount = parseAmountToMinor(amount);
  const cleanName = cleanPersonName(person);
  const previewName = cleanName || 'this person';

  function clearError(field: string) {
    setErrors((previous) => {
      if (!previous[field]) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
  }

  function validate(): TransactionInput | null {
    const nextErrors: Record<string, string> = {};

    if (!cleanName) {
      nextErrors.person = "Enter the person's name.";
    } else if (cleanName.length > 80) {
      nextErrors.person = 'Keep the name under 80 characters.';
    }

    if (!amount.trim()) {
      nextErrors.amount = 'Enter an amount.';
    } else if (parsedAmount === null) {
      nextErrors.amount = 'Enter an amount greater than zero, with up to 2 decimals.';
    }

    if (!isValidISODate(date)) {
      nextErrors.date = 'Choose a valid date.';
    }

    setErrors(nextErrors);
    const firstInvalid = nextErrors.person
      ? personRef.current
      : nextErrors.amount
        ? amountRef.current
        : nextErrors.date
          ? dateRef.current
          : null;
    firstInvalid?.focus();

    if (Object.keys(nextErrors).length > 0) return null;
    return {
      person: cleanName,
      direction,
      amountMinor: parsedAmount as number,
      date,
      note,
      status,
    };
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (saving || deleting) return;

    setFormError('');
    const input = validate();
    if (!input) return;

    setSaving(true);
    try {
      if (existing) {
        await updateTransaction(existing.id, input);
        showToast('Changes saved');
      } else {
        await addTransaction(input);
        showToast('Transaction added');
      }
      closeForm();
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "Couldn't save this transaction. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!existing || saving || deleting) return;

    const confirmed = await confirm({
      title: 'Delete this transaction?',
      description: `${existing.person} · ${formatMoney(existing.amountMinor, currency)} on ${existing.date}. This permanently removes it from your history and balances.`,
      confirmLabel: 'Delete',
      tone: 'danger',
    });
    if (!confirmed) return;

    setDeleting(true);
    setFormError('');
    try {
      await deleteTransaction(existing.id);
      closeForm();
      showToast('Transaction deleted', 'info');
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : "Couldn't delete this transaction. Try again.",
      );
      setDeleting(false);
    }
  }

  const fieldClass =
    'h-12 w-full rounded-xl border border-zinc-200 bg-white px-3.5 text-[15px] text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-white/25 dark:focus:ring-white/10';

  return (
    <Modal
      title={editing ? 'Edit transaction' : 'Add transaction'}
      description={
        editing
          ? 'Update the record. Paid records stay in your history.'
          : 'Keep each expense separate — you can edit it later.'
      }
      onClose={closeForm}
      variant="sheet"
      footer={
        <div className="flex items-center gap-2">
          {existing && (
            <button
              type="button"
              onClick={() => void handleDelete()}
              disabled={deleting || saving}
              className="flex h-12 shrink-0 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-rose-600 transition-colors hover:bg-rose-50 disabled:opacity-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
            >
              <Icon name="trash" className="size-[18px]" />
              {deleting ? 'Deleting…' : 'Delete'}
            </button>
          )}
          <button
            type="submit"
            form={formId}
            disabled={saving || deleting}
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 disabled:opacity-60 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            {saving ? (
              'Saving…'
            ) : (
              <>
                <Icon name="check" className="size-[18px]" />
                {editing ? 'Save changes' : 'Add transaction'}
              </>
            )}
          </button>
        </div>
      }
    >
      <form id={formId} onSubmit={handleSubmit} className="space-y-5">
        <fieldset>
          <legend className="mb-2 text-[13px] font-medium text-zinc-600 dark:text-zinc-300">
            Direction
          </legend>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setDirection('i_owe')}
              aria-pressed={direction === 'i_owe'}
              className={[
                'flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-colors',
                direction === 'i_owe'
                  ? 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-400/30 dark:bg-rose-500/10 dark:text-rose-300'
                  : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-white/10 dark:bg-white/[0.03] dark:text-zinc-400 dark:hover:bg-white/[0.06]',
              ].join(' ')}
            >
              <Icon name="arrowUpRight" className="size-[18px]" />
              <span className="text-sm font-semibold">I owe them</span>
            </button>
            <button
              type="button"
              onClick={() => setDirection('they_owe')}
              aria-pressed={direction === 'they_owe'}
              className={[
                'flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-colors',
                direction === 'they_owe'
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-300'
                  : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-white/10 dark:bg-white/[0.03] dark:text-zinc-400 dark:hover:bg-white/[0.06]',
              ].join(' ')}
            >
              <Icon name="arrowDownLeft" className="size-[18px]" />
              <span className="text-sm font-semibold">They owe me</span>
            </button>
          </div>
        </fieldset>

        <div>
          <label
            htmlFor={`${formId}-person`}
            className="mb-1.5 block text-[13px] font-medium text-zinc-600 dark:text-zinc-300"
          >
            Person <span className="text-rose-500">*</span>
          </label>
          <input
            ref={personRef}
            id={`${formId}-person`}
            type="text"
            value={person}
            onChange={(event) => {
              setPerson(event.target.value);
              clearError('person');
            }}
            placeholder="e.g. Sara"
            maxLength={80}
            autoComplete="off"
            list={peopleListId}
            aria-invalid={Boolean(errors.person)}
            aria-describedby={errors.person ? `${formId}-person-error` : undefined}
            className={fieldClass}
          />
          <datalist id={peopleListId}>
            {people.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
          {errors.person && (
            <p
              id={`${formId}-person-error`}
              className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
            >
              {errors.person}
            </p>
          )}
        </div>

        <div>
          <div className="mb-1.5 flex items-baseline justify-between">
            <label
              htmlFor={`${formId}-amount`}
              className="text-[13px] font-medium text-zinc-600 dark:text-zinc-300"
            >
              Amount <span className="text-rose-500">*</span>
            </label>
            <span className="text-[11px] font-semibold tracking-wide text-zinc-500 dark:text-zinc-400">
              {currency}
            </span>
          </div>
          <div
            className={[
              'flex h-14 items-center gap-1 rounded-xl border bg-white px-3.5 transition-colors focus-within:ring-2 dark:bg-white/[0.04]',
              errors.amount
                ? 'border-rose-400 focus-within:ring-rose-500/15 dark:border-rose-400/60'
                : 'border-zinc-200 focus-within:border-zinc-400 focus-within:ring-zinc-900/10 dark:border-white/10 dark:focus-within:border-white/25 dark:focus-within:ring-white/10',
            ].join(' ')}
          >
            <span className="tnum shrink-0 text-lg font-medium text-zinc-500 dark:text-zinc-400">
              {currencySymbol(currency)}
            </span>
            <input
              ref={amountRef}
              id={`${formId}-amount`}
              type="text"
              inputMode="decimal"
              value={amount}
              onChange={(event) => {
                setAmount(event.target.value.replace(/,/g, '').replace(/[^\d.]/g, ''));
                clearError('amount');
              }}
              placeholder="0.00"
              autoComplete="off"
              aria-invalid={Boolean(errors.amount)}
              aria-describedby={errors.amount ? `${formId}-amount-error` : `${formId}-amount-hint`}
              className="tnum h-full min-w-0 flex-1 bg-transparent text-xl font-semibold tracking-tight text-zinc-900 placeholder:text-zinc-300 focus:outline-none dark:text-white dark:placeholder:text-zinc-600"
            />
          </div>
          {errors.amount ? (
            <p
              id={`${formId}-amount-error`}
              className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
            >
              {errors.amount}
            </p>
          ) : parsedAmount ? (
            <p
              id={`${formId}-amount-hint`}
              className={[
                'mt-1.5 text-xs font-medium',
                direction === 'i_owe'
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-emerald-600 dark:text-emerald-400',
              ].join(' ')}
            >
              {direction === 'i_owe'
                ? `You owe ${previewName} ${formatMoney(parsedAmount, currency)}`
                : `${previewName} owes you ${formatMoney(parsedAmount, currency)}`}
            </p>
          ) : (
            <p id={`${formId}-amount-hint`} className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
              Enter a positive amount in {currency}.
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2">
          <div>
            <label
              htmlFor={`${formId}-date`}
              className="mb-1.5 block text-[13px] font-medium text-zinc-600 dark:text-zinc-300"
            >
              Date <span className="text-rose-500">*</span>
            </label>
            <input
              ref={dateRef}
              id={`${formId}-date`}
              type="date"
              value={date}
              onChange={(event) => {
                setDate(event.target.value);
                clearError('date');
              }}
              min="1900-01-01"
              max="2200-12-31"
              aria-invalid={Boolean(errors.date)}
              aria-describedby={errors.date ? `${formId}-date-error` : undefined}
              className={`${fieldClass} px-3 [color-scheme:light] dark:[color-scheme:dark]`}
            />
            {errors.date && (
              <p
                id={`${formId}-date-error`}
                className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
              >
                {errors.date}
              </p>
            )}
          </div>

          <div>
            <span className="mb-1.5 block text-[13px] font-medium text-zinc-600 dark:text-zinc-300">
              Status
            </span>
            <div className="grid h-12 grid-cols-2 gap-1 rounded-xl bg-zinc-100 p-1 dark:bg-white/[0.06]">
              <button
                type="button"
                onClick={() => setStatus('pending')}
                aria-pressed={status === 'pending'}
                className={[
                  'flex items-center justify-center gap-1 rounded-lg text-xs font-semibold transition-colors',
                  status === 'pending'
                    ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-700 dark:text-white'
                    : 'text-zinc-500 dark:text-zinc-400',
                ].join(' ')}
              >
                Pending
              </button>
              <button
                type="button"
                onClick={() => setStatus('paid')}
                aria-pressed={status === 'paid'}
                className={[
                  'flex items-center justify-center gap-1 rounded-lg text-xs font-semibold transition-colors',
                  status === 'paid'
                    ? 'bg-white text-emerald-700 shadow-sm dark:bg-zinc-700 dark:text-emerald-300'
                    : 'text-zinc-500 dark:text-zinc-400',
                ].join(' ')}
              >
                <Icon name="check" className="size-3.5" />
                Paid
              </button>
            </div>
          </div>
        </div>

        <div>
          <label
            htmlFor={`${formId}-note`}
            className="mb-1.5 block text-[13px] font-medium text-zinc-600 dark:text-zinc-300"
          >
            Note <span className="font-normal text-zinc-500 dark:text-zinc-400">(optional)</span>
          </label>
          <input
            id={`${formId}-note`}
            type="text"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="What was it for?"
            maxLength={500}
            autoComplete="off"
            className={fieldClass}
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {NOTE_SUGGESTIONS.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => setNote((previous) => (previous === suggestion ? '' : suggestion))}
                className={[
                  'rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ring-inset transition-colors',
                  note === suggestion
                    ? 'bg-zinc-900 text-white ring-zinc-900 dark:bg-white dark:text-zinc-900 dark:ring-white'
                    : 'bg-white text-zinc-500 ring-zinc-200 hover:bg-zinc-50 dark:bg-white/[0.03] dark:text-zinc-400 dark:ring-white/10 dark:hover:bg-white/[0.07]',
                ].join(' ')}
              >
                {suggestion}
              </button>
            ))}
          </div>
        </div>

        {status === 'paid' && (
          <p className="flex items-start gap-2 rounded-xl bg-emerald-50 px-3 py-2.5 text-xs leading-relaxed text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300">
            <Icon name="info" className="mt-0.5 size-3.5 shrink-0" />
            Paid transactions stay in your history but no longer count toward outstanding balances.
          </p>
        )}

        {formError && (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-xl bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-700 dark:bg-rose-500/10 dark:text-rose-300"
          >
            <Icon name="alertTriangle" className="mt-0.5 size-3.5 shrink-0" />
            {formError}
          </p>
        )}
      </form>
    </Modal>
  );
}
