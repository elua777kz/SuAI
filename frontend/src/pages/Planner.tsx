import { AlertTriangle } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useEvents, useHeatmap, useMeta, useOverview } from "../api/hooks";
import { BarChart } from "../components/charts/BarChart";
import { WindowTimeline } from "../components/charts/WindowTimeline";
import { isoLocalDay } from "../components/charts/timeAxis";
import { PageHeader } from "../components/ui/Controls";
import { Async } from "../components/ui/States";
import { ActionLabel } from "../components/ui/Status";
import { BentoGrid, Widget } from "../components/ui/Widget";
import { HeatmapWidget } from "../components/widgets/HeatmapWidget";
import { fmt, fmtDateTime, fmtDay, fmtTime, fmtVolume, fmtWeekday } from "../lib/format";
import { useT } from "../lib/i18n";
import { useSelection } from "../lib/selection";

export default function Planner() {
  const { t } = useT();
  const { farm } = useSelection();
  const meta = useMeta();
  const o = useOverview(farm?.id);
  const [day, setDay] = useState<string | null>(null);
  const hm = useHeatmap(farm?.id, null, 14);
  const ev = useEvents(farm?.id, null, 14);
  const selDay = day ?? hm.data?.days.at(-2)?.date ?? null;
  const dayRow = hm.data?.days.find((d) => d.date === selDay);
  const code = (id: number) => o.data?.fields.find((f) => f.id === id)?.code ?? String(id);

  return (
    <>
      <PageHeader title={t("nav.planner")} sub={t("page.planner.sub")} />
      <BentoGrid>
        <Widget title={t("w.recommendations")} span={12} meta={<span className="num">FAO-56 · {farm?.name}</span>}>
          <Async q={o}>
            {(ov) => {
              const recs = [...ov.recommendations].sort((a, b) => (a.action === "irrigate" ? -1 : 0) - (b.action === "irrigate" ? -1 : 0));
              return (
                <div className="flex flex-col gap-4">
                  <div className="-mx-3.5 overflow-x-auto">
                    <table className="w-full min-w-[860px] border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-border">
                          {[t("common.field"), t("common.actions"), "Dr / RAW", t("m.netDepth"), t("m.grossDepth"), t("m.volume"), t("m.duration"), t("m.window"), t("m.cropDemand"), ""].map((h, i) => (
                            <th key={i} scope="col" className={`tlabel whitespace-nowrap px-3 py-2 font-normal ${i >= 2 && i <= 8 ? "text-right" : "text-left"}`}>
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {recs.map((r) => (
                          <tr key={r.field_id} className="border-b border-border/50 align-top last:border-0">
                            <td className="px-3 py-2">
                              <Link to={`/fields/${r.field_id}`} className="num text-text-1 hover:text-data-water">
                                {code(r.field_id)}
                              </Link>
                              <div className="text-xs text-text-3">{t(`crop.${ov.fields.find((f) => f.id === r.field_id)?.crop}`)}</div>
                            </td>
                            <td className="px-3 py-2">
                              <ActionLabel action={r.action} />
                            </td>
                            <td className="num whitespace-nowrap px-3 py-2 text-right">
                              <span className={r.depletion_mm > r.raw_mm ? "text-data-warn" : ""}>{fmt(r.depletion_mm, 1)}</span>
                              <span className="text-text-3"> / {fmt(r.raw_mm, 1)}</span>
                            </td>
                            <td className="num px-3 py-2 text-right">{fmt(r.net_depth_mm, 1)}</td>
                            <td className="num px-3 py-2 text-right">{fmt(r.gross_depth_mm, 1)}</td>
                            <td className="num px-3 py-2 text-right text-data-water">{r.volume_m3 ? fmtVolume(r.volume_m3) : "0"}</td>
                            <td className="num px-3 py-2 text-right">{r.duration_h === null ? "—" : `${fmt(r.duration_h, 1)} h`}</td>
                            <td className="num whitespace-nowrap px-3 py-2 text-right">{r.window_start ? `${fmtTime(r.window_start)}–${fmtTime(r.window_end!)}` : "—"}</td>
                            <td className="num px-3 py-2 text-right">{fmt(r.etc_next_24h_mm, 1)} mm</td>
                            <td className="px-3 py-2 text-xs">
                              {r.warnings.map((w) => (
                                <div key={w} className="flex max-w-64 gap-1.5 text-data-warn">
                                  <AlertTriangle size={12} className="mt-0.5 shrink-0" aria-hidden />
                                  {t(`warn.${w}`)}
                                </div>
                              ))}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {meta.data && (
                    <div>
                      <div className="tlabel mb-2">
                        {t("m.window")} · 36 {t("common.hours")} · <span className="text-data-ai/80">▒</span> 20:00–06:00
                      </div>
                      <WindowTimeline
                        now={meta.data.now}
                        ariaLabel={t("m.window")}
                        rows={recs.map((r) => ({ id: r.field_id, label: code(r.field_id), start: r.window_start ?? null, end: r.window_end ?? null, action: r.action, volume: r.volume_m3 }))}
                      />
                    </div>
                  )}
                </div>
              );
            }}
          </Async>
        </Widget>
        <HeatmapWidget farmId={farm?.id} span={8} onSelectDay={setDay} selectedDay={selDay} />
        <Widget title={selDay ? `${fmtWeekday(selDay)} ${fmtDay(selDay)}` : t("common.day")} span={4} meta={dayRow && <span className="num">Σ {fmtVolume(dayRow.total_m3)} m³</span>}>
          {dayRow ? (
            <div className="flex flex-col gap-3">
              <BarChart
                labels={dayRow.cells.map((c) => String(c.hour).padStart(2, "0"))}
                tooltipLabels={dayRow.cells.map((c) => `${String(c.hour).padStart(2, "0")}:00`)}
                series={[
                  { key: "v", label: t("m.irrigation"), color: "var(--color-data-water)", values: dayRow.cells.map((c) => c.volume_m3) },
                ]}
                unit="m³"
                height={150}
                maxLabels={8}
                ariaLabel={`${t("m.intensity")} ${fmtDay(dayRow.date)}`}
              />
              <ul className="flex flex-col">
                {(ev.data ?? [])
                  .filter((e) => isoLocalDay(new Date(e.start)) === selDay || isoLocalDay(new Date(e.end)) === selDay)
                  .map((e) => (
                    <li key={e.id} className="grid grid-cols-[3rem_1fr_auto] gap-2 border-t border-border/50 py-1.5 text-xs">
                      <span className="num text-text-1">{e.field_code}</span>
                      <span className="num text-text-3">
                        {fmtDateTime(e.start)} · {fmt(e.duration_h, 1)} h
                      </span>
                      <span className="num text-data-water">{fmtVolume(e.volume_m3)} m³</span>
                    </li>
                  ))}
              </ul>
              <p className="text-[11px] text-text-3">{t("w.heatmap")} → {t("common.day")}</p>
            </div>
          ) : (
            <p className="text-sm text-text-3">{t("common.noData")}</p>
          )}
        </Widget>
        <Widget title={`${t("m.irrigation")} · ${t("m.events")}`} span={12} meta={<span className="num">14 {t("common.days")}</span>}>
          <Async q={ev}>
            {(events) => (
              <div className="-mx-3.5 max-h-80 overflow-auto">
                <table className="w-full min-w-[560px] border-collapse text-sm">
                  <thead className="sticky top-0 bg-surface">
                    <tr className="border-b border-border">
                      {[t("common.field"), t("common.time"), t("m.duration"), t("m.volume"), t("common.source")].map((h, i) => (
                        <th key={h} scope="col" className={`tlabel px-3 py-2 font-normal ${i >= 2 && i <= 3 ? "text-right" : "text-left"}`}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {events.map((e) => (
                      <tr key={e.id} className="border-b border-border/40">
                        <td className="num px-3 py-1.5 text-text-1">{e.field_code}</td>
                        <td className="num px-3 py-1.5 text-text-2">
                          {fmtDateTime(e.start)} → {fmtTime(e.end)}
                        </td>
                        <td className="num px-3 py-1.5 text-right">{fmt(e.duration_h, 1)} h</td>
                        <td className="num px-3 py-1.5 text-right text-data-water">{fmtVolume(e.volume_m3)} m³</td>
                        <td className="px-3 py-1.5 text-xs text-text-3">{t(`source.${e.source}`)}</td>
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
