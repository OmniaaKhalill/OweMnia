import type { ConfirmOptions } from '../state/AppProvider';
import { Icon } from './Icon';
import { Modal } from './Modal';

interface ConfirmDialogProps {
  request: ConfirmOptions | null;
  onResolve: (value: boolean) => void;
}

export function ConfirmDialog({ request, onResolve }: ConfirmDialogProps) {
  if (!request) return null;

  const danger = request.tone === 'danger';

  return (
    <Modal
      title={request.title}
      description={request.description}
      onClose={() => onResolve(false)}
      showClose={false}
    >
      <div className="flex flex-col gap-4 pt-1 pb-1">
        <div
          className={[
            'flex size-11 items-center justify-center rounded-full',
            danger
              ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400'
              : 'bg-zinc-100 text-zinc-700 dark:bg-white/10 dark:text-zinc-200',
          ].join(' ')}
        >
          <Icon name={danger ? 'alertTriangle' : 'info'} className="size-5" />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onResolve(false)}
            className="h-11 rounded-xl border border-zinc-200 bg-white text-sm font-semibold text-zinc-700 transition-colors hover:bg-zinc-50 active:scale-[0.99] dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/10"
          >
            {request.cancelLabel ?? 'Cancel'}
          </button>
          <button
            type="button"
            autoFocus
            onClick={() => onResolve(true)}
            className={[
              'h-11 rounded-xl text-sm font-semibold text-white transition-colors active:scale-[0.99]',
              danger
                ? 'bg-rose-600 hover:bg-rose-500'
                : 'bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200',
            ].join(' ')}
          >
            {request.confirmLabel ?? 'Confirm'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
