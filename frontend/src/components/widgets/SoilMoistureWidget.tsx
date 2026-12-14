import { useNavigate } from "react-router-dom";
import { useField, useMoisture } from "../../api/hooks";
import { fmt, fmtAge, fmtDateTime } from "../../lib/format";
import { useT } from "../../lib/i18n";
import { Sparkline } from "../charts/Sparkline";
import { Async } from "../ui/States";
import { StatusLabel } from "../ui/Status";
import { Metric, Stat, Widget, type Span } from "../ui/Widget";

export function SoilMoistureWidget({ fieldId, span = 4 }: { fieldId?: number | null; span?: Span }) {
  const { t } = useT();
  const nav = useNavigate();
  const q = useMoisture(fieldId, 168);
  const f = useField(fieldId);
  const online = f.data?.sensors.filter((s) => s.status === "online").length ?? 0;
  return (
    <Widget
      title={`${t("w.soilMoisture")}${f.data ? ` · ${f.data.code}` : ""}`}
      span={span}
      meta={f.data && <StatusLabel status={f.data.moisture_status} />}
      menu={fieldId ? [{ label: t("common.details"), onSelect: () => nav(`/fields/${fieldId}`) }] : undefined}
    >
      <Async q={q}>
        {(m) => {
          const ages = f.data?.sensors.map((s) => s.age_h ?? Infinity) ?? [];
          const freshest = ages.length ? Math.min(...ages) : null;
          return (
            <div className="flex flex-1 flex-col gap-3">
              <div className="flex items-end justify-between gap-3">
                <Metric value={fmt(m.last, 1)} unit="% VWC" tone="water" label={t("m.rootZoneVwc")} />
                <div className="text-right">
                  <div className="tlabel">{t("m.target")}</div>
                  <div className="num text-sm text-text-1">
                    {fmt(m.target_min, 1)}–{fmt(m.target_max, 1)}
                    <span className="ml-1 text-xs text-text-3">%</span>
                  </div>
                </div>
              </div>
              <Sparkline
                values={m.root_zone.map((p) => p.value)}
                band={[m.target_min, m.target_max]}
                height={52}
                ariaLabel={`${t("m.rootZoneVwc")} 7 ${t("common.days")}: ${t("common.min")} ${fmt(m.min, 1)} %, ${t("common.max")} ${fmt(m.max, 1)} %, ${t("m.target")} ${fmt(m.target_min, 1)}–${fmt(m.target_max, 1)} %`}
              />
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
                <Stat k={`${t("common.min")} 7d`} v={fmt(m.min, 1)} unit="%" />
                <Stat k={`${t("common.max")} 7d`} v={fmt(m.max, 1)} unit="%" />
                <Stat k={t("m.lastMeasurement")} v={m.last_at ? fmtDateTime(m.last_at) : "—"} />
                <Stat k={t("w.sensorsOnline")} v={`${online}/${f.data?.sensors.length ?? "—"}`} tone={online === (f.data?.sensors.length ?? 0) ? "ok" : "warn"} />
              </dl>
              <p className="text-[11px] text-text-3">
                {t("common.source")}: {f.data?.sensors_used.join(", ") || "—"} · {t("common.updated")} {fmtAge(freshest === Infinity ? null : freshest)}
              </p>
            </div>
          );
        }}
      </Async>
    </Widget>
  );
}
