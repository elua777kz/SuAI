import { useState } from "react";
import { useHeatmap } from "../../api/hooks";
import { fmt, fmtDay } from "../../lib/format";
import { useT } from "../../lib/i18n";
import { ChartFrame } from "../charts/ChartFrame";
import { IrrigationHeatmap } from "../charts/IrrigationHeatmap";
import { Segmented, Select } from "../ui/Controls";
import { Async } from "../ui/States";
import { Widget, type Span } from "../ui/Widget";
import { useSelection } from "../../lib/selection";

export function HeatmapWidget({
  farmId,
  fieldId: fixedField,
  span = 8,
  defaultDays = 14,
  withFieldFilter = true,
  onSelectDay,
  selectedDay,
}: {
  farmId?: number | null;
  fieldId?: number | null;
  span?: Span;
  defaultDays?: number;
  withFieldFilter?: boolean;
  onSelectDay?: (d: string) => void;
  selectedDay?: string | null;
}) {
  const { t } = useT();
  const { fields } = useSelection();
  const [days, setDays] = useState(defaultDays);
  const [field, setField] = useState<number | 0>(fixedField ?? 0);
  const q = useHeatmap(farmId, fixedField ?? (field || null), days);
  return (
    <Widget
      title={t("w.heatmap")}
      span={span}
      actions={
        <div className="flex items-center gap-2">
          {withFieldFilter && fixedField === undefined && (
            <Select
              label={t("common.field")}
              value={field}
              onChange={setField}
              options={[{ value: 0, label: t("top.allFields") }, ...fields.map((f) => ({ value: f.id, label: f.code }))]}
              className="w-28"
            />
          )}
          <Segmented
            label={t("common.range")}
            value={days}
            onChange={setDays}
            size="xs"
            options={[
              { value: 1, label: "1D" },
              { value: 7, label: "7D" },
              { value: 14, label: "14D" },
              { value: 30, label: "30D" },
            ]}
          />
        </div>
      }
    >
      <Async q={q}>
        {(h) => {
          const rows = h.days.flatMap((d) => d.cells.map((c) => ({ date: d.date, hour: c.hour, volume_m3: c.volume_m3, rain_mm: c.rain_mm, sensor_gap: c.sensor_gap })));
          const total = h.days.reduce((s, d) => s + d.total_m3, 0);
          const events = h.days.reduce((s, d) => s + d.event_count, 0);
          const busiest = [...h.days].sort((a, b) => b.total_m3 - a.total_m3)[0];
          return (
            <ChartFrame
              summary={`${t("w.heatmap")}: ${h.days.length} ${t("common.days")}, ${fmt(total, 0)} m³, ${events} ${t("m.events")}. ${busiest ? `${t("common.max")}: ${fmtDay(busiest.date)} ${fmt(busiest.total_m3, 0)} m³.` : ""}`}
              rows={rows}
              columns={[
                { key: "date", label: t("common.day"), align: "left", format: (v) => fmtDay(String(v)) },
                { key: "hour", label: "h", format: (v) => `${String(v).padStart(2, "0")}:00` },
                { key: "volume_m3", label: "m³", format: (v) => (v === null ? "—" : fmt(v as number, 1)) },
                { key: "rain_mm", label: "mm", format: (v) => fmt(v as number, 1) },
                { key: "sensor_gap", label: t("m.sensorGap"), format: (v) => (v ? "●" : "") },
              ]}
              csvName={`suai-irrigation-heatmap-${days}d`}
              tableMaxHeight={360}
              legend={
                <div className="num flex gap-4 text-[11px] text-text-3">
                  <span>
                    Σ <span className="text-text-1">{fmt(total, 0)}</span> m³
                  </span>
                  <span>
                    <span className="text-text-1">{events}</span> {t("m.events")}
                  </span>
                  <span>{h.timezone}</span>
                </div>
              }
            >
              <IrrigationHeatmap data={h} onSelectDay={onSelectDay} selectedDay={selectedDay} />
            </ChartFrame>
          );
        }}
      </Async>
    </Widget>
  );
}
