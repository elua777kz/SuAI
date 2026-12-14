import { scaleLinear } from "d3-scale";
import { line } from "d3-shape";
import { useSize } from "../../lib/useSize";

/** Compact line with optional target band; nulls stay as gaps. */
export function Sparkline({
  values,
  color = "var(--color-data-water)",
  height = 36,
  band,
  domain,
  ariaLabel,
}: {
  values: (number | null)[];
  color?: string;
  height?: number;
  band?: [number, number];
  domain?: [number, number];
  ariaLabel?: string;
}) {
  const [ref, { width }] = useSize<HTMLDivElement>();
  const v = values.filter((x): x is number => x !== null);
  const lo = domain?.[0] ?? Math.min(...v, band?.[0] ?? Infinity);
  const hi = domain?.[1] ?? Math.max(...v, band?.[1] ?? -Infinity);
  const pad = (hi - lo) * 0.1 || 1;
  const x = scaleLinear().domain([0, Math.max(values.length - 1, 1)]).range([1, Math.max(width - 4, 2)]);
  const y = scaleLinear().domain([lo - pad, hi + pad]).range([height - 2, 2]);
  const d = line<number | null>()
    .defined((p) => p !== null)
    .x((_, i) => x(i))
    .y((p) => y(p as number))(values);
  const lastIdx = values.map((p, i) => (p === null ? -1 : i)).reduce((a, b) => Math.max(a, b), -1);
  return (
    <div ref={ref} className="w-full min-w-0" style={{ height }}>
      {width > 0 && v.length > 0 && (
        <svg width={width} height={height} role={ariaLabel ? "img" : undefined} aria-label={ariaLabel} aria-hidden={ariaLabel ? undefined : true} className="block overflow-visible">
          {band && <rect x={0} width={width} y={y(band[1])} height={Math.max(0, y(band[0]) - y(band[1]))} fill={color} opacity={0.08} />}
          {band && (
            <>
              <line x1={0} x2={width} y1={y(band[1])} y2={y(band[1])} stroke={color} strokeOpacity={0.25} />
              <line x1={0} x2={width} y1={y(band[0])} y2={y(band[0])} stroke={color} strokeOpacity={0.25} />
            </>
          )}
          {d && <path d={d} fill="none" stroke={color} strokeWidth={1.5} strokeLinejoin="round" />}
          {lastIdx >= 0 && <circle cx={x(lastIdx)} cy={y(values[lastIdx] as number)} r={2.5} fill={color} stroke="var(--color-surface)" strokeWidth={1.5} />}
        </svg>
      )}
    </div>
  );
}
