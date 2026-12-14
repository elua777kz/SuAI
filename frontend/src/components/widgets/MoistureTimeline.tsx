import { useState } from "react";
import { useMoisture } from "../../api/hooks";
import { fmt, fmtDateTime } from "../../lib/format";
import { useT } from "../../lib/i18n";
import { ChartFrame, Legend } from "../charts/ChartFrame";
import { TimeSeriesChart } from "../charts/TimeSeriesChart";
import { niceExtent } from "../charts/timeAxis";
import { Segmented } from "../ui/Controls";
import { Async } from "../ui/States";
import { Widget, type Span } from "../ui/Widget";

const DEPTH_COLORS = ["var(--color-depth-1)", "var(--color-depth-2)", "var(--color-depth-3)"];

/** Soil-moisture timeline by depth with the target band; outages stay visible as gaps. */
export function MoistureTimeline({ fieldId, span = 8 }: { fieldId: number; span?: Span }) {
  const { t } = useT();
  const [hours, setHours] = useState(168);
  const q = useMoisture(fieldId, hours);
  return (
    <Widget
      title={t("w.soilMoisture")}
      span={span}
      actions={
        <Segmented
          label={t("common.range")}
          size="xs"
          value={hours}
          onChange={setHours}
          options={[
            { value: 72, label: "3D" },
            { value: 168, label: "7D" },
            { value: 336, label: "14D" },
            { value: 720, label: "30D" },
          ]}
        />
      }
    >
      <Async q={q}>
        {(m) => {
          const times = m.root_zone.map((p) => new Date(p.ts));
          const series = m.series.map((s, i) => ({
            key: s.sensor_code,
            label: `${s.depth_cm} cm`,
            color: DEPTH_COLORS[i % 3],
            values: s.points.map((p) => p.value),
          }));
          const all = series.flatMap((s) => s.values);
          const gaps = m.series.map((s) => ({ code: s.sensor_code, n: s.points.filter((p) => p.value === null).length }));
          const rows = m.root_zone.map((p, i) => ({
            ts: p.ts,
            ...Object.fromEntries(m.series.map((s) => [`${s.depth_cm}cm`, s.points[i].value])),
            root_zone: p.value,
          }));
          return (
            <ChartFrame
              summary={`${t("w.soilMoisture")}: ${series.map((s) => `${s.label} ${fmt(s.values.filter((v) => v !== null).at(-1) ?? null, 1)} %`).join(", ")}. ${t("m.target")} ${fmt(m.target_min, 1)}–${fmt(m.target_max, 1)} %. ${gaps
                .filter((g) => g.n)
                .map((g) => `${g.code}: ${g.n} h ${t("m.noReading")}`)
                .join("; ")}`}
              rows={rows}
              columns={[
                { key: "ts", label: t("common.time"), align: "left", format: (v) => fmtDateTime(String(v)) },
                ...m.series.map((s) => ({ key: `${s.depth_cm}cm` as never, label: `${s.depth_cm} cm`, format: (v: unknown) => fmt(v as number | null, 1) })),
                { key: "root_zone", label: t("m.rootZoneVwc"), format: (v) => fmt(v as number | null, 1) },
              ]}
              csvName={`suai-soil-moisture-${fieldId}-${hours}h`}
              legend={
                <Legend
                  items={[
                    ...series.map((s) => ({ label: s.label, color: s.color })),
                    { label: `${t("m.target")} (${t("m.refill")}–FC)`, color: "var(--color-data-ok)", kind: "band" as const },
                  ]}
                />
              }
            >
              <TimeSeriesChart
                times={times}
                series={series}
                unit="% VWC"
                height={240}
                yDomain={niceExtent([...all, m.target_min, m.target_max, m.wilting_point], 0.06)}
                bands={[{ y0: m.target_min, y1: m.target_max, label: "target", color: "var(--color-data-ok)" }]}
                refLines={[
                  { y: m.field_capacity, label: "FC", color: "var(--color-data-ok)" },
                  { y: m.wilting_point, label: "PWP", color: "var(--color-data-crit)" },
                ]}
                ariaLabel={t("w.soilMoisture")}
              />
            </ChartFrame>
          );
        }}
      </Async>
    </Widget>
  );
}
