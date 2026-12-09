import { useMemo, useState } from 'react';
import type { CardStatement } from '../types';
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
import { CardVault } from '../components/CardVault';
import { StatementSheet } from '../components/StatementSheet';
import { EmptyState } from '../components/EmptyState';
import { Icon } from '../components/Icon';

export function CardDetailView({ cardId }: { cardId: string }) {
  const {
    creditCards,
    cardStatements,
    currency,
    setCardStatementPaid,
    showToast,
  } = useApp();

  const [cardSheet, setCardSheet] = useState<CardSheetState | null>(null);
  const [statementSheet, setStatementSheet] = useState<{
    statement?: CardStatement;
    initialMonth?: string;
  } | null>(null);

  const today = todayISO();
  const card = creditCards.find((item) => item.id === cardId);

  const statements = useMemo(
    () =>
      cardStatements
        .filter((statement) => statement.cardId === cardId)
        .sort((a, b) => b.statementMonth.localeCompare(a.statementMonth)),
    [cardStatements, cardId],
  );

  const missingMonths = useMemo(
    () => (card ? missingStatementMonths({ card, statements, todayISO: today }) : []),
    [card, statements, today],
  );

  const stats = useMemo(() => {
    const unpaid = totalUnpaidBalance(statements);
    const latest = latestStatement(statements);
    const nextDue = unpaidStatementsByDueDate(statements)[0] ?? null;
    const overdueCount = statements.filter((statement) =>
      isStatementOverdue(statement, today),
    ).length;
    return { unpaid, latest, nextDue, overdueCount };
  }, [statements, today]);

  async function togglePaid(statement: CardStatement) {
    const nextPaid = statement.status !== 'paid';
    try {
      await setCardStatementPaid(statement.id, nextPaid);
      showToast(nextPaid ? 'Marked as paid' : 'Marked as not paid');
    } catch {
      showToast("Couldn't update that statement.", 'error');
    }
  }

  if (!card) {
    return (
      <div>
        <a
          href="#/cards"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
        >
          <Icon name="arrowLeft" className="size-4" />
          All cards
        </a>
        <div className="mt-6">
          <EmptyState
            icon="creditCard"
            title="Card not found"
            description="It may have been deleted. Your other records are safe."
            action={
              <a
                href="#/cards"
                className="inline-flex h-10 items-center rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white dark:bg-white dark:text-zinc-900"
              >
                Back to cards
              </a>
            }
          />
        </div>
      </div>
    );
  }

  return (
    <div>
      <a
        href="#/cards"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
      >
        <Icon name="arrowLeft" className="size-4" />
        All cards
      </a>

      <div className="mt-3 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-semibold tracking-tight">{card.name}</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            {card.bank ? `${card.bank} · ` : ''}closes on day {card.closingDay}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCardSheet({ mode: 'edit', card })}
          className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/10"
        >
          <Icon name="edit" className="size-4" />
          Edit
        </button>
      </div>

      <section className="app-card mt-4 p-4" aria-label="Card summary">
        <div className="grid grid-cols-3 gap-2 text-center">
          <div>
            <p className="text-[10px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
              Unpaid
            </p>
            <p
              className={[
                'tnum mt-1 text-xs font-semibold',
                stats.unpaid > 0 ? 'text-amber-600 dark:text-amber-400' : '',
              ].join(' ')}
            >
              {formatMoney(stats.unpaid, currency)}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
              Latest close
            </p>
            <p className="tnum mt-1 text-xs font-semibold">
              {stats.latest
                ? formatMoney(stats.latest.closingBalanceMinor, currency)
                : '—'}
            </p>
            <p className="mt-0.5 text-[10px] text-zinc-400 dark:text-zinc-500">
              {stats.latest ? formatMonth(stats.latest.statementMonth, 'short') : ''}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
              Next due
            </p>
            <p className="mt-1 text-xs font-semibold">
              {stats.nextDue ? formatDate(stats.nextDue.dueDate) : '—'}
            </p>
            {stats.overdueCount > 0 && (
              <p className="mt-0.5 text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                {stats.overdueCount} overdue
              </p>
            )}
          </div>
        </div>
      </section>

      <CardVault card={card} />

      {missingMonths.length > 0 && (
        <section
          className="app-card mt-3 border-amber-200/60 p-4 dark:border-amber-500/20"
          aria-labelledby="missing-months-heading"
        >
          <h2 id="missing-months-heading" className="text-sm font-semibold">
            Missing closing balances
          </h2>
          <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
            These months have no balance yet. OweMnia never creates them for you.
          </p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {missingMonths.map((month) => (
              <button
                key={month}
                type="button"
                onClick={() => setStatementSheet({ initialMonth: month })}
                className="inline-flex h-8 items-center gap-1 rounded-full bg-amber-50 px-2.5 text-[11px] font-semibold text-amber-700 transition-colors hover:bg-amber-100 dark:bg-amber-500/10 dark:text-amber-300 dark:hover:bg-amber-500/20"
              >
                <Icon name="plus" className="size-3" />
                {formatMonth(month, 'short')}
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="mt-5" aria-labelledby="statements-heading">
        <div className="flex items-center justify-between gap-3">
          <h2 id="statements-heading" className="text-sm font-semibold">
            Statements
          </h2>
          <button
            type="button"
            onClick={() => setStatementSheet({ initialMonth: missingMonths[0] })}
            className="inline-flex h-8 items-center gap-1 rounded-lg bg-zinc-900 px-2.5 text-[11px] font-semibold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            <Icon name="plus" className="size-3.5" />
            Add balance
          </button>
        </div>

        {statements.length === 0 ? (
          <p className="app-card mt-2 px-4 py-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
            No closing balances yet. Add the figure printed on your statement.
          </p>
        ) : (
          <div className="mt-2 space-y-2.5">
            {statements.map((statement) => {
              const paid = statement.status === 'paid';
              const overdue = isStatementOverdue(statement, today);
              return (
                <article key={statement.id} className="app-card p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">
                        {formatMonth(statement.statementMonth)}
                      </p>
                      <p className="tnum mt-0.5 text-base font-semibold">
                        {formatMoney(statement.closingBalanceMinor, currency)}
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={paid}
                      aria-label={
                        paid
                          ? `Mark ${formatMonth(statement.statementMonth)} as not paid`
                          : `Mark ${formatMonth(statement.statementMonth)} as paid`
                      }
                      onClick={() => void togglePaid(statement)}
                      className={[
                        'inline-flex h-7 shrink-0 items-center gap-1 rounded-full px-2.5 text-[10px] font-semibold transition-colors',
                        paid
                          ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-300 dark:hover:bg-emerald-500/20'
                          : 'bg-amber-50 text-amber-700 hover:bg-amber-100 dark:bg-amber-500/10 dark:text-amber-300 dark:hover:bg-amber-500/20',
                      ].join(' ')}
                    >
                      {paid && <Icon name="check" className="size-2.5" />}
                      {paid ? 'Paid' : 'Not paid'}
                    </button>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                    <span className="inline-flex items-center gap-1">
                      <Icon name="calendar" className="size-3" />
                      Issued {formatDate(statement.issueDate)}
                    </span>
                    <span
                      className={[
                        'inline-flex items-center gap-1',
                        overdue ? 'font-semibold text-rose-600 dark:text-rose-400' : '',
                      ].join(' ')}
                    >
                      <Icon name="clock" className="size-3" />
                      Due {formatDate(statement.dueDate)}
                    </span>
                    {overdue && <span className="font-semibold">Overdue</span>}
                  </div>

                  {statement.note && (
                    <p className="mt-2 text-[11px] leading-relaxed whitespace-pre-wrap text-zinc-500 dark:text-zinc-400">
                      {statement.note}
                    </p>
                  )}

                  <div className="mt-2.5 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setStatementSheet({ statement })}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/10"
                    >
                      <Icon name="edit" className="size-3.5" />
                      Edit balance
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {statementSheet && (
        <StatementSheet
          card={card}
          statement={statementSheet.statement}
          initialMonth={statementSheet.initialMonth}
          onClose={() => setStatementSheet(null)}
        />
      )}

      {cardSheet && <CardSheet state={cardSheet} onClose={() => setCardSheet(null)} />}
    </div>
  );
}
