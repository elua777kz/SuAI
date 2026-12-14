import { useState } from "react";
import type { Sensor } from "../../api/client";
import { fmt, fmtAge } from "../../lib/format";
import { useT } from "../../lib/i18n";
import { ChartTooltip, TipRow } from "./Tooltip";

const FILL: Record<string, string> = {
  online: "var(--color-data-ok)",
  stale: "var(--color-data-warn)",
  offline: "var(--color-data-off)",
};

/**
 * Dot-matrix device map: one cell per sensor, grouped in rows by field. Status uses colour
 * AND shape: online = filled square, stale = half-filled, offline = hollow with a cross.
 */
export function PixelMatrix({ sensors, cell = 14, onSelect }: { sensors: Sensor[]; cell?: number; onSelect?: (s: Sensor) => void }) {
  const { t } = useT();
  const [hover, setHover] = useState<{ s: Sensor; x: number; y: number } | null>(null);
  const groups = new Map<string, Sensor[]>();
  for (const s of sensors) groups.set(s.field_code, [...(groups.get(s.field_code) ?? []), s]);
  const gap = 4;
  return (
    <div className="relative">
      <div className="flex flex-col gap-1.5">
        {[...groups.entries()].map(([field, list]) => (
          <div key={field} className="flex items-center gap-2">
            <span className="num w-9 shrink-0 text-[10px] text-text-3">{field}</span>
            <div className="flex flex-wrap" style={{ gap }}>
              {list.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  aria-label={`${s.code}: ${t(`status.${s.status}`)}`}
                  onClick={() => onSelect?.(s)}
                  onPointerEnter={(e) => {
                    const r = e.currentTarget.getBoundingClientRect();
                    const p = e.currentTarget.closest(".relative")!.getBoundingClientRect();
                    setHover({ s, x: r.left - p.left + cell / 2, y: r.bottom - p.top });
                  }}
                  onPointerLeave={() => setHover(null)}
                  onFocus={(e) => {
                    const r = e.currentTarget.getBoundingClientRect();
                    const p = e.currentTarget.closest(".relative")!.getBoundingClientRect();
                    setHover({ s, x: r.left - p.left + cell / 2, y: r.bottom - p.top });
                  }}
                  onBlur={() => setHover(null)}
                  className="grid place-items-center rounded-[2px] p-0"
                  style={{ width: cell + 4, height: cell + 4 }}
                >
                  <svg width={cell} height={cell} aria-hidden>
                    {s.status === "online" && <rect width={cell} height={cell} rx={2} fill={FILL.online} />}
                    {s.status === "stale" && (
                      <>
                        <rect x={0.75} y={0.75} width={cell - 1.5} height={cell - 1.5} rx={2} fill="none" stroke={FILL.stale} strokeWidth={1.5} />
                        <path d={`M0 ${cell} L${cell} 0 L${cell} ${cell} Z`} fill={FILL.stale} />
                      </>
                    )}
                    {s.status === "offline" && (
                      <>
                        <rect x={0.75} y={0.75} width={cell - 1.5} height={cell - 1.5} rx={2} fill="none" stroke="var(--color-text-3)" strokeWidth={1.5} />
                        <path d={`M4 4 L${cell - 4} ${cell - 4} M${cell - 4} 4 L4 ${cell - 4}`} stroke="var(--color-text-3)" strokeWidth={1.5} />
                      </>
                    )}
                  </svg>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      {hover && (
        <ChartTooltip x={hover.x} y={hover.y} width={260}>
          <div className="num mb-1 text-[11px] text-text-1">{hover.s.code}</div>
          <TipRow label={t("common.status")} value={t(`status.${hover.s.status}`)} />
          <TipRow label={t("common.depth")} value={`${hover.s.depth_cm} cm`} />
          <TipRow label={t("m.vwc")} value={hover.s.last_value === null ? "—" : `${fmt(hover.s.last_value, 1)} %`} />
          <TipRow label={t("common.updated")} value={fmtAge(hover.s.age_h)} />
          <TipRow label={t("m.battery")} value={hover.s.battery_pct === null ? t("common.notSupported") : `${fmt(hover.s.battery_pct)} %`} />
          <TipRow label={t("m.signal")} value={hover.s.signal_dbm === null ? t("common.notSupported") : `${fmt(hover.s.signal_dbm)} dBm`} />
        </ChartTooltip>
      )}
    </div>
  );
}

export function PixelLegend() {
  const { t } = useT();
  const c = 10;
  return (
    <div className="flex flex-wrap gap-3 text-[11px] text-text-3">
      <span className="inline-flex items-center gap-1.5">
        <svg width={c} height={c} aria-hidden>
          <rect width={c} height={c} rx={1.5} fill={FILL.online} />
        </svg>
        {t("status.online")}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <svg width={c} height={c} aria-hidden>
          <rect x={0.5} y={0.5} width={c - 1} height={c - 1} rx={1.5} fill="none" stroke={FILL.stale} />
          <path d={`M0 ${c} L${c} 0 L${c} ${c} Z`} fill={FILL.stale} />
        </svg>
        {t("status.stale")}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <svg width={c} height={c} aria-hidden>
          <rect x={0.5} y={0.5} width={c - 1} height={c - 1} rx={1.5} fill="none" stroke="var(--color-text-3)" />
          <path d={`M3 3 L${c - 3} ${c - 3} M${c - 3} 3 L3 ${c - 3}`} stroke="var(--color-text-3)" />
        </svg>
        {t("status.offline")}
      </span>
    </div>
  );
}
