import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import type { Heatmap } from "../../api/client";
import { fmt, fmtDay, fmtWeekday } from "../../lib/format";
import { useT } from "../../lib/i18n";
import { useSize } from "../../lib/useSize";
import { ChartTooltip, TipRow } from "./Tooltip";

/* Sequential single-hue ramp (cyan), 5 classes, from a dim teal to full data-water. */
export const HEAT_STEPS = ["#0f3a42", "#14606c", "#16879a", "#1cb0c8", "#22d3ee"];

function stepOf(v: number, max: number) {
  if (max <= 0) return 0;
  const r = v / max;
  return Math.min(4, Math.floor(r * 5 - 1e-9));
}

/**
 * SuAI's signature irrigation heatmap: days (rows) × 24 local hours (columns).
 * Cell fill = measured irrigation volume in that hour. Distinct encodings for:
 * zero irrigation (small dim dot), no data / future (hatched, outline only),
 * rain (blue corner mark) and sensor interruption (amber bottom tick).
 */
export function IrrigationHeatmap({
  data,
  onSelectDay,
  selectedDay,
  compact,
}: {
  data: Heatmap;
  onSelectDay?: (day: string) => void;
  selectedDay?: string | null;
  compact?: boolean;
}) {
  const { t } = useT();
  const [ref, { width }] = useSize<HTMLDivElement>();
  const [active, setActive] = useState<{ d: number; h: number } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const days = data.days;
  const nd = days.length;
  const narrow = compact || (width > 0 && width < 560);
  const labelW = narrow ? 44 : 78;
  const rightW = narrow ? 0 : 56;
  const topH = 16;
  const gap = width < 500 ? 1 : 2;
  const cell = Math.max(6, Math.min(22, Math.floor((width - labelW - rightW - gap * 23) / 24)));
  const rowH = Math.max(cell, nd > 20 ? 10 : 13);
  const gridW = cell * 24 + gap * 23;
  const h = topH + nd * (rowH + gap) + 2;
  const max = data.max_volume_m3;

  const legendSteps = useMemo(
    () => HEAT_STEPS.map((c, i) => ({ c, from: (max * i) / 5, to: (max * (i + 1)) / 5 })),
    [max],
  );

  const onKey = (e: KeyboardEvent) => {
    const cur = active ?? { d: nd - 1, h: 0 };
    let { d, h: hh } = cur;
    if (e.key === "ArrowRight") hh = Math.min(23, hh + 1);
    else if (e.key === "ArrowLeft") hh = Math.max(0, hh - 1);
    else if (e.key === "ArrowDown") d = Math.min(nd - 1, d + 1);
    else if (e.key === "ArrowUp") d = Math.max(0, d - 1);
    else if (e.key === "Enter" && onSelectDay) {
      onSelectDay(days[cur.d].date);
      e.preventDefault();
      return;
    } else if (e.key === "Escape") {
      setActive(null);
      return;
    } else return;
    e.preventDefault();
    setActive({ d, h: hh });
  };

  const act = active ? days[active.d]?.cells[active.h] : null;
  const actDay = active ? days[active.d] : null;

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div ref={ref} className="relative w-full min-w-0">
        {width > 0 && (
          <svg
            ref={svgRef}
            width={Math.min(width, labelW + gridW + rightW)}
            height={h}
            role="grid"
            aria-label={t("w.heatmap")}
            aria-rowcount={nd}
            tabIndex={0}
            onKeyDown={onKey}
            onBlur={() => setActive(null)}
            onPointerLeave={() => setActive(null)}
            className="block outline-none focus-visible:outline-2 focus-visible:outline-data-water"
          >
            <defs>
              <pattern id="hm-hatch" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <line x1="0" y1="0" x2="0" y2="3" stroke="var(--color-text-4)" strokeWidth="0.8" />
              </pattern>
            </defs>
            {Array.from({ length: 24 }, (_, hr) =>
              hr % (cell < 10 ? 6 : 3) === 0 ? (
                <text key={hr} className="axis-text" x={labelW + hr * (cell + gap) + cell / 2} y={10} textAnchor="middle">
                  {String(hr).padStart(2, "0")}
                </text>
              ) : null,
            )}
            {days.map((d, di) => {
              const y = topH + di * (rowH + gap);
              const sel = selectedDay === d.date;
              return (
                <g key={d.date} role="row" aria-rowindex={di + 1}>
                  <text
                    className="axis-text"
                    x={labelW - 6}
                    y={y + rowH / 2}
                    dy="0.32em"
                    textAnchor="end"
                    style={sel ? { fill: "var(--color-text-1)" } : undefined}
                  >
                    {narrow ? fmtDay(d.date) : `${fmtWeekday(d.date)} ${fmtDay(d.date)}`}
                  </text>
                  {sel && <rect x={labelW - 3} y={y} width={gridW + 6} height={rowH} fill="none" stroke="var(--color-text-2)" strokeWidth={1} rx={2} />}
                  {d.cells.map((c, hi) => {
                    const x = labelW + hi * (cell + gap);
                    const isActive = active?.d === di && active?.h === hi;
                    const r = Math.min(2, cell / 5);
                    return (
                      <g
                        key={hi}
                        role="gridcell"
                        onPointerEnter={() => setActive({ d: di, h: hi })}
                        onClick={() => onSelectDay?.(d.date)}
                        style={{ cursor: onSelectDay ? "pointer" : undefined }}
                      >
                        {c.volume_m3 === null ? (
                          <rect x={x + 0.5} y={y + 0.5} width={cell - 1} height={rowH - 1} rx={r} fill="url(#hm-hatch)" stroke="var(--color-border)" strokeWidth={cell < 10 ? 0.5 : 1} />
                        ) : c.volume_m3 > 0 ? (
                          <rect x={x} y={y} width={cell} height={rowH} rx={r} fill={HEAT_STEPS[stepOf(c.volume_m3, max)]} />
                        ) : (
                          <>
                            <rect x={x} y={y} width={cell} height={rowH} rx={r} fill="var(--color-bg-1)" />
                            <circle cx={x + cell / 2} cy={y + rowH / 2} r={Math.max(0.8, cell / 12)} fill="var(--color-border-strong)" />
                          </>
                        )}
                        {c.rain_mm > 0 && <path d={`M${x + cell - Math.max(4, cell / 2.6)},${y} H${x + cell} V${y + Math.max(4, cell / 2.6)} Z`} fill="var(--color-data-rain)" />}
                        {c.sensor_gap && <rect x={x + 1} y={y + rowH - 2} width={cell - 2} height={2} fill="var(--color-data-warn)" />}
                        {isActive && <rect x={x - 1} y={y - 1} width={cell + 2} height={rowH + 2} rx={r + 1} fill="none" stroke="var(--color-text-1)" strokeWidth={1.5} />}
                      </g>
                    );
                  })}
                  {!narrow && (
                    <text className="axis-text" x={labelW + gridW + rightW - 2} y={y + rowH / 2} dy="0.32em" textAnchor="end" style={{ fill: d.total_m3 > 0 ? "var(--color-text-2)" : undefined }}>
                      {d.total_m3 > 0 ? (d.total_m3 >= 10000 ? `${fmt(d.total_m3 / 1000, 1)}k` : fmt(d.total_m3, 0)) : "·"}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        )}
        <p className="sr-only" aria-live="polite">
          {act && actDay && active
            ? `${fmtWeekday(actDay.date)} ${fmtDay(actDay.date)} ${String(active.h).padStart(2, "0")}:00. ${t("m.irrigation")}: ${
                act.volume_m3 === null ? t("m.noReading") : `${fmt(act.volume_m3, 1)} m³`
              }. ${t("m.rain")}: ${fmt(act.rain_mm, 1)} mm.${act.sensor_gap ? ` ${t("m.sensorGap")}.` : ""}`
            : ""}
        </p>
        {act && actDay && active && (
          <ChartTooltip x={labelW + active.h * (cell + gap) + cell / 2} y={topH + active.d * (rowH + gap) + rowH} width={width}>
            <div className="num mb-1 text-[11px] text-text-2">
              {fmtWeekday(actDay.date)} {fmtDay(actDay.date)} · {String(active.h).padStart(2, "0")}:00–{String((active.h + 1) % 24).padStart(2, "0")}:00
            </div>
            <TipRow label={t("m.irrigation")} value={act.volume_m3 === null ? t("m.noReading") : `${fmt(act.volume_m3, 1)} m³`} color="var(--color-data-water)" />
            <TipRow label={t("m.rain")} value={`${fmt(act.rain_mm, 1)} mm`} color="var(--color-data-rain)" />
            {act.sensor_gap && <div className="mt-1 text-[11px] text-data-warn">⚠ {t("m.sensorGap")}</div>}
            <div className="mt-1 border-t border-border pt-1 text-[11px] text-text-3">
              Σ {fmt(actDay.total_m3, 0)} m³ · {actDay.event_count} {t("m.events")}
            </div>
          </ChartTooltip>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-text-3">
        <span className="inline-flex items-center gap-1.5">
          <span className="num">0</span>
          {legendSteps.map((s) => (
            <span key={s.c} className="inline-block h-2.5 w-3.5 rounded-[1px]" style={{ background: s.c }} title={`${fmt(s.from, 0)}–${fmt(s.to, 0)} m³`} />
          ))}
          <span className="num">{fmt(max, 0)} m³/h</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <svg width="10" height="10" aria-hidden>
            <rect width="10" height="10" rx="1.5" fill="var(--color-bg-1)" />
            <circle cx="5" cy="5" r="1" fill="var(--color-border-strong)" />
          </svg>
          {t("m.zeroIrrigation")}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <svg width="10" height="10" aria-hidden>
            <rect x="0.5" y="0.5" width="9" height="9" rx="1.5" fill="url(#hm-hatch)" stroke="var(--color-border)" />
          </svg>
          {t("m.noReading")}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <svg width="10" height="10" aria-hidden>
            <rect width="10" height="10" rx="1.5" fill="var(--color-bg-1)" />
            <path d="M5 0H10V5Z" fill="var(--color-data-rain)" />
          </svg>
          {t("m.rain")}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <svg width="10" height="10" aria-hidden>
            <rect width="10" height="10" rx="1.5" fill="var(--color-bg-1)" />
            <rect x="1" y="8" width="8" height="2" fill="var(--color-data-warn)" />
          </svg>
          {t("m.sensorGap")}
        </span>
      </div>
    </div>
  );
}
