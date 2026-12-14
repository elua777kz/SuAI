import { BrainCircuit, Calculator, FileText, MessageSquareOff } from "lucide-react";
import type { ReactNode } from "react";
import { useAiAnalysis, useField, useRecommendation } from "../api/hooks";
import { ChartFrame, Legend } from "../components/charts/ChartFrame";
import { TimeSeriesChart } from "../components/charts/TimeSeriesChart";
import { niceExtent } from "../components/charts/timeAxis";
import { PageHeader, Select } from "../components/ui/Controls";
import { Async } from "../components/ui/States";
import { ActionLabel, StatusLabel } from "../components/ui/Status";
import { BentoGrid, KV, Metric, Widget } from "../components/ui/Widget";
import { fmt, fmtDay, fmtFullDate, fmtSigned, fmtTime, fmtVolume, fmtWeekday } from "../lib/format";
import { useT } from "../lib/i18n";
import { useSelection } from "../lib/selection";

/* Three kinds of output, always labelled:
 *  DETERMINISTIC  — FAO-56 calculations (authoritative)
 *  EXPERIMENTAL ML — statistical forecast, indigo
 *  TEMPLATE TEXT  — explanation generated from rules, not a language model */
function Kind({ kind }: { kind: "det" | "ml" | "tpl" }) {
  const { t } = useT();
  const map = {
    det: { icon: Calculator, label: "kind.det", cls: "text-text-1 border-border-strong" },
    ml: { icon: BrainCircuit, label: "kind.ml", cls: "text-data-ai border-data-ai/40" },
    tpl: { icon: FileText, label: "kind.tpl", cls: "text-text-2 border-border-strong" },
  }[kind];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-sm border px-1.5 py-0.5 text-[10px] uppercase tracking-[0.06em] ${map.cls}`}>
      <map.icon size={11} aria-hidden /> {t(map.label)}
    </span>
  );
}

function Details({ summary, children }: { summary: string; children: ReactNode }) {
  return (
    <details className="group border-t border-border/60 py-2 [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm text-text-2 hover:text-text-1">
        {summary}
        <span className="num text-text-3 transition-transform duration-[var(--duration-fast)] group-open:rotate-45">+</span>
      </summary>
      <div className="mt-2 text-sm leading-6 text-text-2">{children}</div>
    </details>
  );
}

export default function Ai() {
  const { t } = useT();
  const { fields, field, setField } = useSelection();
  const q = useAiAnalysis(field?.id);
  const rec = useRecommendation(field?.id);
  const fd = useField(field?.id);
  return (
    <>
      <PageHeader title={t("nav.ai")} sub={t("page.ai.sub")}>
        <Select label={t("top.field")} value={field?.id ?? 0} onChange={setField} options={fields.map((f) => ({ value: f.id, label: `${f.code} · ${f.name}` }))} className="w-56" hideLabel={false} />
      </PageHeader>
      <BentoGrid>
        <Widget title={`${t("w.irrigationDemand")} · ${field?.code ?? ""}`} span={4} meta={<Kind kind="det" />}>
          <Async q={rec}>
            {(r) => (
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <ActionLabel action={r.action} />
                  <span className="num text-xs text-text-3">{r.window_start ? `${fmtTime(r.window_start)}–${fmtTime(r.window_end!)}` : ""}</span>
                </div>
                <Metric value={r.volume_m3 ? fmtVolume(r.volume_m3) : "0"} unit="m³" tone={r.action === "irrigate" ? "water" : undefined} />
                <dl>
                  <KV k={`Dr (${t(`source.${r.depletion_source}`)})`} v={fmt(r.depletion_mm, 1)} unit="mm" />
                  <KV k="RAW / TAW" v={`${fmt(r.raw_mm, 1)} / ${fmt(r.taw_mm, 0)}`} unit="mm" />
                  <KV k={t("m.cropDemand")} v={fmt(r.etc_next_24h_mm, 1)} unit="mm" />
                  <KV k={t("m.rainNext")} v={fmt(r.rain_next_24h_mm, 1)} unit="mm" />
                  <KV k={t("m.efficiency")} v={fmt(r.application_efficiency * 100, 0)} unit="%" />
                </dl>
              </div>
            )}
          </Async>
        </Widget>
        <Widget title={t("common.summary")} span={4} meta={<Kind kind="tpl" />}>
          <Async q={q}>
            {(a) => (
              <div className="flex flex-col gap-2 text-sm leading-6 text-text-2">
                {a.explanation.map((e) => {
                  const [k, v] = e.split(":");
                  if (k === "action") return <p key={e} className="text-text-1">→ {t(`action.${v}`)}</p>;
                  if (k === "reason") return <p key={e}>— {t(`rec.${v}`)}</p>;
                  if (k === "depletion_source")
                    return (
                      <p key={e}>
                        — Dr: {t(`source.${v}`)}
                        {v === "sensor" ? ` (${fd.data?.sensors_used.join(", ")})` : ""}
                      </p>
                    );
                  if (k === "model_sensor_difference_mm")
                    return (
                      <p key={e}>
                        — {t("source.sensor")} − {t("source.model")}: <span className="num text-text-1">{fmtSigned(Number(v), 1)} mm</span>
                      </p>
                    );
                  return null;
                })}
                {rec.data?.warnings.map((w) => (
                  <p key={w} className="text-data-warn">
                    ⚠ {t(`warn.${w}`)}
                  </p>
                ))}
              </div>
            )}
          </Async>
        </Widget>
        <Widget title={t("ai.dataQuality")} span={4}>
          <Async q={q}>
            {(a) => {
              const dq = a.data_quality;
              return (
                <dl>
                  <KV k={t("ai.weatherDays")} v={String(dq.weather_days)} />
                  <KV k={t("common.source")} v={String(dq.weather_source)} />
                  <KV k={t("w.sensorsOnline")} v={`${dq.sensors_online}/${dq.sensors_total}`} tone={dq.sensors_online === dq.sensors_total ? "ok" : "warn"} />
                  <KV k="Dr source" v={t(`source.${dq.depletion_source}`)} />
                  <KV k={t("ai.sensorMinusModel")} v={dq.model_sensor_difference_mm === null ? "—" : fmtSigned(Number(dq.model_sensor_difference_mm), 1)} unit="mm" tone={Math.abs(Number(dq.model_sensor_difference_mm ?? 0)) > 15 ? "warn" : undefined} />
                  <KV k={t("m.validation")} v={<StatusLabel status={a.validation_status} label={t(`val.${a.validation_status}`)} />} />
                </dl>
              );
            }}
          </Async>
        </Widget>
        <Widget title={`ET₀ · ${t("m.actual")} ${t("common.vs")} ${t("m.predicted")} (hold-out)`} span={8} meta={<Kind kind="ml" />}>
          <Async q={q} empty={(a) => a.backtest.length === 0}>
            {(a) => {
              const times = a.backtest.map((b) => new Date(`${b.date}T12:00:00Z`));
              return (
                <ChartFrame
                  summary={`Hold-out ${a.backtest.length} days: MAE ${fmt(a.metrics[0]?.mae, 2)} mm vs persistence ${fmt(a.metrics[0]?.baseline_mae, 2)} mm.`}
                  rows={a.backtest.map((b) => ({ date: b.date, actual: b.actual, predicted: b.predicted, baseline: b.baseline, error: +(b.predicted - b.actual).toFixed(3) }))}
                  columns={[
                    { key: "date", label: t("common.day"), align: "left", format: (v) => fmtDay(String(v)) },
                    { key: "actual", label: t("m.actual"), format: (v) => fmt(v as number, 2) },
                    { key: "predicted", label: t("m.predicted"), format: (v) => fmt(v as number, 2) },
                    { key: "baseline", label: t("m.baseline"), format: (v) => fmt(v as number, 2) },
                    { key: "error", label: "Δ", format: (v) => fmtSigned(v as number, 2) },
                  ]}
                  csvName={`suai-et0-backtest-${field?.id}`}
                  legend={
                    <Legend
                      items={[
                        { label: t("m.actual"), color: "var(--color-text-1)" },
                        { label: t("m.predicted"), color: "var(--color-data-ai)" },
                        { label: t("m.baseline"), color: "var(--color-text-3)", kind: "dash" },
                      ]}
                    />
                  }
                >
                  <TimeSeriesChart
                    times={times}
                    series={[
                      { key: "a", label: t("m.actual"), color: "var(--color-text-1)", values: a.backtest.map((b) => b.actual), width: 2, digits: 2 },
                      { key: "p", label: t("m.predicted"), color: "var(--color-data-ai)", values: a.backtest.map((b) => b.predicted), digits: 2 },
                      { key: "b", label: t("m.baseline"), color: "var(--color-text-3)", values: a.backtest.map((b) => b.baseline), dashed: true, width: 1.25, digits: 2 },
                    ]}
                    unit="mm/d"
                    height={220}
                    yDomain={niceExtent(a.backtest.flatMap((b) => [b.actual, b.predicted, b.baseline]))}
                    ariaLabel="ET₀ backtest"
                  />
                </ChartFrame>
              );
            }}
          </Async>
        </Widget>
        <Widget title={`${t("m.modelVersion")} · ${t("m.validation")}`} span={4} meta={<Kind kind="ml" />}>
          <Async q={q}>
            {(a) => (
              <div className="flex flex-col gap-3">
                <div>
                  <div className="num text-sm text-data-ai">
                    {a.model} {a.model_version}
                  </div>
                  <div className="num text-[11px] text-text-3">
                    data {a.data_fingerprint} · {a.trained_through ? fmtFullDate(a.trained_through) : "—"}
                  </div>
                </div>
                <StatusLabel status={a.validation_status} label={t(`val.${a.validation_status}`)} />
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-border">
                      {["+d", "MAE", "Persist.", "Skill", "n"].map((h) => (
                        <th key={h} scope="col" className="tlabel whitespace-nowrap py-1.5 pl-2 text-right font-normal first:pl-0 first:text-left">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {a.metrics.map((m) => (
                      <tr key={m.horizon_days} className="border-b border-border/50">
                        <td className="num py-1.5">+{m.horizon_days} d</td>
                        <td className="num whitespace-nowrap py-1.5 pl-2 text-right">{fmt(m.mae, 2)}</td>
                        <td className="num whitespace-nowrap py-1.5 pl-2 text-right text-text-3">{fmt(m.baseline_mae, 2)}</td>
                        <td className={`num whitespace-nowrap py-1.5 pl-2 text-right ${m.skill > 0.05 ? "text-data-ok" : "text-data-warn"}`}>{fmtSigned(m.skill * 100, 0)} %</td>
                        <td className="num whitespace-nowrap py-1.5 pl-2 text-right text-text-3">
                          {m.n_train}/{m.n_validation}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="text-[11px] leading-4 text-text-3">MAE in mm/d on the chronological 25 % hold-out. Persist. = persistence baseline (tomorrow = today). Skill = 1 − MAE / MAE(persistence). n = train/hold-out days.</p>
              </div>
            )}
          </Async>
        </Widget>
        <Widget title={`${t("m.demand")} · ${t("common.forecast")}`} span={6} meta={<span className="flex flex-wrap gap-1.5"><Kind kind="det" /><Kind kind="ml" /></span>}>
          <Async q={q}>
            {(a) => (
              <div className="-mx-3.5 overflow-x-auto">
                <table className="w-full min-w-[460px] border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      {[t("common.day"), "ET₀ FAO-56", "ET₀ ML", "±95 %", "m³ FAO-56", "m³ ML"].map((h, i) => (
                        <th key={h} scope="col" className={`tlabel whitespace-nowrap px-3 py-2 font-normal ${i ? "text-right" : "text-left"}`}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {a.predictions.map((p) => (
                      <tr key={p.date} className="border-b border-border/50 last:border-0">
                        <td className="num px-3 py-2 text-text-2">
                          {fmtWeekday(p.date)} {fmtDay(p.date)}
                        </td>
                        <td className="num px-3 py-2 text-right">{fmt(p.et0_physical, 2)}</td>
                        <td className="num px-3 py-2 text-right text-data-ai">{fmt(p.et0_ml, 2)}</td>
                        <td className="num px-3 py-2 text-right text-text-3">{p.et0_ml_interval95 === null ? "—" : `±${fmt(p.et0_ml_interval95, 2)}`}</td>
                        <td className="num px-3 py-2 text-right">{fmtVolume(p.demand_physical_m3)}</td>
                        <td className="num px-3 py-2 text-right text-data-ai">{fmtVolume(p.demand_ml_m3)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="px-3.5 pt-2 text-[11px] text-text-3">
                  {t("m.interval")}: 95th percentile of absolute hold-out errors; shown only when the hold-out has ≥ 10 days.
                </p>
              </div>
            )}
          </Async>
        </Widget>
        <Widget title={t("ai.methodology")} span={6}>
          <Async q={q}>
            {(a) => (
              <div className="flex flex-col">
                <ul className="mb-2 flex flex-col gap-1 text-sm text-text-2">
                  {a.limitations.map((l) => (
                    <li key={l}>— {t(`lim.${l}`)}</li>
                  ))}
                </ul>
                <Details summary="Reference evapotranspiration (ET₀)">
                  Daily FAO-56 Penman–Monteith (eq. 6) from hourly temperature, relative humidity (RHmax/RHmin), wind at 2 m and incoming shortwave radiation; net longwave radiation from eq. 39, G = 0.
                </Details>
                <Details summary="Root-zone water balance">
                  Dr,i = Dr,i−1 − Pe − I + ETc,adj (eq. 85), bounded by 0 and TAW = 1000 (θFC − θWP) Zr. RAW = p·TAW with p adjusted for ETc. Ks per eq. 84. When fresh sensors are inside the root zone, current depletion is taken from measured VWC.
                </Details>
                <Details summary="Recommendation">
                  Irrigate when Dr ≥ RAW now or within 24 h at forecast ETc; net depth refills to field capacity minus forecast rain; gross = net / application efficiency; duration = volume / configured flow rate; window = lowest wind and radiation hours in the next 24 h.
                </Details>
                <Details summary="Experimental ML forecaster">
                  Direct ridge regressions (horizons 1–3 d) on the last complete day's weather and ET₀. Validated chronologically against persistence. It never changes the recommendation.
                </Details>
              </div>
            )}
          </Async>
        </Widget>
        <Widget title={t("ai.assistant")} span={12}>
          <div className="flex items-start gap-3 text-sm text-text-2">
            <MessageSquareOff size={18} strokeWidth={1.5} className="mt-0.5 shrink-0 text-text-3" aria-hidden />
            <div>
              <p className="text-text-1">{t("ai.noLlm")}</p>
              <p className="mt-1 text-text-3">
                {t("ai.noLlmHint")}
              </p>
            </div>
          </div>
        </Widget>
      </BentoGrid>
    </>
  );
}
