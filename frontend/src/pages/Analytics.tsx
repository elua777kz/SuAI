import { useState } from "react";
import { Link } from "react-router-dom";
import { useWaterAnalytics } from "../api/hooks";
import { BarChart } from "../components/charts/BarChart";
import { ChartFrame, Legend } from "../components/charts/ChartFrame";
import { PageHeader, Segmented } from "../components/ui/Controls";
import { Async } from "../components/ui/States";
import { BentoGrid, Metric, Widget } from "../components/ui/Widget";
import { fmt, fmtDay, fmtSigned, fmtVolume, fmtWeekday, pctChange } from "../lib/format";
import { useT } from "../lib/i18n";
import { useSelection } from "../lib/selection";

export default function Analytics() {
  const { t } = useT();
  const { farm, fields } = useSelection();
  const [days, setDays] = useState(14);
  const q = useWaterAnalytics(farm?.id, days);
  return (
    <>
      <PageHeader title={t("nav.analytics")} sub={t("page.analytics.sub")}>
        <Segmented
          label={t("common.range")}
          value={days}
          onChange={setDays}
          options={[
            { value: 7, label: "7D" },
            { value: 14, label: "14D" },
            { value: 28, label: "28D" },
          ]}
        />
      </PageHeader>
      <Async q={q}>
        {(a) => {
          const n = a.fields[0]?.days.length ?? 0;
          const dates = a.fields[0]?.days.map((d) => d.date) ?? [];
          const totals = Array.from({ length: n }, (_, i) => a.fields.reduce((s, f) => s + f.days[i].volume_m3, 0));
          const budget = a.fields.every((f) => f.daily_budget_m3 !== null) ? a.fields.reduce((s, f) => s + (f.daily_budget_m3 ?? 0), 0) : null;
          const overDays = budget === null ? null : totals.filter((v) => v > budget).length;
          const ch = pctChange(a.total_m3, a.previous_total_m3);
          const area = fields.reduce((s, f) => s + f.area_ha, 0);
          return (
            <BentoGrid>
              <Widget title={`${t("common.total")} · ${days}D`} span={3}>
                <Metric value={fmtVolume(a.total_m3)} unit="m³" tone="water" />
                <p className="num mt-1 text-xs text-text-3">
                  {fmt(a.total_m3 / (area * 10 || 1), 1)} mm · {fmt(area, 1)} ha
                </p>
              </Widget>
              <Widget title={t("m.vsPrevious")} span={3}>
                <Metric value={ch === null ? "—" : fmtSigned(ch, 1)} unit="%" />
                <p className="num mt-1 text-xs text-text-3">
                  {fmtVolume(a.previous_total_m3)} m³ {t("common.vs").toLowerCase()} {fmtVolume(a.total_m3)} m³
                </p>
              </Widget>
              <Widget title={`${t("m.budget")} · ${t("common.day").toLowerCase()}`} span={3}>
                <Metric value={budget === null ? "—" : fmtVolume(budget)} unit="m³/d" />
                <p className="num mt-1 text-xs text-text-3">{budget === null ? t("m.noBudget") : `Σ ${a.fields.length} ${t("nav.fields").toLowerCase()}`}</p>
              </Widget>
              <Widget title={t("m.overBudget")} span={3}>
                <Metric value={overDays ?? "—"} unit={`/ ${n} ${t("common.days")}`} tone={overDays ? "warn" : "ok"} />
                <p className="num mt-1 text-xs text-text-3">{t("common.max")}: {fmtVolume(Math.max(...totals))} m³</p>
              </Widget>
              <Widget title={`${t("w.waterConsumption")} · ${farm?.name ?? ""}`} span={12}>
                <ChartFrame
                  summary={`${t("w.waterConsumption")}: Σ ${fmt(a.total_m3, 0)} m³ (${t("m.vsPrevious")} ${ch === null ? "—" : fmtSigned(ch, 1)} %)`}
                  rows={dates.map((d, i) => ({ date: d, total_m3: totals[i], ...Object.fromEntries(a.fields.map((f) => [f.field_code, f.days[i].volume_m3])) }))}
                  columns={[
                    { key: "date", label: t("common.day"), align: "left", format: (v) => fmtDay(String(v)) },
                    ...a.fields.map((f) => ({ key: f.field_code as never, label: f.field_code, format: (v: unknown) => fmt(v as number, 0) })),
                    { key: "total_m3", label: "Σ m³", format: (v) => fmt(v as number, 0) },
                  ]}
                  csvName={`suai-water-usage-${days}d`}
                  legend={
                    <Legend
                      items={[
                        { label: t("m.volume"), color: "var(--color-data-water)", kind: "box" },
                        ...(budget !== null ? [{ label: t("m.budget"), color: "var(--color-data-warn)" }] : []),
                      ]}
                    />
                  }
                >
                  <BarChart
                    labels={dates.map((d) => fmtDay(d))}
                    tooltipLabels={dates.map((d) => `${fmtWeekday(d)} ${fmtDay(d)}`)}
                    series={[{ key: "v", label: t("m.volume"), color: "var(--color-data-water)", values: totals }]}
                    refLine={budget !== null ? { value: budget, label: t("m.budget"), color: "var(--color-data-warn)" } : undefined}
                    unit="m³"
                    height={200}
                    ariaLabel={t("w.waterConsumption")}
                  />
                </ChartFrame>
              </Widget>
              <Widget title={`${t("common.field")} · ${t("m.volume")} / ${t("m.budget")}`} span={12}>
                <ul className="flex flex-col">
                  {a.fields.map((f) => {
                    const fch = pctChange(f.total_m3, f.previous_total_m3);
                    const over = f.daily_budget_m3 === null ? null : f.days.filter((d) => d.volume_m3 > (f.daily_budget_m3 ?? 0)).length;
                    const fieldMeta = fields.find((x) => x.id === f.field_id);
                    return (
                      <li key={f.field_id} className="grid grid-cols-1 items-center gap-x-6 gap-y-2 border-b border-border/50 py-3 last:border-0 md:grid-cols-[10rem_1fr_14rem]">
                        <div>
                          <Link to={`/fields/${f.field_id}`} className="num text-sm text-text-1 hover:text-data-water">
                            {f.field_code}
                          </Link>
                          <div className="text-xs text-text-3">
                            {fieldMeta ? `${t(`crop.${fieldMeta.crop}`)} · ${t(`method.${fieldMeta.irrigation_method}`)}` : ""}
                          </div>
                        </div>
                        <BarChart
                          labels={f.days.map((d) => fmtDay(d.date).split(" ")[0])}
                          tooltipLabels={f.days.map((d) => `${f.field_code} · ${fmtDay(d.date)}`)}
                          series={[{ key: "v", label: t("m.volume"), color: "var(--color-data-water)", values: f.days.map((d) => d.volume_m3) }]}
                          refLine={f.daily_budget_m3 !== null ? { value: f.daily_budget_m3, label: "", color: "var(--color-data-warn)" } : undefined}
                          unit="m³"
                          height={84}
                          maxLabels={7}
                          ariaLabel={`${f.field_code} ${t("w.usageHistory")}`}
                        />
                        <dl className="grid grid-cols-3 gap-2 text-right md:grid-cols-1 md:gap-0.5">
                          <div className="flex flex-col md:flex-row md:justify-between">
                            <dt className="text-[11px] text-text-3">{t("common.total")}</dt>
                            <dd className="num text-sm text-text-1">{fmtVolume(f.total_m3)} m³</dd>
                          </div>
                          <div className="flex flex-col md:flex-row md:justify-between">
                            <dt className="text-[11px] text-text-3">{t("m.vsPrevious")}</dt>
                            <dd className="num text-sm text-text-1">{fch === null ? "—" : `${fmtSigned(fch, 0)} %`}</dd>
                          </div>
                          <div className="flex flex-col md:flex-row md:justify-between">
                            <dt className="text-[11px] text-text-3">{t("m.overBudget")}</dt>
                            <dd className={`num text-sm ${over ? "text-data-warn" : "text-text-1"}`}>{over === null ? t("m.noBudget") : `${over} ${t("common.days")}`}</dd>
                          </div>
                        </dl>
                      </li>
                    );
                  })}
                </ul>
              </Widget>
            </BentoGrid>
          );
        }}
      </Async>
    </>
  );
}
