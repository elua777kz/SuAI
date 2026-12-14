import { useState } from "react";
import { useWeather } from "../api/hooks";
import { BarChart } from "../components/charts/BarChart";
import { ChartFrame, Legend } from "../components/charts/ChartFrame";
import { TimeSeriesChart } from "../components/charts/TimeSeriesChart";
import { niceExtent } from "../components/charts/timeAxis";
import { WindDial } from "../components/charts/WindDial";
import { PageHeader, Segmented } from "../components/ui/Controls";
import { Async } from "../components/ui/States";
import { BentoGrid, Widget } from "../components/ui/Widget";
import { WeatherStationWidget } from "../components/widgets/WeatherStationWidget";
import { compass, fmt, fmtDateTime, fmtDay, fmtWeekday } from "../lib/format";
import { useT } from "../lib/i18n";
import { useSelection } from "../lib/selection";

export default function Weather() {
  const { t } = useT();
  const { farm } = useSelection();
  const [back, setBack] = useState(48);
  const q = useWeather(farm?.id, back, 72, 14);
  return (
    <>
      <PageHeader title={t("nav.weather")} sub={`${farm?.name ?? ""} · ${t("page.weather.sub")}`}>
        <Segmented
          label={t("common.range")}
          value={back}
          onChange={setBack}
          options={[
            { value: 24, label: "−24h" },
            { value: 48, label: "−48h" },
            { value: 168, label: "−7d" },
          ]}
        />
      </PageHeader>
      <BentoGrid>
        <WeatherStationWidget farmId={farm?.id} span={4} />
        <Widget title={`${t("m.temperature")} · ${t("m.humidity")}`} span={8} meta={<span className="num">+72 h {t("common.forecast").toLowerCase()}</span>}>
          <Async q={q}>
            {(w) => {
              const times = w.hours.map((h) => new Date(h.ts));
              const fcIdx = w.hours.findIndex((h) => h.is_forecast);
              const nowIdx = fcIdx > 0 ? fcIdx - 1 : undefined;
              const rows = w.hours.map((h) => ({
                ts: h.ts,
                forecast: h.is_forecast ? "yes" : "",
                temperature: h.temperature,
                humidity: h.humidity,
                wind_speed: h.wind_speed,
                wind_direction: h.wind_direction,
                precipitation: h.precipitation,
                solar_radiation: h.solar_radiation,
              }));
              const cols = [
                { key: "ts" as const, label: t("common.time"), align: "left" as const, format: (v: unknown, r: (typeof rows)[number]) => `${fmtDateTime(String(v))}${r.forecast ? " *" : ""}` },
                { key: "temperature" as const, label: "°C", format: (v: unknown) => fmt(v as number, 1) },
                { key: "humidity" as const, label: "RH %", format: (v: unknown) => fmt(v as number, 0) },
                { key: "wind_speed" as const, label: "m/s", format: (v: unknown) => fmt(v as number, 1) },
                { key: "precipitation" as const, label: "mm", format: (v: unknown) => fmt(v as number, 1) },
                { key: "solar_radiation" as const, label: "W/m²", format: (v: unknown) => fmt(v as number, 0) },
              ];
              return (
                <div className="flex flex-col gap-4">
                  <ChartFrame
                    summary={`${t("m.temperature")} ${fmt(Math.min(...rows.map((r) => r.temperature)), 1)}–${fmt(Math.max(...rows.map((r) => r.temperature)), 1)} °C`}
                    rows={rows}
                    columns={cols}
                    csvName={`suai-weather-hourly-${farm?.id}`}
                    legend={<Legend items={[{ label: `${t("m.temperature")} °C`, color: "var(--color-data-warn)" }, { label: t("common.forecast"), color: "var(--color-data-warn)", kind: "dash" }]} />}
                  >
                    <TimeSeriesChart
                      times={times}
                      series={[{ key: "t", label: t("m.temperature"), color: "var(--color-data-warn)", values: w.hours.map((h) => h.temperature), width: 2 }]}
                      unit="°C"
                      height={190}
                      yDomain={niceExtent(w.hours.map((h) => h.temperature))}
                      forecastFrom={nowIdx}
                      nowIndex={nowIdx}
                      ariaLabel={t("m.temperature")}
                    />
                  </ChartFrame>
                  <div className="grid grid-cols-1 gap-4 border-t border-border/60 pt-3 md:grid-cols-2">
                    <div>
                      <div className="tlabel mb-1">{t("m.humidity")} · %</div>
                      <TimeSeriesChart
                        times={times}
                        series={[{ key: "rh", label: t("m.humidity"), color: "var(--color-text-2)", values: w.hours.map((h) => h.humidity) }]}
                        unit="%"
                        height={120}
                        yDomain={[0, 100]}
                        forecastFrom={nowIdx}
                        digits={0}
                        ariaLabel={t("m.humidity")}
                      />
                    </div>
                    <div>
                      <div className="tlabel mb-1">{t("m.wind")} · m/s</div>
                      <TimeSeriesChart
                        times={times}
                        series={[{ key: "ws", label: t("m.wind"), color: "var(--color-text-2)", values: w.hours.map((h) => h.wind_speed) }]}
                        unit="m/s"
                        height={120}
                        yDomain={[0, Math.max(4, ...w.hours.map((h) => h.wind_speed)) * 1.1]}
                        forecastFrom={nowIdx}
                        ariaLabel={t("m.wind")}
                      />
                    </div>
                    <div>
                      <div className="tlabel mb-1">{t("m.solar")} · W/m²</div>
                      <TimeSeriesChart
                        times={times}
                        series={[{ key: "rs", label: t("m.solar"), color: "var(--color-data-warn)", values: w.hours.map((h) => h.solar_radiation), area: true, width: 1.25 }]}
                        unit="W/m²"
                        height={120}
                        yDomain={[0, Math.max(100, ...w.hours.map((h) => h.solar_radiation)) * 1.05]}
                        forecastFrom={nowIdx}
                        digits={0}
                        ariaLabel={t("m.solar")}
                      />
                    </div>
                    <div>
                      <div className="tlabel mb-1">{t("m.precipitation")} · mm/h</div>
                      <TimeSeriesChart
                        times={times}
                        series={[{ key: "p", label: t("m.precipitation"), color: "var(--color-data-rain)", values: w.hours.map((h) => h.precipitation), area: true, width: 1.25 }]}
                        unit="mm"
                        height={120}
                        yDomain={[0, Math.max(1, ...w.hours.map((h) => h.precipitation)) * 1.1]}
                        forecastFrom={nowIdx}
                        ariaLabel={t("m.precipitation")}
                      />
                    </div>
                  </div>
                </div>
              );
            }}
          </Async>
        </Widget>
        <Widget title={`${t("m.et0")} · ${t("m.precipitation")} · 14 + 7 ${t("common.days")}`} span={8} meta={<span className="num">FAO-56 Penman–Monteith</span>}>
          <Async q={q}>
            {(w) => {
              const days = w.days;
              const fcIdx = days.findIndex((d) => d.is_forecast);
              return (
                <ChartFrame
                  summary={`ET₀ ${fmt(Math.min(...days.map((d) => d.et0)), 1)}–${fmt(Math.max(...days.map((d) => d.et0)), 1)} mm/d; Σ ${t("m.rain")} ${fmt(days.reduce((s, d) => s + d.precipitation, 0), 1)} mm`}
                  rows={days.map((d) => ({ date: d.date, forecast: d.is_forecast ? "yes" : "", et0: d.et0, t_max: d.t_max, t_min: d.t_min, rh_mean: d.rh_mean, wind_2m: d.wind_2m, solar_mj: d.solar_mj, precipitation: d.precipitation }))}
                  columns={[
                    { key: "date", label: t("common.day"), align: "left", format: (v, r) => `${fmtDay(String(v))}${r.forecast ? " *" : ""}` },
                    { key: "et0", label: "ET₀ mm", format: (v) => fmt(v as number, 2) },
                    { key: "t_max", label: "Tmax", format: (v) => fmt(v as number, 1) },
                    { key: "t_min", label: "Tmin", format: (v) => fmt(v as number, 1) },
                    { key: "rh_mean", label: "RH %", format: (v) => fmt(v as number, 0) },
                    { key: "wind_2m", label: "u₂", format: (v) => fmt(v as number, 1) },
                    { key: "solar_mj", label: "Rs MJ", format: (v) => fmt(v as number, 1) },
                    { key: "precipitation", label: "P mm", format: (v) => fmt(v as number, 1) },
                  ]}
                  csvName={`suai-weather-daily-${farm?.id}`}
                  legend={<Legend items={[{ label: "ET₀", color: "var(--color-data-water)", kind: "box" }, { label: `${t("m.rain")}`, color: "var(--color-data-rain)", kind: "box" }]} />}
                >
                  <BarChart
                    labels={days.map((d) => fmtDay(d.date).split(" ")[0])}
                    tooltipLabels={days.map((d) => `${fmtWeekday(d.date)} ${fmtDay(d.date)}${d.is_forecast ? ` · ${t("common.forecast")}` : ""}`)}
                    series={[{ key: "et0", label: "ET₀", color: "var(--color-data-water)", values: days.map((d) => d.et0) }]}
                    unit="mm"
                    digits={1}
                    height={150}
                    highlight={(i) => fcIdx < 0 || i < fcIdx}
                    ariaLabel="ET₀"
                  />
                  <BarChart
                    labels={days.map((d) => fmtDay(d.date).split(" ")[0])}
                    tooltipLabels={days.map((d) => `${fmtWeekday(d.date)} ${fmtDay(d.date)}`)}
                    series={[{ key: "p", label: t("m.rain"), color: "var(--color-data-rain)", values: days.map((d) => d.precipitation) }]}
                    unit="mm"
                    digits={1}
                    height={90}
                    highlight={(i) => fcIdx < 0 || i < fcIdx}
                    ariaLabel={t("m.precipitation")}
                  />
                  <p className="text-[11px] text-text-3">{t("common.forecast")}: dimmed bars</p>
                </ChartFrame>
              );
            }}
          </Async>
        </Widget>
        <Widget title={`${t("m.wind")} · ${t("m.windDir")}`} span={4}>
          <Async q={q}>
            {(w) => {
              const past = w.hours.filter((h) => !h.is_forecast).slice(-24);
              const bins = Array.from({ length: 8 }, () => 0);
              past.forEach((h) => bins[Math.round(h.wind_direction / 45) % 8]++);
              const max = Math.max(1, ...bins);
              const now = past.at(-1);
              return (
                <div className="flex flex-col items-center gap-3">
                  {now && <WindDial direction={now.wind_direction} speed={now.wind_speed} size={120} ariaLabel={`${t("m.wind")} ${fmt(now.wind_speed, 1)} m/s ${compass(now.wind_direction)}`} />}
                  <div className="w-full">
                    <div className="tlabel mb-1.5">24 h · {t("m.windDir")}</div>
                    <ul className="grid grid-cols-8 gap-1">
                      {bins.map((b, i) => (
                        <li key={i} className="flex flex-col items-center gap-1">
                          <div className="flex h-14 w-full items-end rounded-[1px] bg-surface-2">
                            <div className="w-full rounded-[1px] bg-text-2" style={{ height: `${(b / max) * 100}%` }} />
                          </div>
                          <span className="num text-[10px] text-text-3">{["N", "NE", "E", "SE", "S", "SW", "W", "NW"][i]}</span>
                          <span className="num text-[10px] text-text-2">{b}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <p className="text-[11px] text-text-3">
                    {t("common.source")}: {w.source}
                    {w.attribution ? ` · ${w.attribution}` : ""}
                  </p>
                </div>
              );
            }}
          </Async>
        </Widget>
      </BentoGrid>
    </>
  );
}
