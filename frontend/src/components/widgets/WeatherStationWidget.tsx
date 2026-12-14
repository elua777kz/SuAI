import { useNavigate } from "react-router-dom";
import { useWeather } from "../../api/hooks";
import { fmt, fmtDateTime, fmtHour } from "../../lib/format";
import { useT } from "../../lib/i18n";
import { Sparkline } from "../charts/Sparkline";
import { WindDial } from "../charts/WindDial";
import { Async } from "../ui/States";
import { Metric, Widget, type Span } from "../ui/Widget";

function Complication({ label, value, unit, tone }: { label: string; value: string; unit: string; tone?: string }) {
  return (
    <div className="min-w-0 rounded-md border border-border/70 bg-bg-1 px-2 py-1.5">
      <div className="tlabel truncate !text-[10px]">{label}</div>
      <div className={`num text-[15px] ${tone ?? "text-text-1"}`}>
        {value}
        <span className="unit">{unit}</span>
      </div>
    </div>
  );
}

export function WeatherStationWidget({ farmId, span = 4 }: { farmId?: number | null; span?: Span }) {
  const { t } = useT();
  const nav = useNavigate();
  const q = useWeather(farmId, 24, 48, 1);
  return (
    <Widget title={t("w.weatherStation")} span={span} menu={[{ label: t("nav.weather"), onSelect: () => nav("/weather") }]}>
      <Async q={q} empty={(w) => w.hours.length === 0}>
        {(w) => {
          const past = w.hours.filter((h) => !h.is_forecast);
          const now = past[past.length - 1] ?? w.hours[0];
          const rain24 = past.slice(-24).reduce((s, h) => s + h.precipitation, 0);
          const today = w.days.find((d) => !d.is_forecast && d.date === w.days.filter((x) => !x.is_forecast).at(-1)?.date) ?? w.days[0];
          const fc = w.hours.filter((h) => h.is_forecast);
          const temps = fc.map((h) => h.temperature);
          return (
            <div className="flex flex-1 flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <Metric value={fmt(now.temperature, 1)} unit="°C" label={t("m.temperature")} tone="warn" />
                <WindDial direction={now.wind_direction} speed={now.wind_speed} size={76} ariaLabel={`${t("m.wind")} ${fmt(now.wind_speed, 1)} m/s ${fmt(now.wind_direction, 0)}°`} />
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <Complication label={t("m.humidity")} value={fmt(now.humidity, 0)} unit="%" />
                <Complication label={`${t("m.rain")} 24h`} value={fmt(rain24, 1)} unit="mm" tone={rain24 > 0 ? "text-data-rain" : undefined} />
                <Complication label={t("m.solar")} value={fmt(now.solar_radiation, 0)} unit="W/m²" />
                <Complication label={`${t("m.et0")} ${t("common.today")}`} value={fmt(today?.et0, 1)} unit="mm" tone="text-data-water" />
                <Complication label={t("m.wind")} value={fmt(now.wind_speed, 1)} unit="m/s" />
                <Complication label={`${t("common.max")}/${t("common.min")}`} value={`${fmt(today?.t_max, 0)}/${fmt(today?.t_min, 0)}`} unit="°C" />
              </div>
              <div>
                <div className="mb-1 flex items-baseline justify-between">
                  <span className="tlabel">
                    {t("common.forecast")} 48 {t("common.hours")} · °C
                  </span>
                  <span className="num text-[11px] text-text-3">
                    {fmt(Math.min(...temps), 0)}–{fmt(Math.max(...temps), 0)}
                  </span>
                </div>
                <Sparkline values={temps} color="var(--color-data-warn)" height={40} ariaLabel={`${t("common.forecast")} ${t("m.temperature")}: ${fmt(Math.min(...temps), 0)}–${fmt(Math.max(...temps), 0)} °C`} />
                <div className="num flex justify-between text-[10px] text-text-3">
                  <span>{fc[0] ? fmtHour(fc[0].ts) : ""}</span>
                  <span>{fc.at(-1) ? fmtHour(fc.at(-1)!.ts) : ""}</span>
                </div>
              </div>
              <p className="mt-auto text-[11px] text-text-3">
                {t("common.source")}: {w.source}
                {w.attribution ? ` · ${w.attribution}` : ""} · {t("top.weatherSync")} {w.last_sync ? fmtDateTime(w.last_sync) : "—"}
              </p>
            </div>
          );
        }}
      </Async>
    </Widget>
  );
}
