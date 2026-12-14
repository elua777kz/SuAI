import { Plus, SlidersHorizontal } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import type { Overview as OverviewT } from "../api/client";
import { useMeta, useOverview, useWaterAnalytics, useWeather } from "../api/hooks";
import { Sparkline } from "../components/charts/Sparkline";
import { WindowTimeline } from "../components/charts/WindowTimeline";
import { PageHeader } from "../components/ui/Controls";
import { Async, ErrorState, LoadingSkeleton } from "../components/ui/States";
import { ActionLabel, StatusLabel } from "../components/ui/Status";
import { BentoGrid, Metric, SlotCtx, Widget } from "../components/ui/Widget";
import { AiPredictionWidget } from "../components/widgets/AiPredictionWidget";
import { FieldsTable } from "../components/widgets/FieldsTable";
import { HeatmapWidget } from "../components/widgets/HeatmapWidget";
import { IrrigationDemandWidget } from "../components/widgets/IrrigationDemandWidget";
import { RootZoneWidget } from "../components/widgets/RootZoneWidget";
import { SensorNetworkWidget } from "../components/widgets/SensorNetworkWidget";
import { SoilMoistureWidget } from "../components/widgets/SoilMoistureWidget";
import { SystemHealthWidget } from "../components/widgets/SystemHealthWidget";
import { WaterConsumptionWidget } from "../components/widgets/WaterConsumptionWidget";
import { WeatherStationWidget } from "../components/widgets/WeatherStationWidget";
import { fmt, fmtSigned, fmtTime, fmtVolume, pctChange } from "../lib/format";
import { useT } from "../lib/i18n";
import { usePrefs } from "../lib/prefs";
import { useSelection } from "../lib/selection";

function KpiWater({ o }: { o: OverviewT }) {
  const { t } = useT();
  const a = useWaterAnalytics(o.farm.id, 14);
  const series = a.data ? Array.from({ length: a.data.fields[0]?.days.length ?? 0 }, (_, i) => a.data!.fields.reduce((s, f) => s + f.days[i].volume_m3, 0)) : [];
  const ch = pctChange(o.water_today_m3, o.water_yesterday_m3);
  const pct = o.water_budget_today_m3 ? (o.water_today_m3 / o.water_budget_today_m3) * 100 : null;
  return (
    <Widget title={t("w.waterToday")} span={3}>
      <div className="flex flex-wrap items-end justify-between gap-x-2 gap-y-1">
        <Metric value={fmtVolume(o.water_today_m3)} unit="m³" tone="water" />
        <div className="num pb-1 text-right text-xs text-text-3">
          {ch === null ? "—" : `${fmtSigned(ch, 0)} %`}
          <div className="text-[10px]">{t("m.vsYesterday")}</div>
        </div>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <div className="h-1 flex-1 rounded-[1px] bg-surface-2">
          <div className="h-1 rounded-[1px] bg-data-water" style={{ width: `${Math.min(100, pct ?? 0)}%` }} />
        </div>
        <span className="num text-[11px] text-text-3">{pct === null ? t("m.noBudget") : `${fmt(pct, 0)} % ${t("m.budget").toLowerCase()}`}</span>
      </div>
      <div className="mt-2">
        <Sparkline values={series} height={28} ariaLabel={`14 ${t("common.days")}`} />
      </div>
    </Widget>
  );
}

function KpiEt0({ o }: { o: OverviewT }) {
  const { t } = useT();
  const w = useWeather(o.farm.id, 0, 0, 14);
  const hist = (w.data?.days ?? []).filter((d) => !d.is_forecast).map((d) => d.et0);
  const fc = (w.data?.days ?? []).filter((d) => d.is_forecast);
  return (
    <Widget title={t("w.et0Today")} span={3} meta={<span className="num">FAO-56 PM</span>}>
      <div className="flex flex-wrap items-end justify-between gap-x-2 gap-y-1">
        <Metric value={fmt(o.et0_today, 1)} unit="mm/d" />
        <div className="num pb-1 text-right text-xs text-text-3">
          {fc[0] ? `${fmt(fc[0].et0, 1)} mm` : "—"}
          <div className="text-[10px]">{t("common.forecast")} +1d</div>
        </div>
      </div>
      <div className="mt-4">
        <Sparkline values={hist} height={28} color="var(--color-text-2)" ariaLabel={`ET₀ 14 ${t("common.days")}`} />
      </div>
    </Widget>
  );
}

function KpiFields({ o }: { o: OverviewT }) {
  const { t } = useT();
  const needs = o.fields.filter((f) => f.status !== "optimal");
  const crit = o.fields.filter((f) => f.status === "critical").length;
  return (
    <Widget title={t("w.fieldsAction")} span={3}>
      <div className="flex items-end justify-between">
        <Metric value={needs.length} unit={`/ ${o.fields.length}`} tone={crit ? "crit" : needs.length ? "warn" : "ok"} />
      </div>
      <ul className="mt-2 flex flex-col gap-1">
        {o.fields.map((f) => (
          <li key={f.id} className="flex items-center justify-between gap-2">
            <Link to={`/fields/${f.id}`} className="num text-xs text-text-2 hover:text-text-1">
              {f.code}
            </Link>
            <StatusLabel status={f.status} />
          </li>
        ))}
      </ul>
    </Widget>
  );
}

function KpiSensors({ o }: { o: OverviewT }) {
  const { t } = useT();
  const on = o.sensors.filter((s) => s.status === "online").length;
  const stale = o.sensors.filter((s) => s.status === "stale").length;
  const off = o.sensors.filter((s) => s.status === "offline").length;
  return (
    <Widget title={t("w.sensorsOnline")} span={3}>
      <Metric value={on} unit={`/ ${o.sensors.length}`} tone={off ? "warn" : "ok"} />
      <div className="mt-3 flex h-2 gap-[2px]" aria-hidden>
        {o.sensors.map((s) => (
          <span key={s.id} className={`flex-1 rounded-[1px] ${s.status === "online" ? "bg-data-ok" : s.status === "stale" ? "bg-data-warn" : "border border-text-3"}`} />
        ))}
      </div>
      <div className="num mt-2 flex gap-3 text-[11px] text-text-3">
        <span>
          <span className="text-data-warn">{stale}</span> {t("status.stale").toLowerCase()}
        </span>
        <span>
          <span className="text-text-1">{off}</span> {t("status.offline").toLowerCase()}
        </span>
      </div>
    </Widget>
  );
}

function Recommendations({ o }: { o: OverviewT }) {
  const { t } = useT();
  const meta = useMeta();
  const order = { irrigate: 0, monitor: 1, no_action: 2 } as const;
  const recs = [...o.recommendations].sort((a, b) => order[a.action] - order[b.action]);
  const code = (id: number) => o.fields.find((f) => f.id === id)?.code ?? "";
  return (
    <Widget title={t("w.recommendations")} span={4} meta={<span className="num">FAO-56</span>} bodyClassName="gap-0">
      <ul className="-my-1 flex flex-col">
        {recs.map((r) => (
          <li key={r.field_id} className="border-b border-border/50 py-2 last:border-0">
            <div className="flex items-center justify-between gap-2">
              <Link to={`/fields/${r.field_id}`} className="num text-sm text-text-1 hover:text-data-water">
                {code(r.field_id)}
              </Link>
              <ActionLabel action={r.action} />
            </div>
            <div className="num mt-1 flex flex-wrap gap-x-3 text-[11px] text-text-3">
              {r.action === "irrigate" ? (
                <>
                  <span>
                    <span className="text-data-water">{fmtVolume(r.volume_m3)}</span> m³
                  </span>
                  <span>{r.duration_h === null ? "— h" : `${fmt(r.duration_h, 1)} h`}</span>
                  {r.window_start && <span>{`${fmtTime(r.window_start)}–${fmtTime(r.window_end!)}`}</span>}
                </>
              ) : (
                <span>
                  Dr {fmt(r.depletion_mm, 0)} / RAW {fmt(r.raw_mm, 0)} mm
                </span>
              )}
              {r.warnings.length > 0 && <span className="text-data-warn">⚠ {r.warnings.length}</span>}
            </div>
          </li>
        ))}
      </ul>
      {meta.data && (
        <div className="mt-auto border-t border-border/60 pt-3">
          <div className="tlabel mb-1.5">
            {t("m.window")} · 36 {t("common.hours")}
          </div>
          <WindowTimeline
            now={meta.data.now}
            compact
            ariaLabel={`${t("m.window")}: ${recs.map((r) => `${code(r.field_id)} ${r.window_start ? `${fmtTime(r.window_start)}–${fmtTime(r.window_end!)}` : t(`action.${r.action}`)}`).join("; ")}`}
            rows={recs.map((r) => ({ id: r.field_id, label: code(r.field_id), start: r.window_start ?? null, end: r.window_end ?? null, action: r.action, volume: r.volume_m3 }))}
          />
        </div>
      )}
    </Widget>
  );
}

const DEFAULT_ORDER = ["kpi-water", "kpi-et0", "kpi-fields", "kpi-sensors", "heatmap", "recs", "soil", "rootzone", "demand", "fields", "sensors", "weather", "consumption", "ai", "health"];

export default function Overview() {
  const { t } = useT();
  const { farm, field } = useSelection();
  const { prefs, set } = usePrefs();
  const [editing, setEditing] = useState(false);
  const q = useOverview(farm?.id);
  const layout = useMemo(() => {
    const saved = prefs.layout;
    const order = saved ? [...saved.order.filter((id) => DEFAULT_ORDER.includes(id)), ...DEFAULT_ORDER.filter((id) => !saved.order.includes(id))] : DEFAULT_ORDER;
    return { order, hidden: saved?.hidden ?? [] };
  }, [prefs.layout]);

  if (!farm) return <LoadingSkeleton rows={4} height={300} />;

  const render = (id: string, o: OverviewT): ReactNode => {
    switch (id) {
      case "kpi-water":
        return <KpiWater o={o} />;
      case "kpi-et0":
        return <KpiEt0 o={o} />;
      case "kpi-fields":
        return <KpiFields o={o} />;
      case "kpi-sensors":
        return <KpiSensors o={o} />;
      case "heatmap":
        return <HeatmapWidget farmId={farm.id} span={8} />;
      case "recs":
        return <Recommendations o={o} />;
      case "soil":
        return <SoilMoistureWidget fieldId={field?.id} />;
      case "rootzone":
        return <RootZoneWidget fieldId={field?.id} />;
      case "demand":
        return <IrrigationDemandWidget fieldId={field?.id} />;
      case "fields":
        return (
          <Widget title={t("w.fields")} span={8}>
            <FieldsTable fields={o.fields} />
          </Widget>
        );
      case "sensors":
        return <SensorNetworkWidget farmId={farm.id} />;
      case "weather":
        return <WeatherStationWidget farmId={farm.id} />;
      case "consumption":
        return <WaterConsumptionWidget farmId={farm.id} />;
      case "ai":
        return <AiPredictionWidget fieldId={field?.id} />;
      case "health":
        return <SystemHealthWidget span={12} strip />;
    }
    return null;
  };
  const visible = layout.order.filter((id) => !layout.hidden.includes(id));
  const move = (id: string, dir: -1 | 1) => {
    const vis = [...visible];
    const i = vis.indexOf(id);
    const j = i + dir;
    if (j < 0 || j >= vis.length) return;
    [vis[i], vis[j]] = [vis[j], vis[i]];
    set({ layout: { order: [...vis, ...layout.order.filter((x) => layout.hidden.includes(x))], hidden: layout.hidden } });
  };
  const titleOf = (id: string) =>
    ({
      "kpi-water": "w.waterToday",
      "kpi-et0": "w.et0Today",
      "kpi-fields": "w.fieldsAction",
      "kpi-sensors": "w.sensorsOnline",
      heatmap: "w.heatmap",
      recs: "w.recommendations",
      soil: "w.soilMoisture",
      rootzone: "w.rootZone",
      demand: "w.irrigationDemand",
      fields: "w.fields",
      sensors: "w.sensorNetwork",
      weather: "w.weatherStation",
      consumption: "w.waterConsumption",
      ai: "w.aiPrediction",
      health: "w.systemHealth",
    })[id] ?? id;

  return (
    <>
      <PageHeader title={farm.name} sub={`${farm.region} · ${fmt(farm.total_area_ha, 1)} ha · ${farm.field_count} ${t("nav.fields").toLowerCase()} · ${t("page.overview.sub")}`}>
        {editing && (
          <button type="button" onClick={() => set({ layout: null })} className="min-h-8 rounded-md border border-border px-3 text-xs text-text-2 hover:text-text-1">
            {t("common.reset")}
          </button>
        )}
        <button
          type="button"
          onClick={() => setEditing((e) => !e)}
          aria-pressed={editing}
          className="inline-flex min-h-8 items-center gap-2 rounded-md border border-border px-3 text-xs text-text-2 hover:border-border-strong hover:text-text-1 aria-pressed:border-data-water aria-pressed:text-data-water"
        >
          <SlidersHorizontal size={14} strokeWidth={1.5} aria-hidden />
          {editing ? t("common.done") : t("common.customize")}
        </button>
      </PageHeader>
      {editing && layout.hidden.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-md border border-dashed border-border-strong p-2">
          <span className="tlabel px-1">{t("common.hidden")}</span>
          {layout.hidden.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => set({ layout: { order: layout.order, hidden: layout.hidden.filter((x) => x !== id) } })}
              className="inline-flex items-center gap-1 rounded-sm border border-border px-2 py-1 text-xs text-text-2 hover:text-text-1"
            >
              <Plus size={12} aria-hidden /> {t(titleOf(id))}
            </button>
          ))}
        </div>
      )}
      <Async q={q} skeleton={<LoadingSkeleton rows={4} height={300} />}>
        {(o) => (
          <BentoGrid>
            {visible.map((id, i) => (
              <SlotCtx.Provider
                key={id}
                value={
                  editing
                    ? {
                        onUp: i > 0 ? () => move(id, -1) : undefined,
                        onDown: i < visible.length - 1 ? () => move(id, 1) : undefined,
                        onHide: () => set({ layout: { order: layout.order, hidden: [...layout.hidden, id] } }),
                        labels: { up: t("common.moveUp"), down: t("common.moveDown"), hide: t("common.hide") },
                      }
                    : null
                }
              >
                {render(id, o)}
              </SlotCtx.Provider>
            ))}
          </BentoGrid>
        )}
      </Async>
      {q.isError && !q.data && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
    </>
  );
}
