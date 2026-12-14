import { scaleLinear } from "d3-scale";
import { fmt } from "../../lib/format";
import { useSize } from "../../lib/useSize";

/**
 * Soil-moisture depth profile: depth on the vertical axis (surface at top), VWC on the
 * horizontal. Vertical references for refill point and field capacity; a dashed horizontal
 * line marks the current root depth. Missing depths are drawn as hollow markers at the axis.
 */
export function DepthProfile({
  points,
  refill,
  fc,
  wp,
  rootDepthCm,
  height = 180,
  ariaLabel,
  labels,
}: {
  points: { depth: number; value: number | null; color: string }[];
  refill: number;
  fc: number;
  wp: number;
  rootDepthCm: number;
  height?: number;
  ariaLabel: string;
  labels: { refill: string; fc: string; root: string; noData: string };
}) {
  const [ref, { width }] = useSize<HTMLDivElement>();
  const m = { t: 16, r: 12, b: 20, l: 40 };
  const iw = Math.max(width - m.l - m.r, 60);
  const ih = height - m.t - m.b;
  const maxDepth = Math.max(80, rootDepthCm + 10, ...points.map((p) => p.depth + 10));
  const vals = points.map((p) => p.value).filter((v): v is number => v !== null);
  const x = scaleLinear().domain([Math.min(wp, ...vals) - 2, Math.max(fc, ...vals) + 3]).range([0, iw]).nice();
  const y = scaleLinear().domain([0, maxDepth]).range([0, ih]);
  const present = points.filter((p) => p.value !== null);
  return (
    <div ref={ref} className="w-full" style={{ height }}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={ariaLabel} className="block">
          <g transform={`translate(${m.l},${m.t})`}>
            <rect x={x(refill)} width={Math.max(0, x(fc) - x(refill))} y={0} height={ih} fill="var(--color-data-ok)" opacity={0.07} />
            {x.ticks(4).map((tk) => (
              <g key={tk}>
                <line className="hairline-grid" x1={x(tk)} x2={x(tk)} y1={0} y2={ih} opacity={0.5} />
                <text className="axis-text" x={x(tk)} y={ih + 14} textAnchor="middle">
                  {fmt(tk, 0)}
                </text>
              </g>
            ))}
            <text className="axis-text" x={iw} y={ih + 14} textAnchor="end" opacity={0}>
              %
            </text>
            {[0, 20, 40, 60, 80, 100, 120].filter((d) => d <= maxDepth).map((d) => (
              <text key={d} className="axis-text" x={-6} y={y(d)} dy="0.32em" textAnchor="end">
                {d}
              </text>
            ))}
            <text className="axis-text" x={-6} y={-8} textAnchor="end">
              cm
            </text>
            <line x1={x(refill)} x2={x(refill)} y1={0} y2={ih} stroke="var(--color-data-warn)" strokeWidth={1} />
            <text className="axis-text" x={x(refill) + 3} y={-4} style={{ fill: "var(--color-data-warn)" }}>
              {labels.refill}
            </text>
            <line x1={x(fc)} x2={x(fc)} y1={0} y2={ih} stroke="var(--color-data-ok)" strokeWidth={1} />
            <text className="axis-text" x={x(fc) - 3} y={-4} textAnchor="end" style={{ fill: "var(--color-data-ok)" }}>
              {labels.fc}
            </text>
            <line x1={0} x2={iw} y1={y(rootDepthCm)} y2={y(rootDepthCm)} stroke="var(--color-text-3)" strokeDasharray="4 3" />
            <text className="axis-text" x={2} y={y(rootDepthCm) - 4}>
              {labels.root} {fmt(rootDepthCm, 0)} cm
            </text>
            {present.length > 1 && (
              <polyline points={present.map((p) => `${x(p.value as number)},${y(p.depth)}`).join(" ")} fill="none" stroke="var(--color-text-2)" strokeWidth={1} />
            )}
            {points.map((p) =>
              p.value === null ? (
                <g key={p.depth}>
                  <circle cx={0} cy={y(p.depth)} r={4} fill="var(--color-surface)" stroke="var(--color-text-3)" strokeDasharray="2 1.5" />
                  <text className="axis-text" x={8} y={y(p.depth)} dy="0.32em">
                    {labels.noData}
                  </text>
                </g>
              ) : (
                <g key={p.depth}>
                  <circle cx={x(p.value)} cy={y(p.depth)} r={5} fill={p.color} stroke="var(--color-surface)" strokeWidth={2} />
                  <text className="num" x={x(p.value) + 9} y={y(p.depth)} dy="0.32em" style={{ fill: "var(--color-text-1)", fontSize: 11 }}>
                    {fmt(p.value, 1)}
                  </text>
                </g>
              ),
            )}
          </g>
        </svg>
      )}
    </div>
  );
}
