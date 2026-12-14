import { fmt } from "../../lib/format";

/**
 * Horizontal technical range indicator: a scale with labelled zones and a value marker.
 * Used for soil water (WP → refill → FC) and depletion (0 → RAW → TAW).
 */
export function RangeBar({
  min,
  max,
  zones,
  value,
  valueColor,
  ticks = [],
  unit,
  digits = 1,
  ariaLabel,
  reverse,
}: {
  min: number;
  max: number;
  zones: { from: number; to: number; color: string; label?: string }[];
  value: number | null;
  valueColor: string;
  ticks?: { at: number; label: string }[];
  unit?: string;
  digits?: number;
  ariaLabel: string;
  reverse?: boolean;
}) {
  const pct = (v: number) => {
    const p = ((Math.min(max, Math.max(min, v)) - min) / (max - min || 1)) * 100;
    return reverse ? 100 - p : p;
  };
  return (
    <div role="img" aria-label={ariaLabel} className="w-full">
      <div className="relative h-5">
        <div className="absolute inset-x-0 top-1.5 h-2 overflow-hidden rounded-xs bg-surface-2">
          {zones.map((z, i) => {
            const a = pct(z.from);
            const b = pct(z.to);
            return <div key={i} className="absolute inset-y-0" style={{ left: `${Math.min(a, b)}%`, width: `${Math.abs(b - a)}%`, background: z.color, opacity: 0.28 }} />;
          })}
        </div>
        {ticks.map((t) => (
          <div key={t.label} className="absolute top-0 h-5 w-px bg-text-2/70" style={{ left: `${pct(t.at)}%` }} />
        ))}
        {value !== null && (
          <div className="absolute top-0 -ml-[5px] flex flex-col items-center" style={{ left: `${pct(value)}%` }}>
            <svg width="10" height="20" aria-hidden>
              <path d="M5 20 0 12 0 0 10 0 10 12Z" fill={valueColor} stroke="var(--color-surface)" strokeWidth="1.5" />
            </svg>
          </div>
        )}
      </div>
      <div className="relative mt-1 h-4">
        {ticks.map((t) => {
          const p = pct(t.at);
          return (
            <span key={t.label} className="num absolute -translate-x-1/2 whitespace-nowrap text-[10px] text-text-3" style={{ left: `${Math.min(92, Math.max(8, p))}%` }}>
              {t.label} {fmt(t.at, digits)}
              {unit && <span className="ml-0.5">{unit}</span>}
            </span>
          );
        })}
      </div>
    </div>
  );
}
