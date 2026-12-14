import { scaleLinear } from "d3-scale";
import { area, line } from "d3-shape";
import { useMemo, useState, type KeyboardEvent, type PointerEvent } from "react";
import { fmt, fmtDateTime } from "../../lib/format";
import { useSize } from "../../lib/useSize";
import { ChartTooltip, TipRow } from "./Tooltip";
import { timeTicks } from "./timeAxis";

export type Series = {
  key: string;
  label: string;
  color: string;
  values: (number | null)[];
  width?: number;
  area?: boolean;
  dashed?: boolean;
  digits?: number;
};

export type Band = { y0: number; y1: number; label: string; color: string };
export type RefLine = { y: number; label: string; color: string };

/**
 * Multi-series time chart on ONE y-axis. Missing values (null) break the line — gaps are
 * never interpolated. `forecastFrom` shades the forecast region and dashes series after it.
 */
export function TimeSeriesChart({
  times,
  series,
  unit,
  height = 200,
  yDomain,
  bands = [],
  refLines = [],
  forecastFrom,
  nowIndex,
  digits = 1,
  ariaLabel,
}: {
  times: Date[];
  series: Series[];
  unit: string;
  height?: number;
  yDomain: [number, number];
  bands?: Band[];
  refLines?: RefLine[];
  forecastFrom?: number;
  nowIndex?: number;
  digits?: number;
  ariaLabel: string;
}) {
  const [ref, { width }] = useSize<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const m = { t: 16, r: 8, b: 22, l: 36 };
  const w = Math.max(width, 120);
  const iw = w - m.l - m.r;
  const ih = height - m.t - m.b;
  const n = times.length;

  const x = useMemo(() => scaleLinear().domain([0, Math.max(n - 1, 1)]).range([0, iw]), [n, iw]);
  const y = useMemo(() => scaleLinear().domain(yDomain).range([ih, 0]).nice(), [yDomain, ih]);
  const yTicks = y.ticks(Math.max(2, Math.floor(ih / 36)));
  const xTicks = useMemo(() => timeTicks(times, Math.max(2, Math.floor(iw / 64))), [times, iw]);

  const paths = useMemo(
    () =>
      series.map((s) => {
        const pts = s.values.map((v, i) => [i, v] as const);
        const ln = line<(typeof pts)[number]>()
          .defined((d) => d[1] !== null)
          .x((d) => x(d[0]))
          .y((d) => y(d[1] as number));
        const solidPts = forecastFrom === undefined ? pts : pts.filter((d) => d[0] <= forecastFrom);
        const dashPts = forecastFrom === undefined ? [] : pts.filter((d) => d[0] >= forecastFrom);
        const ar = s.area
          ? area<(typeof pts)[number]>()
              .defined((d) => d[1] !== null)
              .x((d) => x(d[0]))
              .y0(ih)
              .y1((d) => y(d[1] as number))(pts)
          : null;
        return { s, solid: ln(solidPts), dashed: dashPts.length ? ln(dashPts) : null, area: ar };
      }),
    [series, x, y, forecastFrom, ih],
  );

  const onMove = (e: PointerEvent<SVGRectElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const i = Math.round(x.invert(e.clientX - rect.left));
    setHover(Math.min(n - 1, Math.max(0, i)));
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight") setHover((h) => Math.min(n - 1, (h ?? -1) + 1));
    else if (e.key === "ArrowLeft") setHover((h) => Math.max(0, (h ?? n) - 1));
    else if (e.key === "Home") setHover(0);
    else if (e.key === "End") setHover(n - 1);
    else if (e.key === "Escape") setHover(null);
    else return;
    e.preventDefault();
  };

  return (
    <div ref={ref} className="relative w-full min-w-0" style={{ height }}>
      {width > 0 && (
        <svg
          width={w}
          height={height}
          role="img"
          aria-label={ariaLabel}
          tabIndex={0}
          onKeyDown={onKey}
          onBlur={() => setHover(null)}
          className="block overflow-visible outline-none focus-visible:outline-2 focus-visible:outline-data-water"
        >
          <g transform={`translate(${m.l},${m.t})`}>
            {forecastFrom !== undefined && forecastFrom < n - 1 && (
              <rect x={x(forecastFrom)} y={0} width={iw - x(forecastFrom)} height={ih} fill="var(--color-text-1)" opacity={0.025} />
            )}
            {yTicks.map((tk) => (
              <g key={tk}>
                <line className="hairline-grid" x1={0} x2={iw} y1={Math.round(y(tk)) + 0.5} y2={Math.round(y(tk)) + 0.5} opacity={0.6} />
                <text className="axis-text" x={-6} y={y(tk)} dy="0.32em" textAnchor="end">
                  {fmt(tk, Math.abs(yTicks[1] - yTicks[0]) < 1 ? 1 : 0)}
                </text>
              </g>
            ))}
            <text className="axis-text" x={-m.l + 2} y={-8} textAnchor="start" opacity={0.8}>
              {unit}
            </text>
            {bands.map((b) => (
              <rect
                key={b.label}
                x={0}
                width={iw}
                y={y(Math.min(Math.max(b.y1, y.domain()[0]), y.domain()[1]))}
                height={Math.max(0, y(Math.max(b.y0, y.domain()[0])) - y(Math.min(b.y1, y.domain()[1])))}
                fill={b.color}
                opacity={0.08}
              />
            ))}
            {refLines.map((r) => (
              <g key={r.label}>
                <line x1={0} x2={iw} y1={y(r.y)} y2={y(r.y)} stroke={r.color} strokeWidth={1} strokeOpacity={0.7} />
                <text className="axis-text" x={iw - 2} y={y(r.y) - 4} textAnchor="end" style={{ fill: r.color }}>
                  {r.label}
                </text>
              </g>
            ))}
            {xTicks.map((tk) => (
              <g key={tk.i} transform={`translate(${x(tk.i)},0)`}>
                {tk.major && <line className="hairline-grid" y1={0} y2={ih} opacity={0.45} />}
                <text className="axis-text" y={ih + 14} textAnchor="middle">
                  {tk.label}
                </text>
              </g>
            ))}
            <line className="hairline-grid" x1={0} x2={iw} y1={ih + 0.5} y2={ih + 0.5} />
            {paths.map(({ s, area: a }) => a && <path key={`a-${s.key}`} d={a} fill={s.color} opacity={0.1} />)}
            {paths.map(({ s, solid, dashed }) => (
              <g key={s.key}>
                {solid && <path d={solid} fill="none" stroke={s.color} strokeWidth={s.width ?? 1.75} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={s.dashed ? "4 3" : undefined} />}
                {dashed && <path d={dashed} fill="none" stroke={s.color} strokeWidth={s.width ?? 1.75} strokeDasharray="3 3" opacity={0.85} />}
              </g>
            ))}
            {nowIndex !== undefined && nowIndex >= 0 && nowIndex < n && (
              <g transform={`translate(${x(nowIndex)},0)`}>
                <line y1={0} y2={ih} stroke="var(--color-text-2)" strokeWidth={1} />
                <rect x={-14} y={-8} width={28} height={12} rx={2} fill="var(--color-surface-2)" />
                <text className="axis-text" y={1} textAnchor="middle" style={{ fill: "var(--color-text-1)" }}>
                  NOW
                </text>
              </g>
            )}
            {hover !== null && (
              <g pointerEvents="none">
                <line x1={x(hover)} x2={x(hover)} y1={0} y2={ih} stroke="var(--color-text-2)" strokeWidth={1} opacity={0.6} />
                {series.map((s) =>
                  s.values[hover] !== null && s.values[hover] !== undefined ? (
                    <circle key={s.key} cx={x(hover)} cy={y(s.values[hover] as number)} r={4} fill={s.color} stroke="var(--color-surface)" strokeWidth={2} />
                  ) : null,
                )}
              </g>
            )}
            <rect width={iw} height={ih} fill="transparent" onPointerMove={onMove} onPointerLeave={() => setHover(null)} style={{ touchAction: "pan-y" }} />
          </g>
        </svg>
      )}
      {hover !== null && times[hover] && (
        <ChartTooltip x={m.l + x(hover)} y={m.t} width={w}>
          <div className="num mb-1 text-[11px] text-text-2">
            {fmtDateTime(times[hover])}
            {forecastFrom !== undefined && hover > forecastFrom && <span className="ml-1 text-text-3">· FCST</span>}
          </div>
          {series.map((s) => (
            <TipRow key={s.key} label={s.label} color={s.color} dashed={s.dashed} value={s.values[hover] === null ? "—" : `${fmt(s.values[hover], s.digits ?? digits)} ${unit}`} />
          ))}
        </ChartTooltip>
      )}
    </div>
  );
}
