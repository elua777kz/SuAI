import { useHealth } from "../../api/hooks";
import { fmtDateTime } from "../../lib/format";
import { useT } from "../../lib/i18n";
import { Async } from "../ui/States";
import { StatusLabel } from "../ui/Status";
import { KV, Widget, type Span } from "../ui/Widget";

/** Only reports what the backend's /health endpoint actually measured. */
export function SystemHealthWidget({ span = 4, strip }: { span?: Span; strip?: boolean }) {
  const { t } = useT();
  const q = useHealth();
  return (
    <Widget title={t("w.systemHealth")} span={span} meta={q.data && <StatusLabel status={q.data.status} />}>
      <Async q={q}>
        {(h) =>
          strip ? (
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3 xl:grid-cols-7">
              {h.components.map((c) => (
                <div key={c.name} className="min-w-0">
                  <dt className="truncate text-[11px] text-text-3">{t(`health.${c.name}`)}</dt>
                  <dd className="mt-1">
                    <StatusLabel status={c.status} />
                  </dd>
                  {c.detail && <dd className="truncate text-[11px] text-text-3">{c.detail}</dd>}
                </div>
              ))}
              <div className="min-w-0">
                <dt className="text-[11px] text-text-3">{t("top.weatherSync")}</dt>
                <dd className="num mt-1 text-sm">{h.latest_weather_sync ? fmtDateTime(h.latest_weather_sync) : "—"}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[11px] text-text-3">{t("m.lastMeasurement")}</dt>
                <dd className="num mt-1 text-sm">{h.latest_sensor_reading ? fmtDateTime(h.latest_sensor_reading) : "—"}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[11px] text-text-3">{t("health.version")}</dt>
                <dd className="num mt-1 text-sm">
                  {h.version} · {h.mode}
                </dd>
              </div>
            </dl>
          ) : (
          <div className="flex flex-1 flex-col">
            <ul>
              {h.components.map((c) => (
                <li key={c.name} className="flex items-center justify-between gap-3 border-b border-border/50 py-1.5">
                  <div className="min-w-0">
                    <div className="text-sm text-text-2">{t(`health.${c.name}`)}</div>
                    {c.detail && <div className="truncate text-[11px] text-text-3">{c.detail}</div>}
                  </div>
                  <StatusLabel status={c.status} />
                </li>
              ))}
            </ul>
            <dl className="mt-1">
              <KV k={t("top.weatherSync")} v={h.latest_weather_sync ? fmtDateTime(h.latest_weather_sync) : "—"} />
              <KV k={t("m.lastMeasurement")} v={h.latest_sensor_reading ? fmtDateTime(h.latest_sensor_reading) : "—"} />
              <KV k={t("health.version")} v={`${h.version} · ${h.mode}`} />
            </dl>
          </div>
          )
        }
      </Async>
    </Widget>
  );
}
