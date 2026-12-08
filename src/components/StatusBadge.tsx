import type { TransactionStatus } from '../types';
import { Icon } from './Icon';

export function StatusBadge({ status }: { status: TransactionStatus }) {
  const paid = status === 'paid';
  return (
    <span
      className={[
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset',
        paid
          ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/15 dark:bg-emerald-500/10 dark:text-emerald-400 dark:ring-emerald-400/20'
          : 'bg-amber-50 text-amber-700 ring-amber-600/15 dark:bg-amber-500/10 dark:text-amber-400 dark:ring-amber-400/20',
      ].join(' ')}
    >
      {paid && <Icon name="check" className="size-3" />}
      {paid ? 'Paid' : 'Pending'}
    </span>
  );
}
