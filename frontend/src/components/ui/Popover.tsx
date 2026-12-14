import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { cx } from "../../lib/cx";

/** Button + anchored panel. Closes on outside click and Escape; focus returns to trigger. */
export function Popover({
  trigger,
  label,
  children,
  align = "right",
  panelClassName,
  buttonClassName,
}: {
  trigger: ReactNode;
  label: string;
  children: (close: () => void) => ReactNode;
  align?: "left" | "right";
  panelClassName?: string;
  buttonClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        btn.current?.focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button
        ref={btn}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className={cx("flex min-h-8 items-center gap-1.5 rounded-md px-2 text-text-2 transition-colors duration-[var(--duration-fast)] hover:bg-surface-2 hover:text-text-1", open && "bg-surface-2 text-text-1", buttonClassName)}
      >
        {trigger}
      </button>
      {open && (
        <div
          id={id}
          role="dialog"
          aria-label={label}
          className={cx(
            "absolute top-10 z-40 w-[min(340px,calc(100vw-24px))] rounded-[var(--radius-card)] border border-border-strong bg-surface-2 shadow-[0_12px_32px_rgb(0_0_0/0.55)]",
            align === "right" ? "right-0" : "left-0",
            panelClassName,
          )}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}
