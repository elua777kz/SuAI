import type { KeyboardEvent, ReactNode } from "react";
import { cx } from "../../lib/cx";

/** Segmented control (date ranges, view toggles). Implemented as a radio group. */
export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  label,
  size = "sm",
}: {
  value: T;
  options: { value: T; label: ReactNode }[];
  onChange: (v: T) => void;
  label: string;
  size?: "sm" | "xs";
}) {
  // WAI-ARIA radio group: one tab stop, arrow keys move the selection.
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const dir = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    const i = options.findIndex((o) => o.value === value);
    const next = (i + dir + options.length) % options.length;
    onChange(options[next].value);
    (e.currentTarget.children[next] as HTMLElement | undefined)?.focus();
  };
  return (
    <div role="radiogroup" aria-label={label} onKeyDown={onKey} className="inline-flex max-w-full shrink-0 overflow-x-auto rounded-md border border-border bg-bg-1 p-0.5">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={cx(
              "num shrink-0 whitespace-nowrap rounded-sm transition-colors duration-[var(--duration-fast)]",
              size === "sm" ? "min-h-7 px-2.5 text-xs" : "min-h-6 px-2 text-[11px]",
              active ? "bg-surface-2 text-text-1 shadow-[inset_0_0_0_1px_var(--color-border-strong)]" : "text-text-3 hover:text-text-1",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Select<T extends string | number>({
  value,
  options,
  onChange,
  label,
  className,
  hideLabel = true,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
  className?: string;
  hideLabel?: boolean;
}) {
  return (
    <label className={cx("relative inline-flex min-w-0 items-center gap-2", className)}>
      <span className={hideLabel ? "sr-only" : "tlabel"}>{label}</span>
      <select
        value={String(value)}
        onChange={(e) => {
          const raw = e.target.value;
          const match = options.find((o) => String(o.value) === raw);
          if (match) onChange(match.value);
        }}
        className="min-h-8 w-full min-w-0 appearance-none truncate rounded-md border border-border bg-bg-1 py-1 pl-2.5 pr-7 text-sm text-text-1 hover:border-border-strong"
      >
        {options.map((o) => (
          <option key={String(o.value)} value={String(o.value)}>
            {o.label}
          </option>
        ))}
      </select>
      <svg aria-hidden className="pointer-events-none absolute right-2 text-text-3" width="10" height="10" viewBox="0 0 10 10">
        <path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    </label>
  );
}

export function FilterRow({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("flex flex-wrap items-center gap-2", className)}>{children}</div>;
}

export function PageHeader({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        <h1 className="text-[22px] font-semibold leading-8 tracking-[-0.01em] md:text-page">{title}</h1>
        {sub && <p className="mt-0.5 text-sm text-text-3">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}
