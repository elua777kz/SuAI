import { fmt } from "../../lib/format";

/**
 * Technical 240° arc gauge. `value` and markers share one scale [min,max]. Zones colour the
 * track; the value arc uses the tone of the zone it falls in. Text inside carries the value.
 */
export function RadialGauge({
  value,
  min = 0,
  max,
  zones,
  markers = [],
  size = 148,
  label,
  unit,
  digits = 0,
  color,
  ariaLabel,
}: {
  value: number | null;
  min?: number;
  max: number;
  zones?: { from: number; to: number; color: string }[];
  markers?: { at: number; label: string }[];
  size?: number;
  label?: string;
  unit?: string;
  digits?: number;
  color: string;
  ariaLabel: string;
}) {
  const r = size / 2 - 10;
  const cx = size / 2;
  const cy = size / 2;
  const start = -210;
  const sweep = 240;
  const ang = (v: number) => start + (sweep * (Math.min(max, Math.max(min, v)) - min)) / (max - min || 1);
  const pt = (a: number, rr = r) => [cx + rr * Math.cos((a * Math.PI) / 180), cy + rr * Math.sin((a * Math.PI) / 180)];
  const arc = (a0: number, a1: number, rr = r) => {
    const [x0, y0] = pt(a0, rr);
    const [x1, y1] = pt(a1, rr);
    return `M${x0},${y0} A${rr},${rr} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1},${y1}`;
  };
  const ticks = Array.from({ length: 25 }, (_, i) => start + (sweep * i) / 24);
  return (
    <svg width={size} height={size * 0.86} viewBox={`0 0 ${size} ${size * 0.86}`} role="img" aria-label={ariaLabel} className="block shrink-0">
      {ticks.map((a, i) => {
        const [x0, y0] = pt(a, r + 6);
        const [x1, y1] = pt(a, r + (i % 6 === 0 ? 10 : 8));
        return <line key={i} x1={x0} y1={y0} x2={x1} y2={y1} stroke="var(--color-border-strong)" strokeWidth={1} />;
      })}
      <path d={arc(start, start + sweep)} fill="none" stroke="var(--color-surface-2)" strokeWidth={8} />
      {zones?.map((z, i) => <path key={i} d={arc(ang(z.from), ang(z.to))} fill="none" stroke={z.color} strokeOpacity={0.22} strokeWidth={8} />)}
      {value !== null && <path d={arc(start, ang(value))} fill="none" stroke={color} strokeWidth={8} strokeLinecap="butt" />}
      {markers.map((mk) => {
        const a = ang(mk.at);
        const [x0, y0] = pt(a, r - 7);
        const [x1, y1] = pt(a, r + 7);
        const [lx, ly] = pt(a, r - 17);
        return (
          <g key={mk.label}>
            <line x1={x0} y1={y0} x2={x1} y2={y1} stroke="var(--color-text-1)" strokeWidth={1.5} />
            <text x={lx} y={ly} className="axis-text" textAnchor="middle" dy="0.32em" style={{ fontSize: 9 }}>
              {mk.label}
            </text>
          </g>
        );
      })}
      <text x={cx} y={cy + 4} textAnchor="middle" className="num" style={{ fill: "var(--color-text-1)", fontSize: size * 0.17, fontWeight: 500 }}>
        {value === null ? "—" : fmt(value, digits)}
      </text>
      {unit && (
        <text x={cx} y={cy + 4 + size * 0.12} textAnchor="middle" className="axis-text">
          {unit}
        </text>
      )}
      {label && (
        <text x={cx} y={size * 0.84} textAnchor="middle" className="axis-text" style={{ letterSpacing: "0.06em" }}>
          {label.toUpperCase()}
        </text>
      )}
    </svg>
  );
}
