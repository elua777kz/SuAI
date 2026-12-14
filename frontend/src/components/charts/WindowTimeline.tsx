import { fmt, fmtHour, fmtTime, localHour } from "../../lib/format";
import { useSize } from "../../lib/useSize";

export type WindowRow = { id: number; label: string; start: string | null; end: string | null; action: string; volume?: number | null };

/**
 * Horizontal timeline of recommended irrigation windows over the next `hours` hours.
 * Night hours (20:00–06:00 local) are shaded because they minimise evaporation losses.
 */
export function WindowTimeline({ now, rows, hours = 36, ariaLabel, compact }: { now: string; rows: WindowRow[]; hours?: number; ariaLabel: string; compact?: boolean }) {
  const [ref, { width }] = useSize<HTMLDivElement>();
  const labelW = compact ? 36 : 52;
  const t0 = new Date(now).getTime();
  const iw = Math.max(40, width - labelW - 4);
  const x = (ms: number) => labelW + ((ms - t0) / (hours * 3_600_000)) * iw;
  const rowH = compact ? 14 : 20;
  const top = 14;
  const h = top + rows.length * (rowH + 4) + 2;
  const hourMarks = Array.from({ length: hours + 1 }, (_, i) => t0 + i * 3_600_000);
  return (
    <div ref={ref} className="w-full min-w-0">
      {width > 0 && (
        <svg width={width} height={h} role="img" aria-label={ariaLabel} className="block">
          {hourMarks.slice(0, -1).map((ms) => {
            const hr = localHour(new Date(ms));
            const night = hr >= 20 || hr < 6;
            return night ? <rect key={ms} x={x(ms)} y={top - 2} width={iw / hours + 0.5} height={h - top + 2} fill="var(--color-data-ai)" opacity={0.05} /> : null;
          })}
          {hourMarks.map((ms) =>
            localHour(new Date(ms)) % 6 === 0 ? (
              <g key={ms}>
                <line x1={x(ms)} x2={x(ms)} y1={top - 2} y2={h} className="hairline-grid" opacity={0.6} />
                <text className="axis-text" x={x(ms)} y={9} textAnchor="middle">
                  {fmtHour(new Date(ms))}
                </text>
              </g>
            ) : null,
          )}
          <line x1={labelW} x2={labelW} y1={top - 4} y2={h} stroke="var(--color-text-2)" />
          {rows.map((r, i) => {
            const y = top + i * (rowH + 4);
            const s = r.start ? new Date(r.start).getTime() : null;
            const e = r.end ? new Date(r.end).getTime() : null;
            return (
              <g key={r.id}>
                <text className="axis-text" x={0} y={y + rowH / 2} dy="0.32em" style={{ fill: "var(--color-text-2)" }}>
                  {r.label}
                </text>
                <rect x={labelW} y={y + rowH / 2 - 0.5} width={iw} height={1} fill="var(--color-border)" />
                {s !== null && e !== null ? (
                  <g>
                    <title>{`${r.label}: ${fmtTime(r.start!)}–${fmtTime(r.end!)}${r.volume ? ` · ${fmt(r.volume, 0)} m³` : ""}`}</title>
                    <rect x={x(s)} y={y + 2} width={Math.max(3, x(e) - x(s))} height={rowH - 4} rx={2} fill="var(--color-data-water)" />
                  </g>
                ) : r.action === "irrigate" ? (
                  <text className="axis-text" x={labelW + 6} y={y + rowH / 2} dy="0.32em" style={{ fill: "var(--color-data-warn)" }}>
                    —
                  </text>
                ) : null}
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}
