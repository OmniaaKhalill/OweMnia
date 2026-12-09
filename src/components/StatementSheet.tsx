import { useMemo, useState, type FormEvent } from 'react';
import type { CardStatement, CreditCard } from '../types';
import { useApp } from '../state/AppProvider';
import { formatDate, formatMonth, todayISO } from '../lib/dates';
import {
  latestExpectedStatementMonth,
  statementDueDate,
  statementIssueDate,
} from '../lib/creditCards';
import {
  amountToInput,
  currencySymbol,
  parseAmountToMinorAllowZero,
} from '../lib/money';
import { Modal } from './Modal';
import { Icon } from './Icon';

interface StatementSheetProps {
  card: CreditCard;
  statement?: CardStatement;
  initialMonth?: string;
  onClose: () => void;
}

export function StatementSheet({
  card,
  statement,
  initialMonth,
  onClose,
}: StatementSheetProps) {
  const { cardStatements, addCardStatement, updateCardStatement, deleteCardStatement, confirm, showToast, currency } =
    useApp();

  const fallbackMonth =
    latestExpectedStatementMonth(todayISO(), card.closingDay) || todayISO().slice(0, 7);

  const [month, setMonth] = useState(
    statement?.statementMonth ?? initialMonth ?? fallbackMonth,
  );
  const [amount, setAmount] = useState(
    statement ? amountToInput(statement.closingBalanceMinor) : '',
  );
  const [note, setNote] = useState(statement?.note ?? '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const duplicate = useMemo(
    () =>
      cardStatements.some(
        (item) =>
          item.cardId === card.id &&
          item.statementMonth === month &&
          item.id !== statement?.id,
      ),
    [cardStatements, card.id, month, statement?.id],
  );

  const issueDate = statementIssueDate(month, card.closingDay);
  const dueDate = statementDueDate(month);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (saving || duplicate) return;

    if (!/^\d{4}-\d{2}$/.test(month)) {
      setError('Choose a valid statement month.');
      return;
    }
    const closingBalanceMinor = parseAmountToMinorAllowZero(amount);
    if (closingBalanceMinor === null) {
      setError('Enter a closing balance of zero or more.');
      return;
    }

    setError('');
    setSaving(true);
    try {
      const input = { statementMonth: month, closingBalanceMinor, note };
      if (statement) {
        await updateCardStatement(statement.id, input);
        showToast('Statement updated');
      } else {
        await addCardStatement(card.id, input);
        showToast('Closing balance saved');
      }
      onClose();
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : 'Could not save this statement.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!statement) return;

    const confirmed = await confirm({
      title: `Delete ${formatMonth(statement.statementMonth)}?`,
      description: 'This closing balance is removed. The card itself stays.',
      confirmLabel: 'Delete statement',
      tone: 'danger',
    });
    if (!confirmed) return;

    setSaving(true);
    try {
      await deleteCardStatement(statement.id);
      showToast('Statement deleted', 'info');
      onClose();
    } catch {
      setError('Could not delete this statement.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      title={statement ? 'Edit closing balance' : 'Add closing balance'}
      description={`${formatMonth(month, 'long')} · ${card.name}`}
      onClose={onClose}
      variant="sheet"
      footer={
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="h-11 flex-1 rounded-xl border border-zinc-200 bg-white text-sm font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/10"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="statement-form"
            disabled={saving || duplicate}
            className="h-11 flex-[1.6] rounded-xl bg-zinc-900 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            {saving ? 'Saving…' : statement ? 'Save changes' : 'Save balance'}
          </button>
        </div>
      }
    >
      <form
        id="statement-form"
        onSubmit={(event) => void handleSubmit(event)}
        className="space-y-4 pt-1"
      >
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="statement-month"
              className="text-xs font-semibold text-zinc-600 dark:text-zinc-300"
            >
              Covered month
            </label>
            <input
              id="statement-month"
              type="month"
              value={month}
              onChange={(event) => {
                setMonth(event.target.value);
                setError('');
              }}
              className="mt-1.5 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-900 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:focus:border-white/20 dark:focus:ring-white/10"
            />
          </div>
          <div>
            <label
              htmlFor="statement-amount"
              className="text-xs font-semibold text-zinc-600 dark:text-zinc-300"
            >
              Closing balance
            </label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[11px] font-semibold text-zinc-400 dark:text-zinc-500">
                {currencySymbol(currency)}
              </span>
              <input
                id="statement-amount"
                inputMode="decimal"
                autoComplete="off"
                placeholder="0.00"
                value={amount}
                onChange={(event) => {
                  setAmount(event.target.value);
                  setError('');
                }}
                className="tnum h-11 w-full rounded-xl border border-zinc-200 bg-white pr-3 pl-9 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-white/20 dark:focus:ring-white/10"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 rounded-xl bg-zinc-50 p-3 text-center dark:bg-white/[0.03]">
          <div>
            <p className="text-[10px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
              Issued
            </p>
            <p className="mt-0.5 text-[11px] font-semibold">
              {issueDate ? formatDate(issueDate) : '—'}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
              Payment due
            </p>
            <p className="mt-0.5 text-[11px] font-semibold">
              {dueDate ? formatDate(dueDate) : '—'}
            </p>
          </div>
        </div>

        <div>
          <label
            htmlFor="statement-note"
            className="text-xs font-semibold text-zinc-600 dark:text-zinc-300"
          >
            Note <span className="font-normal text-zinc-400 dark:text-zinc-500">(optional)</span>
          </label>
          <textarea
            id="statement-note"
            rows={2}
            maxLength={500}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Anything you want to remember about this statement."
            className="mt-1.5 w-full resize-none rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-white/20 dark:focus:ring-white/10"
          />
        </div>

        {duplicate && (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-xs font-medium text-amber-700 dark:bg-amber-500/10 dark:text-amber-300"
          >
            <Icon name="alertTriangle" className="mt-0.5 size-3.5 shrink-0" />
            This card already has a closing balance for {formatMonth(month)}. Edit that
            one instead of adding a duplicate.
          </p>
        )}

        {error && (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-xl bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-700 dark:bg-rose-500/10 dark:text-rose-300"
          >
            <Icon name="alertTriangle" className="mt-0.5 size-3.5 shrink-0" />
            {error}
          </p>
        )}

        {statement && (
          <button
            type="button"
            onClick={() => void handleDelete()}
            disabled={saving}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-50 disabled:opacity-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
          >
            <Icon name="trash" className="size-3.5" />
            Delete statement
          </button>
        )}
      </form>
    </Modal>
  );
}
