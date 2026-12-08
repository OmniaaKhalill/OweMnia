import type { MonthSeriesPoint } from '../lib/finance';
import { formatMonth } from '../lib/dates';
import { formatMoney } from '../lib/money';

const WIDTH = 300;
const HEIGHT = 104;
const TOP = 8;
const BASELINE = 82;
const PLOT = BASELINE - TOP;

/**
 * Minimal grouped bar chart. No chart library: a single SVG with <title>
 * tooltips and a readable text summary for screen readers.
 */
export function MonthBars({
  points,
  currency,
}: {
  points: MonthSeriesPoint[];
  currency: string;
}) {
  const max = Math.max(1, ...points.flatMap((point) => [point.incomeMinor, point.expenseMinor]));
  const groupWidth = WIDTH / Math.max(1, points.length);
  const barWidth = Math.min(11, groupWidth * 0.24);
  const gap = Math.max(2, groupWidth * 0.05);

  const summary = points
    .map(
      (point) =>
        `${formatMonth(point.month, 'short')}: income ${formatMoney(
          point.incomeMinor,
          currency,
        )}, expenses ${formatMoney(point.expenseMinor, currency)}`,
    )
    .join('. ');

  return (
    <figure>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="h-auto w-full"
        role="img"
        aria-label={`Income and expenses. ${summary}.`}
      >
        {[0.25, 0.5, 0.75, 1].map((ratio) => {
          const y = BASELINE - PLOT * ratio;
          return (
            <line
              key={ratio}
              x1={0}
              x2={WIDTH}
              y1={y}
              y2={y}
              className="stroke-black/[0.06] dark:stroke-white/[0.08]"
              strokeWidth={1}
              strokeDasharray="2 4"
            />
          );
        })}

        {points.map((point, index) => {
          const center = groupWidth * (index + 0.5);
          const incomeHeight = (point.incomeMinor / max) * PLOT;
          const expenseHeight = (point.expenseMinor / max) * PLOT;
          const incomeX = center - gap / 2 - barWidth;
          const expenseX = center + gap / 2;

          return (
            <g key={point.month}>
              <rect
                x={incomeX}
                y={BASELINE - incomeHeight}
                width={barWidth}
                height={incomeHeight}
                rx={2}
                className="fill-emerald-500 dark:fill-emerald-400"
              >
                <title>
                  {`${formatMonth(point.month, 'short')} income: ${formatMoney(
                    point.incomeMinor,
                    currency,
                  )}`}
                </title>
              </rect>
              <rect
                x={expenseX}
                y={BASELINE - expenseHeight}
                width={barWidth}
                height={expenseHeight}
                rx={2}
                className="fill-rose-400 dark:fill-rose-400/90"
              >
                <title>
                  {`${formatMonth(point.month, 'short')} expenses: ${formatMoney(
                    point.expenseMinor,
                    currency,
                  )}`}
                </title>
              </rect>
            </g>
          );
        })}

        <line
          x1={0}
          x2={WIDTH}
          y1={BASELINE + 0.5}
          y2={BASELINE + 0.5}
          className="stroke-black/15 dark:stroke-white/20"
          strokeWidth={1}
        />
      </svg>

      <div className="mt-1 flex" aria-hidden="true">
        {points.map((point) => (
          <span
            key={point.month}
            className="flex-1 text-center text-[10px] font-semibold text-zinc-400 dark:text-zinc-500"
          >
            {formatMonth(point.month, 'short').split(' ')[0]}
          </span>
        ))}
      </div>

      <figcaption className="sr-only">
        Monthly income and expenses. {summary}.
      </figcaption>
    </figure>
  );
}

export function MonthBarsLegend() {
  return (
    <div className="flex items-center gap-3 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
      <span className="inline-flex items-center gap-1.5">
        <span className="size-2 rounded-sm bg-emerald-500 dark:bg-emerald-400" />
        Income
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="size-2 rounded-sm bg-rose-400" />
        Expenses
      </span>
    </div>
  );
}
