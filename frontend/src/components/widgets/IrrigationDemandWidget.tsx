import { AlertTriangle } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useField, useRecommendation } from "../../api/hooks";
import { fmt, fmtTime, fmtVolume } from "../../lib/format";
import { useT } from "../../lib/i18n";
import { Async } from "../ui/States";
import { ActionLabel } from "../ui/Status";
import { Metric, Stat, Widget, type Span } from "../ui/Widget";

export function IrrigationDemandWidget({ fieldId, span = 4 }: { fieldId?: number | null; span?: Span }) {
  const { t } = useT();
  const nav = useNavigate();
  const q = useRecommendation(fieldId);
  const f = useField(fieldId);
  return (
    <Widget
      title={`${t("w.irrigationDemand")}${f.data ? ` · ${f.data.code}` : ""}`}
      span={span}
      meta={q.data && <ActionLabel action={q.data.action} />}
      menu={[{ label: t("nav.planner"), onSelect: () => nav("/planner") }]}
    >
      <Async q={q}>
        {(r) => (
          <div className="flex flex-1 flex-col gap-3">
            <div className="grid grid-cols-2 gap-3">
              <Metric value={r.volume_m3 > 0 ? fmtVolume(r.volume_m3) : "0"} unit="m³" tone={r.action === "irrigate" ? "water" : undefined} label={t("m.recommended")} />
              <Metric
                size="md"
                value={r.duration_h === null ? "—" : fmt(r.duration_h, 1)}
                unit={r.duration_h === null ? undefined : t("common.hours")}
                label={t("m.duration")}
                className="pt-1.5 text-right"
              />
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
              <Stat k={t("m.netDepth")} v={fmt(r.net_depth_mm, 1)} unit="mm" />
              <Stat k={t("m.grossDepth")} v={fmt(r.gross_depth_mm, 1)} unit="mm" />
              <Stat k={t("m.window")} v={r.window_start && r.window_end ? `${fmtTime(r.window_start)}–${fmtTime(r.window_end)}` : "—"} />
              <Stat k={t("m.cropDemand")} v={fmt(r.etc_next_24h_mm, 1)} unit="mm" />
              <Stat k={`${t("m.depletion")} / ${t("m.raw")}`} v={`${fmt(r.depletion_mm, 1)} / ${fmt(r.raw_mm, 1)}`} unit="mm" />
              <Stat k={t("m.rainNext")} v={fmt(r.rain_next_24h_mm, 1)} unit="mm" tone={r.rain_next_24h_mm > 0 ? "rain" : undefined} />
            </dl>
            <ul className="flex flex-col gap-1 text-xs text-text-2">
              {r.reasons.map((x) => (
                <li key={x}>— {t(`rec.${x}`)}</li>
              ))}
              {r.warnings.map((w) => (
                <li key={w} className="flex gap-1.5 text-data-warn">
                  <AlertTriangle size={12} className="mt-0.5 shrink-0" aria-hidden />
                  {t(`warn.${w}`)}
                </li>
              ))}
            </ul>
            <p className="mt-auto text-[11px] text-text-3">{r.method} · Kc {fmt(r.crop_kc, 2)} · η {fmt(r.application_efficiency * 100, 0)} %</p>
          </div>
        )}
      </Async>
    </Widget>
  );
}
