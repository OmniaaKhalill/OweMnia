import { useMemo, useState } from 'react';
import type { CardStatement, CreditCard } from '../types';
import { useApp } from '../state/AppProvider';
import { formatDate, formatMonth, todayISO } from '../lib/dates';
import { formatMoney } from '../lib/money';
import {
  isStatementOverdue,
  latestStatement,
  missingStatementMonths,
  totalUnpaidBalance,
  unpaidStatementsByDueDate,
} from '../lib/creditCards';
import { CardSheet, type CardSheetState } from '../components/CardSheet';
import { EmptyState } from '../components/EmptyState';
import { Icon } from '../components/Icon';

export function CardsView() {
  const { creditCards, cardStatements, currency } = useApp();
  const [sheet, setSheet] = useState<CardSheetState | null>(null);
  const today = todayISO();

  const stats = useMemo(() => {
    const unpaid = totalUnpaidBalance(cardStatements);
    const overdueStatements = cardStatements.filter((statement) =>
      isStatementOverdue(statement, today),
    );
    const overdueMinor = overdueStatements.reduce(
      (sum, statement) => sum + statement.closingBalanceMinor,
      0,
    );
    const nextDue = unpaidStatementsByDueDate(cardStatements)[0] ?? null;
    const missingCount = creditCards.reduce(
      (sum, card) =>
        sum +
        missingStatementMonths({
          card,
          statements: cardStatements.filter((statement) => statement.cardId === card.id),
          todayISO: today,
        }).length,
      0,
    );

    return {
      unpaid,
      overdueMinor,
      overdueCount: overdueStatements.length,
      nextDue,
      missingCount,
    };
  }, [cardStatements, creditCards, today]);

  const sortedCards = useMemo(
    () => [...creditCards].sort((a, b) => a.name.localeCompare(b.name)),
    [creditCards],
  );

  return (
    <div>
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Cards</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Monthly closing balances, entered by hand.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setSheet({ mode: 'add' })}
          className="hidden h-10 shrink-0 items-center gap-1.5 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white hover:bg-zinc-800 sm:inline-flex dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          <Icon name="plus" className="size-4" />
          Add card
        </button>
      </div>

      {creditCards.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon="creditCard"
            title="No cards tracked yet"
            description="Add a card, then enter one closing balance per month. OweMnia never guesses a statement or records purchases."
            action={
              <button
                type="button"
                onClick={() => setSheet({ mode: 'add' })}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                <Icon name="plus" className="size-4" />
                Add card
              </button>
            }
          />
        </div>
      ) : (
        <>
          <section className="mt-4 grid grid-cols-2 gap-3" aria-label="Card summary">
            <div className="app-card p-3.5">
              <p className="text-[10px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
                Unpaid balances
              </p>
              <p className="tnum mt-1 text-base font-semibold break-words">
                {formatMoney(stats.unpaid, currency)}
              </p>
              <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                Across all cards
              </p>
            </div>
            <div
              className={[
                'app-card p-3.5',
                stats.overdueCount > 0 ? 'ring-1 ring-rose-200 dark:ring-rose-500/20' : '',
              ].join(' ')}
            >
              <p className="text-[10px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
                Overdue
              </p>
              <p
                className={[
                  'tnum mt-1 text-base font-semibold break-words',
                  stats.overdueCount > 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-zinc-900 dark:text-zinc-100',
                ].join(' ')}
              >
                {formatMoney(stats.overdueMinor, currency)}
              </p>
              <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                {stats.overdueCount === 0
                  ? 'Nothing past due'
                  : `${stats.overdueCount} ${stats.overdueCount === 1 ? 'statement' : 'statements'}`}
              </p>
            </div>
          </section>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-zinc-50 px-3.5 py-2.5 dark:bg-white/[0.03]">
              <p className="text-[10px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
                Next due
              </p>
              <p className="mt-0.5 text-[11px] font-semibold">
                {stats.nextDue ? formatDate(stats.nextDue.dueDate) : 'Nothing unpaid'}
              </p>
            </div>
            <div className="rounded-xl bg-zinc-50 px-3.5 py-2.5 dark:bg-white/[0.03]">
              <p className="text-[10px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
                Missing months
              </p>
              <p
                className={[
                  'mt-0.5 text-[11px] font-semibold',
                  stats.missingCount > 0
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-zinc-900 dark:text-zinc-100',
                ].join(' ')}
              >
                {stats.missingCount === 0
                  ? 'All up to date'
                  : `${stats.missingCount} to add`}
              </p>
            </div>
          </div>

          <section className="mt-5" aria-labelledby="card-list-heading">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="card-list-heading" className="text-sm font-semibold">
                Your cards
              </h2>
              <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
                {creditCards.length}
              </span>
            </div>

            <div className="mt-2 space-y-2.5">
              {sortedCards.map((card) => (
                <CardRow
                  key={card.id}
                  card={card}
                  statements={cardStatements.filter(
                    (statement) => statement.cardId === card.id,
                  )}
                  currency={currency}
                  today={today}
                />
              ))}
            </div>
          </section>
        </>
      )}

      <button
        type="button"
        onClick={() => setSheet({ mode: 'add' })}
        aria-label="Add card"
        className="fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 flex size-14 items-center justify-center rounded-full bg-zinc-900 text-white shadow-lg shadow-black/20 transition-colors hover:bg-zinc-800 md:hidden dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
      >
        <Icon name="plus" className="size-6" />
      </button>

      {sheet && <CardSheet state={sheet} onClose={() => setSheet(null)} />}
    </div>
  );
}

function CardRow({
  card,
  statements,
  currency,
  today,
}: {
  card: CreditCard;
  statements: CardStatement[];
  currency: string;
  today: string;
}) {
  const latest = latestStatement(statements);
  const unpaid = totalUnpaidBalance(statements);
  const nextDue = unpaidStatementsByDueDate(statements)[0] ?? null;
  const overdueCount = statements.filter((statement) =>
    isStatementOverdue(statement, today),
  ).length;
  const missing = missingStatementMonths({ card, statements, todayISO: today }).length;

  return (
    <a
      href={`#/cards/${encodeURIComponent(card.id)}`}
      className="app-card block p-4 transition-colors hover:bg-black/[0.015] dark:hover:bg-white/[0.02]"
    >
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300">
          <Icon name="creditCard" className="size-5" />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <p className="truncate text-sm font-semibold">{card.name}</p>
            {overdueCount > 0 && (
              <span className="shrink-0 rounded-full bg-rose-50 px-1.5 py-0.5 text-[9px] font-semibold text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                Overdue
              </span>
            )}
            {overdueCount === 0 && missing > 0 && (
              <span className="shrink-0 rounded-full bg-amber-50 px-1.5 py-0.5 text-[9px] font-semibold text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
                {missing} missing
              </span>
            )}
          </div>
          <p className="mt-0.5 truncate text-[11px] text-zinc-500 dark:text-zinc-400">
            {card.bank ? `${card.bank} · ` : ''}Closes day {card.closingDay}
          </p>
          <p className="mt-1 truncate text-[11px] font-medium text-zinc-600 dark:text-zinc-300">
            {latest
              ? `${formatMonth(latest.statementMonth, 'short')} close ${formatMoney(latest.closingBalanceMinor, currency)}`
              : 'No closing balance yet'}
            {nextDue ? ` · due ${formatDate(nextDue.dueDate)}` : ''}
          </p>
        </div>

        <div className="shrink-0 text-right">
          <p className="text-[10px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
            Unpaid
          </p>
          <p
            className={[
              'tnum mt-0.5 text-sm font-semibold',
              unpaid > 0 ? 'text-amber-600 dark:text-amber-400' : '',
            ].join(' ')}
          >
            {formatMoney(unpaid, currency)}
          </p>
        </div>
        <Icon
          name="chevronRight"
          className="mt-2 size-4 shrink-0 text-zinc-300 dark:text-zinc-600"
        />
      </div>
    </a>
  );
}
