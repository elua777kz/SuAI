import { ChevronLeft } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { useActivity, useField, useWaterAnalytics, useWeather } from "../api/hooks";
import { BarChart } from "../components/charts/BarChart";
import { DepthProfile } from "../components/charts/DepthProfile";
import { Async, ErrorState, LoadingSkeleton } from "../components/ui/States";
import { StatusLabel } from "../components/ui/Status";
import { BentoGrid, Widget } from "../components/ui/Widget";
import { ActivityList } from "../components/widgets/ActivityList";
import { AiPredictionWidget } from "../components/widgets/AiPredictionWidget";
import { HeatmapWidget } from "../components/widgets/HeatmapWidget";
import { IrrigationDemandWidget } from "../components/widgets/IrrigationDemandWidget";
import { MoistureTimeline } from "../components/widgets/MoistureTimeline";
import { RootZoneWidget } from "../components/widgets/RootZoneWidget";
import { WaterBalancePanel } from "../components/widgets/WaterBalancePanel";
import { fmt, fmtAge, fmtDay, fmtFullDate, fmtVolume, fmtWeekday } from "../lib/format";
import { useT } from "../lib/i18n";
import { usePrefs } from "../lib/prefs";
import { useSelection } from "../lib/selection";

const DEPTH_COLORS = ["var(--color-depth-1)", "var(--color-depth-2)", "var(--color-depth-3)"];

function HeaderFact({ k, v }: { k: string; v: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="tlabel truncate">{k}</dt>
      <dd className="mt-0.5 truncate text-sm text-text-1">{v}</dd>
    </div>
  );
}

export default function FieldDetail() {
  const { id } = useParams();
  const fieldId = Number(id);
  const { t } = useT();
  const { set } = usePrefs();
  const { farm } = useSelection();
  const q = useField(fieldId);
  const f = q.data;
  const usage = useWaterAnalytics(f?.farm_id, 14);
  const weather = useWeather(f?.farm_id, 0, 0, 1);
  const acts = useActivity({ fieldId, limit: 12 });

  // keep the global selector in sync with the field being viewed
  useEffect(() => {
    if (f) set({ farmId: f.farm_id, fieldId: f.id });
  }, [f, set]);

  if (q.isLoading) return <LoadingSkeleton rows={5} height={400} />;
  if (q.isError || !f) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;

  const fu = usage.data?.fields.find((x) => x.field_id === f.id);
  const fc = (weather.data?.days ?? []).filter((d) => d.is_forecast || d.date === weather.data?.days.filter((x) => !x.is_forecast).at(-1)?.date);
  const tMin = Math.min(...fc.map((d) => d.t_min));
  const tMax = Math.max(...fc.map((d) => d.t_max));

  return (
    <>
      <div className="mb-4">
        <Link to="/fields" className="mb-2 inline-flex items-center gap-1 text-xs text-text-3 hover:text-text-1">
          <ChevronLeft size={14} aria-hidden /> {t("nav.fields")}
        </Link>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="text-[22px] font-semibold leading-8 tracking-[-0.01em] md:text-page">
            <span className="num mr-2 text-text-3">{f.code}</span>
            {f.name}
          </h1>
          <StatusLabel status={f.status} className="text-sm" />
          {f.status_reasons.length > 0 && <span className="text-xs text-text-3">{f.status_reasons.map((r) => t(`reason.${r}`)).join(" · ")}</span>}
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-3 rounded-[var(--radius-card)] border border-border bg-surface px-3.5 py-3 sm:grid-cols-4 xl:grid-cols-8">
          <HeaderFact k={t("m.crop")} v={t(`crop.${f.crop}`)} />
          <HeaderFact k={t("m.stage")} v={`${t(`stage.${f.stage}`)} · D${f.days_after_planting}`} />
          <HeaderFact k={t("m.area")} v={<span className="num">{fmt(f.area_ha, 1)} ha</span>} />
          <HeaderFact k={t("m.soil")} v={t(`soil.${f.soil}`)} />
          <HeaderFact k={t("m.method")} v={t(`method.${f.irrigation_method}`)} />
          <HeaderFact k={t("m.flowRate")} v={<span className="num">{f.flow_rate_m3h === null ? "—" : `${fmt(f.flow_rate_m3h)} m³/h`}</span>} />
          <HeaderFact k={t("m.planting")} v={fmtFullDate(f.planting_date)} />
          <HeaderFact k={t("m.location")} v={<span className="num">{`${fmt(f.latitude, 3)}° N, ${fmt(f.longitude, 3)}° E`}</span>} />
        </dl>
        <p className="mt-1.5 text-[11px] text-text-3">
          {f.farm_name}
          {farm?.is_demo ? ` · ${t("top.demo")}` : ""} · {t("common.source")}: {t(`source.${f.depletion_source}`)}
        </p>
      </div>
      <BentoGrid>
        <MoistureTimeline fieldId={f.id} span={8} />
        <Widget title={t("w.depthProfile")} span={4}>
          <DepthProfile
            points={f.sensors.map((s, i) => ({ depth: s.depth_cm, value: s.status === "offline" ? null : s.last_value, color: DEPTH_COLORS[i % 3] }))}
            refill={f.theta_refill}
            fc={f.theta_fc}
            wp={f.theta_wp}
            rootDepthCm={f.root_depth_m * 100}
            height={210}
            ariaLabel={`${t("w.depthProfile")}: ${f.sensors.map((s) => `${s.depth_cm} cm ${s.last_value === null || s.status === "offline" ? t("m.noReading") : `${fmt(s.last_value, 1)} %`}`).join(", ")}`}
            labels={{ refill: t("m.refill"), fc: "FC", root: t("m.rootDepth"), noData: t("status.offline") }}
          />
          <ul className="mt-2 flex flex-col">
            {f.sensors.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-2 border-t border-border/50 py-1.5 text-xs">
                <span className="num text-text-2">{s.code}</span>
                <span className="num text-text-3">{fmtAge(s.age_h)}</span>
                <StatusLabel status={s.status} />
              </li>
            ))}
          </ul>
        </Widget>
        <WaterBalancePanel fieldId={f.id} span={8} />
        <RootZoneWidget fieldId={f.id} span={4} />
        <IrrigationDemandWidget fieldId={f.id} span={4} />
        <Widget title={t("w.weatherForecast")} span={4} meta={<span className="num">{weather.data?.source}</span>}>
          <Async q={weather}>
            {() => (
              <ul className="flex flex-col">
                {fc.map((d) => (
                  <li key={d.date} className="grid grid-cols-[3.2rem_1fr_auto] items-center gap-3 border-b border-border/50 py-1.5 last:border-0">
                    <span className="num text-xs text-text-2">
                      {fmtWeekday(d.date)} <span className="text-text-3">{fmtDay(d.date).split(" ")[0]}</span>
                    </span>
                    <span className="relative h-1.5 rounded-[1px] bg-surface-2" aria-hidden>
                      <span
                        className="absolute inset-y-0 rounded-[1px] bg-data-warn/80"
                        style={{ left: `${((d.t_min - tMin) / (tMax - tMin || 1)) * 100}%`, right: `${100 - ((d.t_max - tMin) / (tMax - tMin || 1)) * 100}%` }}
                      />
                    </span>
                    <span className="num text-right text-xs">
                      <span className="text-text-3">{fmt(d.t_min, 0)}°</span>/<span className="text-text-1">{fmt(d.t_max, 0)}°</span>
                      <span className="ml-2 text-data-water">{fmt(d.et0, 1)}</span>
                      <span className="text-text-3"> mm</span>
                      {d.precipitation > 0 && <span className="ml-2 text-data-rain">{fmt(d.precipitation, 1)} mm</span>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Async>
        </Widget>
        <Widget title={t("w.usageHistory")} span={4} meta={<span className="num">14 {t("common.days")}</span>}>
          <Async q={usage}>
            {() =>
              fu ? (
                <div className="flex flex-col gap-2">
                  <div className="num text-metric-sm">
                    {fmtVolume(fu.total_m3)}
                    <span className="unit">m³</span>
                    <span className="ml-2 text-xs text-text-3">
                      {t("common.vs")} {fmtVolume(fu.previous_total_m3)} m³
                    </span>
                  </div>
                  <BarChart
                    labels={fu.days.map((d) => fmtDay(d.date).split(" ")[0])}
                    tooltipLabels={fu.days.map((d) => fmtDay(d.date))}
                    series={[{ key: "v", label: t("m.volume"), color: "var(--color-data-water)", values: fu.days.map((d) => d.volume_m3) }]}
                    refLine={fu.daily_budget_m3 ? { value: fu.daily_budget_m3, label: t("m.budget"), color: "var(--color-data-warn)" } : undefined}
                    unit="m³"
                    height={140}
                    ariaLabel={`${t("w.usageHistory")} ${f.code}`}
                  />
                </div>
              ) : null
            }
          </Async>
        </Widget>
        <AiPredictionWidget fieldId={f.id} span={4} />
        <HeatmapWidget farmId={f.farm_id} fieldId={f.id} span={8} />
        <Widget title={t("w.activity")} span={4}>
          <Async q={acts}>{(a) => <ActivityList items={a} max={8} />}</Async>
        </Widget>
      </BentoGrid>
    </>
  );
}
