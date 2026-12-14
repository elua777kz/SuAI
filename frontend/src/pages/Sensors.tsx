import { X } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import type { Sensor } from "../api/client";
import { useMoisture, useSensors } from "../api/hooks";
import { Sparkline } from "../components/charts/Sparkline";
import { PageHeader, Segmented } from "../components/ui/Controls";
import { Async } from "../components/ui/States";
import { StatusLabel } from "../components/ui/Status";
import { BentoGrid, KV, Widget } from "../components/ui/Widget";
import { SensorNetworkWidget } from "../components/widgets/SensorNetworkWidget";
import { cx } from "../lib/cx";
import { fmt, fmtAge, fmtDateTime } from "../lib/format";
import { useT } from "../lib/i18n";
import { useSelection } from "../lib/selection";
import { useState } from "react";

function Battery({ pct }: { pct: number | null }) {
  const { t } = useT();
  if (pct === null) return <span className="text-xs text-text-3">{t("common.notSupported")}</span>;
  const tone = pct < 20 ? "bg-data-crit" : pct < 40 ? "bg-data-warn" : "bg-data-ok";
  return (
    <span className="inline-flex items-center justify-end gap-2">
      <span className="relative h-2 w-8 rounded-[1px] border border-text-3" aria-hidden>
        <span className={cx("absolute inset-y-0 left-0", tone)} style={{ width: `${pct}%` }} />
      </span>
      <span className={cx("num w-9 text-right", pct < 20 ? "text-data-crit" : "text-text-1")}>{fmt(pct)} %</span>
    </span>
  );
}

function Signal({ dbm }: { dbm: number | null }) {
  if (dbm === null) return <span className="text-text-3">—</span>;
  const bars = dbm > -75 ? 4 : dbm > -85 ? 3 : dbm > -95 ? 2 : 1;
  return (
    <span className="inline-flex items-center justify-end gap-2">
      <span className="flex items-end gap-[2px]" aria-hidden>
        {[1, 2, 3, 4].map((b) => (
          <span key={b} className={cx("w-[3px] rounded-[1px]", b <= bars ? "bg-text-1" : "bg-border-strong")} style={{ height: 3 + b * 2.5 }} />
        ))}
      </span>
      <span className="num w-16 text-right">{fmt(dbm)} dBm</span>
    </span>
  );
}

function SensorDetail({ s, onClose }: { s: Sensor; onClose: () => void }) {
  const { t } = useT();
  const [hours, setHours] = useState(168);
  const m = useMoisture(s.field_id, hours);
  const series = m.data?.series.find((x) => x.sensor_code === s.code);
  const values = series?.points.map((p) => p.value) ?? [];
  const missing = values.filter((v) => v === null).length;
  return (
    <Widget
      title={s.code}
      span={4}
      meta={<StatusLabel status={s.status} />}
      actions={
        <button type="button" onClick={onClose} aria-label={t("common.close")} className="grid size-7 place-items-center rounded-sm text-text-3 hover:bg-surface-2 hover:text-text-1">
          <X size={14} />
        </button>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-end justify-between">
          <div className="num text-metric font-medium text-data-water">
            {fmt(s.last_value, 1)}
            <span className="unit">% VWC</span>
          </div>
          <Segmented
            label={t("common.range")}
            size="xs"
            value={hours}
            onChange={setHours}
            options={[
              { value: 72, label: "3D" },
              { value: 168, label: "7D" },
              { value: 720, label: "30D" },
            ]}
          />
        </div>
        <Sparkline values={values} height={70} band={m.data ? [m.data.target_min, m.data.target_max] : undefined} ariaLabel={`${s.code}: ${values.length} h, ${missing} h ${t("m.noReading")}`} />
        <dl>
          <KV k={t("common.field")} v={s.field_code} />
          <KV k={t("common.depth")} v={s.depth_cm} unit="cm" />
          <KV k={t("m.lastMeasurement")} v={s.last_reading_at ? fmtDateTime(s.last_reading_at) : "—"} />
          <KV k={t("common.updated")} v={fmtAge(s.age_h)} tone={s.status === "online" ? undefined : s.status === "stale" ? "warn" : "crit"} />
          <KV k={`${t("m.noReading")} (${hours / 24}d)`} v={missing} unit="h" tone={missing ? "warn" : undefined} />
          <KV k={t("m.battery")} v={<Battery pct={s.battery_pct} />} />
          <KV k={t("m.signal")} v={<Signal dbm={s.signal_dbm} />} />
        </dl>
      </div>
    </Widget>
  );
}

export default function Sensors() {
  const { t } = useT();
  const { farm } = useSelection();
  const [params, setParams] = useSearchParams();
  const [filter, setFilter] = useState<"all" | "online" | "stale" | "offline">("all");
  const q = useSensors(farm?.id);
  const selected = q.data?.find((s) => s.code === params.get("sensor")) ?? null;
  return (
    <>
      <PageHeader title={t("nav.sensors")} sub={t("page.sensors.sub")}>
        <Segmented
          label={t("common.status")}
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: t("common.all") },
            { value: "online", label: t("status.online") },
            { value: "stale", label: t("status.stale") },
            { value: "offline", label: t("status.offline") },
          ]}
        />
      </PageHeader>
      <BentoGrid>
        {selected ? <SensorDetail s={selected} onClose={() => setParams({})} /> : <SensorNetworkWidget farmId={farm?.id} span={4} />}
        <Widget title={`${t("nav.sensors")} · ${farm?.name ?? ""}`} span={8}>
          <Async q={q}>
            {(list) => (
              <div className="-mx-3.5 overflow-x-auto">
                <table className="w-full min-w-[680px] border-collapse text-sm [&_td]:whitespace-nowrap">
                  <thead>
                    <tr className="border-b border-border">
                      {[t("common.field"), "ID", t("common.depth"), t("common.status"), t("m.vwc"), t("common.updated"), t("m.battery"), t("m.signal")].map((h, i) => (
                        <th key={h} scope="col" className={cx("tlabel whitespace-nowrap px-3 py-2 font-normal", i >= 4 ? "text-right" : "text-left")}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {list
                      .filter((s) => filter === "all" || s.status === filter)
                      .map((s) => (
                        <tr
                          key={s.id}
                          className={cx("cursor-pointer border-b border-border/50 last:border-0 hover:bg-surface-2/60", selected?.id === s.id && "bg-surface-2")}
                          onClick={() => setParams({ sensor: s.code })}
                        >
                          <td className="num px-3 py-2 text-text-2">{s.field_code}</td>
                          <td className="px-3 py-2">
                            <button type="button" onClick={() => setParams({ sensor: s.code })} className="num text-text-1 hover:text-data-water">
                              {s.code}
                            </button>
                          </td>
                          <td className="num px-3 py-2 text-text-2">{s.depth_cm} cm</td>
                          <td className="px-3 py-2">
                            <StatusLabel status={s.status} />
                          </td>
                          <td className="num px-3 py-2 text-right">{s.status === "offline" ? "—" : `${fmt(s.last_value, 1)} %`}</td>
                          <td className={cx("num px-3 py-2 text-right", s.status !== "online" && "text-data-warn")}>{fmtAge(s.age_h)}</td>
                          <td className="px-3 py-2 text-right">
                            <Battery pct={s.battery_pct} />
                          </td>
                          <td className="px-3 py-2 text-right text-xs">
                            <Signal dbm={s.signal_dbm} />
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </Async>
        </Widget>
      </BentoGrid>
    </>
  );
}
