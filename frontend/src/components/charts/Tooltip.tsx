import type { ReactNode } from "react";

/** Chart tooltip, positioned inside the chart's relative container and kept on-screen. */
export function ChartTooltip({ x, y, width, children }: { x: number; y: number; width: number; children: ReactNode }) {
  const tipW = 180;
  const left = x + 12 + tipW > width ? Math.max(0, x - 12 - tipW) : x + 12;
  return (
    <div
      role="presentation"
      className="pointer-events-none absolute z-20 rounded-md border border-border-strong bg-surface-2/95 px-2.5 py-2 text-xs shadow-[0_6px_18px_rgb(0_0_0/0.5)]"
      style={{ left, top: Math.max(0, y - 8), width: tipW }}
    >
      {children}
    </div>
  );
}

export function TipRow({ label, value, color, dashed }: { label: string; value: ReactNode; color?: string; dashed?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-2 py-0.5">
      <span className="flex min-w-0 items-center gap-1.5 text-text-3">
        {color && (
          <svg width="10" height="6" aria-hidden className="shrink-0">
            <line x1="0" x2="10" y1="3" y2="3" stroke={color} strokeWidth="2" strokeDasharray={dashed ? "2 2" : undefined} />
          </svg>
        )}
        <span className="truncate">{label}</span>
      </span>
      <span className="num shrink-0 font-medium text-text-1">{value}</span>
    </div>
  );
}
