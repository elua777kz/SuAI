import { useNavigate } from "react-router-dom";
import { useWaterAnalytics } from "../../api/hooks";
import { fmt, fmtDay, fmtSigned, fmtVolume, fmtWeekday, pctChange } from "../../lib/format";
import { useT } from "../../lib/i18n";
import { BarChart } from "../charts/BarChart";
import { Async } from "../ui/States";
import { Metric, Stat, Widget, type Span } from "../ui/Widget";

export function WaterConsumptionWidget({ farmId, span = 4 }: { farmId?: number | null; span?: Span }) {
  const { t } = useT();
  const nav = useNavigate();
  const q = useWaterAnalytics(farmId, 7);
  return (
    <Widget title={t("w.waterConsumption")} span={span} meta={<span className="num">7 {t("common.days")}</span>} menu={[{ label: t("nav.analytics"), onSelect: () => nav("/analytics") }]}>
      <Async q={q}>
        {(a) => {
          const n = a.fields[0]?.days.length ?? 0;
          const totals = Array.from({ length: n }, (_, i) => a.fields.reduce((s, f) => s + f.days[i].volume_m3, 0));
          const budget = a.fields.every((f) => f.daily_budget_m3 !== null) ? a.fields.reduce((s, f) => s + (f.daily_budget_m3 ?? 0), 0) : null;
          const today = totals[n - 1] ?? 0;
          const yday = totals[n - 2] ?? 0;
          const ch = pctChange(today, yday);
          const remaining = budget !== null ? budget - today : null;
          const dates = a.fields[0]?.days.map((d) => d.date) ?? [];
          return (
            <div className="flex flex-1 flex-col gap-3">
              <div className="flex items-end justify-between gap-3">
                <Metric value={fmtVolume(today)} unit="m³" label={t("common.today")} />
                <div className="text-right">
                  <div className="tlabel">{t("m.vsYesterday")}</div>
                  <div className="num text-sm text-text-1">{ch === null ? "—" : `${fmtSigned(ch, 0)} %`}</div>
                </div>
              </div>
              <BarChart
                labels={dates.map((d) => fmtWeekday(d))}
                tooltipLabels={dates.map((d) => `${fmtWeekday(d)} ${fmtDay(d)}`)}
                series={[{ key: "v", label: t("m.volume"), color: "var(--color-data-water)", values: totals }]}
                unit="m³"
                height={110}
                refLine={budget !== null ? { value: budget, label: t("m.budget"), color: "var(--color-data-warn)" } : undefined}
                highlight={(i) => i === n - 1}
                ariaLabel={`${t("w.waterConsumption")}: ${dates.map((d, i) => `${fmtDay(d)} ${fmt(totals[i], 0)} m³`).join(", ")}`}
              />
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
                <Stat k={t("m.budget")} v={budget === null ? t("m.noBudget") : fmtVolume(budget)} unit={budget === null ? undefined : "m³/d"} />
                <Stat k={remaining !== null && remaining < 0 ? t("m.overBudget") : t("m.remaining")} v={remaining === null ? "—" : fmtVolume(Math.abs(remaining))} unit="m³" tone={remaining !== null && remaining < 0 ? "crit" : undefined} />
                <Stat k={`${t("common.total")} 7d`} v={fmtVolume(a.total_m3)} unit="m³" />
                <Stat k={t("m.vsPrevious")} v={pctChange(a.total_m3, a.previous_total_m3) === null ? "—" : `${fmtSigned(pctChange(a.total_m3, a.previous_total_m3), 0)} %`} />
              </dl>
            </div>
          );
        }}
      </Async>
    </Widget>
  );
}
