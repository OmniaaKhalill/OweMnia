import type { IconName } from '../components/Icon';
import { Icon } from '../components/Icon';

interface ModulePlaceholderProps {
  icon: IconName;
  title: string;
  subtitle: string;
  description: string;
  bullets: string[];
  back?: { href: string; label: string };
}

/**
 * Temporary screen used while the v2 modules are built phase by phase.
 * It keeps routing, navigation and the design system testable without
 * pretending the module is finished.
 */
export function ModulePlaceholder({
  icon,
  title,
  subtitle,
  description,
  bullets,
  back,
}: ModulePlaceholderProps) {
  return (
    <div>
      {back && (
        <a
          href={back.href}
          className="-ml-1 inline-flex h-9 items-center gap-1 rounded-lg px-1 text-sm font-semibold text-zinc-500 transition-colors hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
        >
          <Icon name="arrowLeft" className="size-4" />
          {back.label}
        </a>
      )}

      <div className={back ? 'mt-3' : ''}>
        <div className="flex items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">{subtitle}</p>
          </div>
          <span className="shrink-0 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
            In development
          </span>
        </div>
      </div>

      <section className="app-card mt-4 p-5">
        <span className="flex size-11 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-600 dark:bg-white/[0.06] dark:text-zinc-300">
          <Icon name={icon} className="size-5" />
        </span>
        <h2 className="mt-4 text-base font-semibold tracking-tight">Data foundation ready</h2>
        <p className="mt-1.5 text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">
          {description}
        </p>

        <ul className="mt-4 space-y-2">
          {bullets.map((bullet) => (
            <li
              key={bullet}
              className="flex items-start gap-2 text-sm text-zinc-600 dark:text-zinc-300"
            >
              <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-emerald-500" />
              {bullet}
            </li>
          ))}
        </ul>

        <p className="mt-5 border-t border-black/[0.06] pt-4 text-[11px] leading-relaxed text-zinc-500 dark:border-white/[0.08] dark:text-zinc-400">
          Existing OweMnia records are untouched. This screen is replaced by the full module in
          the next build phase.
        </p>
      </section>
    </div>
  );
}
