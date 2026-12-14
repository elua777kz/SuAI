import { useWaterBalance } from "../../api/hooks";
import { fmt, fmtDay } from "../../lib/format";
import { useT } from "../../lib/i18n";
import { BarChart } from "../charts/BarChart";
import { ChartFrame, Legend } from "../charts/ChartFrame";
import { TimeSeriesChart } from "../charts/TimeSeriesChart";
import { Async } from "../ui/States";
import { Widget, type Span } from "../ui/Widget";

/** Root-zone depletion against RAW/TAW (with forecast), and daily water inputs vs ETc. */
export function WaterBalancePanel({ fieldId, span = 8 }: { fieldId: number; span?: Span }) {
  const { t } = useT();
  const q = useWaterBalance(fieldId, 30, 7);
  return (
    <Widget title={t("w.balanceChart")} span={span} meta={<span className="num">FAO-56 · mm</span>}>
      <Async q={q}>
        {(wb) => {
          const days = wb.days;
          const times = days.map((d) => new Date(`${d.date}T12:00:00Z`));
          const firstFc = days.findIndex((d) => d.is_forecast);
          const todayIdx = firstFc > 0 ? firstFc - 1 : days.length - 1;
          const hist = days.filter((d) => !d.is_forecast);
          const rows = days.map((d) => ({
            date: d.date,
            forecast: d.is_forecast ? "yes" : "",
            et0: d.et0,
            kc: d.kc,
            etc: d.etc_adj,
            rain: d.precipitation,
            effective_rain: d.effective_rain,
            irrigation: d.irrigation_mm,
            depletion: d.depletion,
            raw: d.raw,
            taw: d.taw,
            ks: d.ks,
            vwc_sensor: d.theta_sensor,
          }));
          const maxDr = Math.max(...days.map((d) => Math.max(d.taw, d.depletion)));
          return (
            <ChartFrame
              summary={`${t("m.depletion")} ${fmt(days[todayIdx]?.depletion, 1)} mm; RAW ${fmt(days[todayIdx]?.raw, 1)} mm; TAW ${fmt(days[todayIdx]?.taw, 0)} mm. ${t("common.forecast")} +7d: ${fmt(days.at(-1)?.depletion, 1)} mm.`}
              rows={rows}
              columns={[
                { key: "date", label: t("common.day"), align: "left", format: (v, r) => `${fmtDay(String(v))}${r.forecast ? " *" : ""}` },
                { key: "et0", label: "ET₀", format: (v) => fmt(v as number, 1) },
                { key: "etc", label: "ETc", format: (v) => fmt(v as number, 1) },
                { key: "effective_rain", label: t("m.rain"), format: (v) => fmt(v as number, 1) },
                { key: "irrigation", label: t("m.irrigation"), format: (v) => fmt(v as number, 1) },
                { key: "depletion", label: "Dr", format: (v) => fmt(v as number, 1) },
                { key: "raw", label: "RAW", format: (v) => fmt(v as number, 1) },
                { key: "ks", label: "Ks", format: (v) => fmt(v as number, 2) },
              ]}
              csvName={`suai-water-balance-${fieldId}`}
              legend={
                <Legend
                  items={[
                    { label: `${t("m.depletion")} (Dr)`, color: "var(--color-data-water)" },
                    { label: "RAW", color: "var(--color-data-warn)" },
                    { label: "TAW", color: "var(--color-data-crit)" },
                    { label: t("common.forecast"), color: "var(--color-text-2)", kind: "dash" },
                  ]}
                />
              }
            >
              <TimeSeriesChart
                times={times}
                series={[
                  { key: "dr", label: "Dr", color: "var(--color-data-water)", values: days.map((d) => d.depletion), area: true, width: 2 },
                  { key: "raw", label: "RAW", color: "var(--color-data-warn)", values: days.map((d) => d.raw), width: 1.25 },
                  { key: "taw", label: "TAW", color: "var(--color-data-crit)", values: days.map((d) => d.taw), width: 1.25 },
                ]}
                unit="mm"
                height={200}
                yDomain={[0, maxDr * 1.05]}
                forecastFrom={todayIdx}
                nowIndex={todayIdx}
                ariaLabel={t("w.balanceChart")}
              />
              <div className="mt-2 border-t border-border/60 pt-2">
                <Legend
                  items={[
                    { label: t("m.irrigation"), color: "var(--color-data-water)", kind: "box" },
                    { label: `${t("m.rain")} (eff.)`, color: "var(--color-data-rain)", kind: "box" },
                    { label: "ETc", color: "var(--color-text-2)" },
                  ]}
                />
                <BarChart
                  labels={hist.map((d) => fmtDay(d.date))}
                  series={[
                    { key: "irr", label: t("m.irrigation"), color: "var(--color-data-water)", values: hist.map((d) => d.irrigation_mm) },
                    { key: "rain", label: t("m.rain"), color: "var(--color-data-rain)", values: hist.map((d) => d.effective_rain) },
                  ]}
                  compare={{ label: "ETc", values: hist.map((d) => d.etc_adj) }}
                  unit="mm"
                  digits={1}
                  height={120}
                  ariaLabel={`${t("m.irrigation")} + ${t("m.rain")} vs ETc`}
                />
              </div>
            </ChartFrame>
          );
        }}
      </Async>
    </Widget>
  );
}
