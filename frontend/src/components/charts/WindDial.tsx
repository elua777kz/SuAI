import { compass, fmt } from "../../lib/format";

/** Compass dial; the arrow points where the wind blows FROM (meteorological convention). */
export function WindDial({ direction, speed, size = 84, ariaLabel }: { direction: number; speed: number; size?: number; ariaLabel: string }) {
  const c = size / 2;
  const r = c - 8;
  const ticks = Array.from({ length: 36 }, (_, i) => i * 10);
  const rad = ((direction - 90) * Math.PI) / 180;
  return (
    <svg width={size} height={size} role="img" aria-label={ariaLabel} className="block shrink-0 overflow-visible">
      {ticks.map((a) => {
        const ra = ((a - 90) * Math.PI) / 180;
        const len = a % 90 === 0 ? 5 : 2.5;
        return <line key={a} x1={c + r * Math.cos(ra)} y1={c + r * Math.sin(ra)} x2={c + (r - len) * Math.cos(ra)} y2={c + (r - len) * Math.sin(ra)} stroke={a % 90 === 0 ? "var(--color-text-3)" : "var(--color-border-strong)"} />;
      })}
      <text x={c} y={1} textAnchor="middle" dy="0.32em" className="axis-text" style={{ fontSize: 9 }}>
        N
      </text>
      {/* source marker on the ring + shaft toward centre */}
      <circle cx={c + r * Math.cos(rad)} cy={c + r * Math.sin(rad)} r={3.5} fill="var(--color-text-1)" />
      <line x1={c + (r - 4) * Math.cos(rad)} y1={c + (r - 4) * Math.sin(rad)} x2={c + 17 * Math.cos(rad)} y2={c + 17 * Math.sin(rad)} stroke="var(--color-text-1)" strokeWidth={1.25} />
      <text x={c} y={c - 1} textAnchor="middle" className="num" style={{ fill: "var(--color-text-1)", fontSize: 13, fontWeight: 500 }}>
        {fmt(speed, 1)}
      </text>
      <text x={c} y={c + 10} textAnchor="middle" className="axis-text" style={{ fontSize: 8.5 }}>
        m/s {compass(direction)}
      </text>
    </svg>
  );
}
