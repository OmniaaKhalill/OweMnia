import type { ToastTone } from '../state/AppProvider';
import { Icon } from './Icon';

interface ToastProps {
  message: string;
  tone: ToastTone;
  onDismiss: () => void;
}

export function Toast({ message, tone, onDismiss }: ToastProps) {
  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-[70] flex justify-center px-4 md:bottom-8"
      role="status"
      aria-live="polite"
    >
      <div className="animate-toast pointer-events-auto flex max-w-md items-center gap-2.5 rounded-2xl bg-zinc-900 py-2.5 pr-2 pl-3.5 text-sm font-medium text-white shadow-xl ring-1 ring-white/10 dark:bg-zinc-100 dark:text-zinc-900 dark:ring-black/10">
        <Icon
          name={tone === 'error' ? 'alertTriangle' : tone === 'info' ? 'info' : 'check'}
          className={`size-4 shrink-0 ${tone === 'error' ? 'text-rose-400 dark:text-rose-600' : tone === 'info' ? 'text-sky-400 dark:text-sky-600' : 'text-emerald-400 dark:text-emerald-600'}`}
        />
        <span className="min-w-0 flex-1">{message}</span>
        <button
          type="button"
          onClick={onDismiss}
          className="flex size-7 shrink-0 items-center justify-center rounded-full text-zinc-400 transition-colors hover:bg-white/10 hover:text-white dark:text-zinc-500 dark:hover:bg-black/10 dark:hover:text-zinc-900"
          aria-label="Dismiss notification"
        >
          <Icon name="x" className="size-3.5" />
        </button>
      </div>
    </div>
  );
}
