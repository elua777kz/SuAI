import { useNavigate } from "react-router-dom";
import { useSensors } from "../../api/hooks";
import { fmt } from "../../lib/format";
import { useT } from "../../lib/i18n";
import { PixelLegend, PixelMatrix } from "../charts/PixelMatrix";
import { Async } from "../ui/States";
import { Metric, Widget, type Span } from "../ui/Widget";

export function SensorNetworkWidget({ farmId, span = 4 }: { farmId?: number | null; span?: Span }) {
  const { t } = useT();
  const nav = useNavigate();
  const q = useSensors(farmId);
  return (
    <Widget title={t("w.sensorNetwork")} span={span} menu={[{ label: t("nav.sensors"), onSelect: () => nav("/sensors") }]}>
      <Async q={q} empty={(s) => s.length === 0}>
        {(s) => {
          const c = (st: string) => s.filter((x) => x.status === st).length;
          const batt = s.map((x) => x.battery_pct).filter((x): x is number => x !== null);
          const sig = s.map((x) => x.signal_dbm).filter((x): x is number => x !== null);
          return (
            <div className="flex flex-1 flex-col gap-3">
              <div className="grid grid-cols-4 gap-2">
                <Metric size="md" value={s.length} label={t("m.registered")} />
                <Metric size="md" value={c("online")} label={t("status.online")} tone="ok" />
                <Metric size="md" value={c("stale")} label={t("status.stale")} tone={c("stale") ? "warn" : undefined} />
                <Metric size="md" value={c("offline")} label={t("status.offline")} tone={c("offline") ? "crit" : undefined} />
              </div>
              <PixelMatrix sensors={s} onSelect={(x) => nav(`/sensors?sensor=${x.code}`)} />
              <PixelLegend />
              <div className="mt-auto grid grid-cols-2 gap-x-4 border-t border-border/60 pt-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-text-3">
                    {t("m.battery")} {t("common.min")}
                  </span>
                  <span className={`num ${batt.length && Math.min(...batt) < 20 ? "text-data-warn" : "text-text-1"}`}>{batt.length ? `${fmt(Math.min(...batt))} %` : t("common.notSupported")}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-3">
                    {t("m.signal")} {t("common.min")}
                  </span>
                  <span className="num text-text-1">{sig.length ? `${fmt(Math.min(...sig))} dBm` : "—"}</span>
                </div>
              </div>
            </div>
          );
        }}
      </Async>
    </Widget>
  );
}
