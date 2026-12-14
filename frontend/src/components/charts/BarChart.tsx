import { scaleBand, scaleLinear } from "d3-scale";
import { useMemo, useState, type KeyboardEvent } from "react";
import { fmt } from "../../lib/format";
import { useSize } from "../../lib/useSize";
import { ChartTooltip, TipRow } from "./Tooltip";

export type BarSeries = { key: string; label: string; color: string; values: (number | null)[] };

/**
 * Category bars on one y-axis. Multiple series are STACKED (they must share a unit and add
 * up meaningfully, e.g. irrigation + effective rain). Null = hatched "no data", never 0.
 * Optional `compare` draws a hairline tick per bar (e.g. previous period), `refLine` a budget.
 */
export function BarChart({
  labels,
  tooltipLabels,
  series,
  unit,
  height = 160,
  compare,
  refLine,
  digits = 0,
  highlight,
  ariaLabel,
  maxLabels,
}: {
  labels: string[];
  tooltipLabels?: string[];
  series: BarSeries[];
  unit: string;
  height?: number;
  compare?: { label: string; values: (number | null)[] };
  refLine?: { value: number; label: string; color: string };
  digits?: number;
  highlight?: (i: number) => boolean;
  ariaLabel: string;
  maxLabels?: number;
}) {
  const [ref, { width }] = useSize<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const m = { t: 16, r: 4, b: 20, l: 36 };
  const w = Math.max(width, 100);
  const iw = w - m.l - m.r;
  const ih = height - m.t - m.b;
  const n = labels.length;
  const totals = labels.map((_, i) => series.reduce((acc, s) => acc + (s.values[i] ?? 0), 0));
  const maxV = Math.max(1, ...totals, ...(compare?.values.map((v) => v ?? 0) ?? []), refLine?.value ?? 0);
  const x = useMemo(() => scaleBand<number>().domain(labels.map((_, i) => i)).range([0, iw]).paddingInner(n > 20 ? 0.18 : 0.28).paddingOuter(0.05), [labels, iw, n]);
  const y = useMemo(() => scaleLinear().domain([0, maxV]).range([ih, 0]).nice(), [maxV, ih]);
  const yTicks = y.ticks(Math.max(2, Math.floor(ih / 34)));
  const labelEvery = Math.max(1, Math.ceil(n / (maxLabels ?? Math.max(2, Math.floor(iw / 44)))));
  const bw = x.bandwidth();

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight") setHover((h) => Math.min(n - 1, (h ?? -1) + 1));
    else if (e.key === "ArrowLeft") setHover((h) => Math.max(0, (h ?? n) - 1));
    else if (e.key === "Escape") setHover(null);
    else return;
    e.preventDefault();
  };

  return (
    <div ref={ref} className="relative w-full min-w-0" style={{ height }}>
      {width > 0 && (
        <svg width={w} height={height} role="img" aria-label={ariaLabel} tabIndex={0} onKeyDown={onKey} onBlur={() => setHover(null)} className="block outline-none focus-visible:outline-2 focus-visible:outline-data-water">
          <defs>
            <pattern id="bar-hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="4" stroke="var(--color-text-4)" strokeWidth="1" />
            </pattern>
          </defs>
          <g transform={`translate(${m.l},${m.t})`}>
            {yTicks.map((tk) => (
              <g key={tk}>
                <line className="hairline-grid" x1={0} x2={iw} y1={Math.round(y(tk)) + 0.5} y2={Math.round(y(tk)) + 0.5} opacity={0.6} />
                <text className="axis-text" x={-6} y={y(tk)} dy="0.32em" textAnchor="end">
                  {maxV >= 10_000 ? `${fmt(tk / 1000, 0)}k` : fmt(tk, 0)}
                </text>
              </g>
            ))}
            <text className="axis-text" x={-m.l + 2} y={-8} textAnchor="start" opacity={0.8}>
              {unit}
            </text>
            {labels.map((l, i) => {
              const allNull = series.every((s) => s.values[i] === null);
              const x0 = x(i) ?? 0;
              let acc = 0;
              const dim = highlight ? !highlight(i) : false;
              return (
                <g key={i} opacity={hover !== null && hover !== i ? 0.55 : dim ? 0.45 : 1}>
                  {allNull ? (
                    <rect x={x0} y={ih - 18} width={bw} height={18} fill="url(#bar-hatch)" stroke="var(--color-text-4)" strokeWidth={0.5} />
                  ) : (
                    series.map((s, si) => {
                      const v = s.values[i] ?? 0;
                      if (v <= 0) return null;
                      const top = y(acc + v);
                      const h = y(acc) - top;
                      acc += v;
                      const isTop = series.slice(si + 1).every((s2) => !(s2.values[i] ?? 0));
                      // 2px surface gap between stacked segments
                      const gap = si > 0 ? 1 : 0;
                      return <rect key={s.key} x={x0} y={top} width={bw} height={Math.max(0.5, h - gap)} rx={isTop ? Math.min(2, bw / 4) : 0} fill={s.color} />;
                    })
                  )}
                  {compare && compare.values[i] !== null && compare.values[i] !== undefined && (
                    <line x1={x0 - 1} x2={x0 + bw + 1} y1={y(compare.values[i] as number)} y2={y(compare.values[i] as number)} stroke="var(--color-text-2)" strokeWidth={1.5} />
                  )}
                  {i % labelEvery === 0 && (
                    <text className="axis-text" x={x0 + bw / 2} y={ih + 14} textAnchor="middle">
                      {l}
                    </text>
                  )}
                  <rect x={x0 - (x.step() - bw) / 2} y={0} width={x.step()} height={ih} fill="transparent" onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)} />
                </g>
              );
            })}
            {refLine && (
              <g pointerEvents="none">
                <line x1={0} x2={iw} y1={y(refLine.value)} y2={y(refLine.value)} stroke={refLine.color} strokeWidth={1} />
                <text className="axis-text" x={iw - 2} y={y(refLine.value) - 4} textAnchor="end" style={{ fill: refLine.color }}>
                  {refLine.label}
                </text>
              </g>
            )}
            <line className="hairline-grid" x1={0} x2={iw} y1={ih + 0.5} y2={ih + 0.5} />
          </g>
        </svg>
      )}
      {hover !== null && (
        <ChartTooltip x={m.l + (x(hover) ?? 0) + bw / 2} y={m.t} width={w}>
          <div className="num mb-1 text-[11px] text-text-2">{tooltipLabels?.[hover] ?? labels[hover]}</div>
          {series.map((s) => (
            <TipRow key={s.key} label={s.label} color={s.color} value={s.values[hover] === null ? "—" : `${fmt(s.values[hover], digits)} ${unit}`} />
          ))}
          {series.length > 1 && <TipRow label="Σ" value={`${fmt(totals[hover], digits)} ${unit}`} />}
          {compare && <TipRow label={compare.label} color="var(--color-text-2)" value={compare.values[hover] === null ? "—" : `${fmt(compare.values[hover], digits)} ${unit}`} />}
        </ChartTooltip>
      )}
    </div>
  );
}
