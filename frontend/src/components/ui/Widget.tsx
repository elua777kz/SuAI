import { ChevronDown, ChevronUp, EyeOff, MoreHorizontal } from "lucide-react";
import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { cx } from "../../lib/cx";
import { TEXT, type Tone } from "../../lib/tone";

export type Span = 3 | 4 | 5 | 6 | 7 | 8 | 12;
/* Phones: 2 columns (compact metric cards pair up, everything else is full width).
 * Tablets: 6 columns. Desktop (≥1280px): the 12-column Bento grid. */
const SPAN: Record<Span, string> = {
  3: "col-span-1 md:col-span-3 xl:col-span-3",
  4: "col-span-2 md:col-span-3 xl:col-span-4",
  5: "col-span-2 md:col-span-6 xl:col-span-5",
  6: "col-span-2 md:col-span-6 xl:col-span-6",
  7: "col-span-2 md:col-span-6 xl:col-span-7",
  8: "col-span-2 md:col-span-6 xl:col-span-8",
  12: "col-span-2 md:col-span-6 xl:col-span-12",
};

/** 12-column Bento grid (6 columns on tablets, 1 column on phones). */
export function BentoGrid({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("grid grid-flow-row-dense grid-cols-2 gap-2.5 sm:gap-3 md:grid-cols-6 xl:grid-cols-12 xl:gap-4", className)}>{children}</div>;
}

export type MenuItem = { label: string; onSelect: () => void; disabled?: boolean };

export function ContextMenu({ items, label }: { items: MenuItem[]; label: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="grid size-7 place-items-center rounded-sm text-text-3 transition-colors duration-[var(--duration-fast)] hover:bg-surface-2 hover:text-text-1"
      >
        <MoreHorizontal size={15} strokeWidth={1.5} />
      </button>
      {open && (
        <div id={id} role="menu" className="absolute right-0 top-8 z-30 min-w-44 rounded-md border border-border bg-surface-2 p-1 shadow-[0_8px_24px_rgb(0_0_0/0.45)]">
          {items.map((it) => (
            <button
              key={it.label}
              role="menuitem"
              type="button"
              disabled={it.disabled}
              onClick={() => {
                setOpen(false);
                it.onSelect();
              }}
              className="block w-full rounded-sm px-2.5 py-1.5 text-left text-sm text-text-2 hover:bg-border hover:text-text-1 disabled:opacity-40"
            >
              {it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Present when the dashboard is in "customize" mode: adds reorder/hide controls to a widget. */
export type SlotControls = { onUp?: () => void; onDown?: () => void; onHide: () => void; labels: { up: string; down: string; hide: string } };
export const SlotCtx = createContext<SlotControls | null>(null);

function SlotButtons({ c }: { c: SlotControls }) {
  const btn = "grid size-7 place-items-center rounded-sm border border-border text-text-2 hover:border-border-strong hover:text-text-1 disabled:opacity-30";
  return (
    <div className="flex items-center gap-1">
      <button type="button" className={btn} onClick={c.onUp} disabled={!c.onUp} aria-label={c.labels.up} title={c.labels.up}>
        <ChevronUp size={14} />
      </button>
      <button type="button" className={btn} onClick={c.onDown} disabled={!c.onDown} aria-label={c.labels.down} title={c.labels.down}>
        <ChevronDown size={14} />
      </button>
      <button type="button" className={btn} onClick={c.onHide} aria-label={c.labels.hide} title={c.labels.hide}>
        <EyeOff size={14} />
      </button>
    </div>
  );
}

/** The standard SuAI card: 1px border, compact technical header, optional menu. */
export function Widget({
  title,
  span = 4,
  meta,
  menu,
  actions,
  children,
  className,
  bodyClassName,
  id,
  as: Tag = "section",
}: {
  title: ReactNode;
  span?: Span;
  meta?: ReactNode;
  menu?: MenuItem[];
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  id?: string;
  as?: "section" | "article" | "div";
}) {
  const hid = useId();
  const slot = useContext(SlotCtx);
  return (
    <Tag
      id={id}
      aria-labelledby={hid}
      className={cx("flex min-w-0 flex-col rounded-[var(--radius-card)] border bg-surface", slot ? "border-dashed border-border-strong" : "border-border", SPAN[span], className)}
    >
      <header className="flex min-h-10 flex-wrap items-center gap-x-2 gap-y-1.5 border-b border-border/70 px-3 py-2 sm:px-3.5">
        <h2 id={hid} className="tlabel min-w-[7rem] flex-1 truncate !text-text-2">
          {title}
        </h2>
        {meta && <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs text-text-3">{meta}</div>}
        {!slot && actions}
        {slot && <SlotButtons c={slot} />}
        {!slot && menu && menu.length > 0 && <ContextMenu items={menu} label={typeof title === "string" ? `${title} — menu` : "Widget menu"} />}
      </header>
      <div className={cx("flex min-h-0 flex-1 flex-col p-3 sm:p-3.5", bodyClassName)}>{children}</div>
    </Tag>
  );
}

/** Large primary value with unit; numbers dominate their labels. */
export function Metric({
  value,
  unit,
  label,
  size = "lg",
  tone,
  className,
}: {
  value: ReactNode;
  unit?: string;
  label?: ReactNode;
  size?: "lg" | "md" | "sm";
  tone?: Tone;
  className?: string;
}) {
  const sz = size === "lg" ? "text-[26px] leading-8 font-medium sm:text-metric" : size === "md" ? "text-metric-sm font-medium" : "text-base";
  const color = tone ? TEXT[tone] : "text-text-1";
  return (
    <div className={cx("min-w-0", className)}>
      {label && <div className="tlabel mb-1 truncate">{label}</div>}
      <div className={cx("num whitespace-nowrap", sz, color)}>
        {value}
        {unit && <span className="unit">{unit}</span>}
      </div>
    </div>
  );
}

/** Label-above-value cell for multi-column stat grids (never truncates the value). */
export function Stat({ k, v, unit, tone }: { k: ReactNode; v: ReactNode; unit?: string; tone?: Tone }) {
  return (
    <div className="min-w-0 border-t border-border/50 pt-1.5">
      <dt className="truncate text-[11px] text-text-3">{k}</dt>
      <dd className={cx("num mt-0.5 text-sm", tone ? TEXT[tone] : "text-text-1")}>
        {v}
        {unit && <span className="ml-1 text-xs text-text-3">{unit}</span>}
      </dd>
    </div>
  );
}

/** Compact key–value row used throughout widgets. */
export function KV({ k, v, unit, tone }: { k: ReactNode; v: ReactNode; unit?: string; tone?: Tone }) {
  return (
    <div className="flex min-w-0 items-baseline justify-between gap-3 border-b border-border/50 py-1.5 last:border-0">
      <dt className="truncate text-xs text-text-3">{k}</dt>
      <dd className={cx("num shrink-0 text-sm", tone ? TEXT[tone] : "text-text-1")}>
        {v}
        {unit && <span className="ml-1 text-xs text-text-3">{unit}</span>}
      </dd>
    </div>
  );
}
