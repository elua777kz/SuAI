import { useField } from "../../api/hooks";
import { fmt } from "../../lib/format";
import { useT } from "../../lib/i18n";
import { RadialGauge } from "../charts/RadialGauge";
import { RangeBar } from "../charts/RangeBar";
import { Async } from "../ui/States";
import { KV, Widget, type Span } from "../ui/Widget";

export function RootZoneWidget({ fieldId, span = 4 }: { fieldId?: number | null; span?: Span }) {
  const { t } = useT();
  const q = useField(fieldId);
  return (
    <Widget title={`${t("w.rootZone")}${q.data ? ` · ${q.data.code}` : ""}`} span={span} meta={q.data && <span className="num text-[11px]">{t(`source.${q.data.depletion_source}`)}</span>}>
      <Async q={q}>
        {(f) => {
          const stressed = f.depletion_mm > f.raw_mm;
          const color = f.ks < 0.85 ? "var(--color-data-crit)" : stressed ? "var(--color-data-warn)" : "var(--color-data-water)";
          const available = Math.max(0, f.taw_mm - f.depletion_mm);
          return (
            <div className="flex flex-1 flex-col gap-3">
              <div className="flex items-center gap-3">
                <RadialGauge
                  value={f.depletion_mm}
                  max={f.taw_mm}
                  size={132}
                  color={color}
                  unit="mm"
                  digits={0}
                  label={t("m.depletionShort")}
                  zones={[
                    { from: 0, to: f.raw_mm, color: "var(--color-data-ok)" },
                    { from: f.raw_mm, to: f.taw_mm, color: "var(--color-data-crit)" },
                  ]}
                  markers={[{ at: f.raw_mm, label: "RAW" }]}
                  ariaLabel={`${t("m.depletion")} ${fmt(f.depletion_mm, 1)} mm ${t("common.of")} TAW ${fmt(f.taw_mm, 0)} mm; RAW ${fmt(f.raw_mm, 0)} mm`}
                />
                <dl className="min-w-0 flex-1">
                  <KV k={t("m.available")} v={fmt(available, 0)} unit="mm" tone="water" />
                  <KV k="TAW" v={fmt(f.taw_mm, 0)} unit="mm" />
                  <KV k="RAW" v={fmt(f.raw_mm, 0)} unit="mm" />
                  <KV k={`Ks · ${t("m.stress")}`} v={fmt(f.ks, 2)} tone={f.ks < 0.85 ? "crit" : f.ks < 1 ? "warn" : "ok"} />
                </dl>
              </div>
              <div>
                <div className="mb-1 flex items-baseline justify-between">
                  <span className="tlabel">{t("m.rootZoneVwc")}</span>
                  <span className="num text-sm text-text-1">
                    {fmt(f.theta_now, 1)}
                    <span className="ml-1 text-xs text-text-3">%</span>
                  </span>
                </div>
                <RangeBar
                  min={f.theta_wp - 2}
                  max={f.theta_fc + 4}
                  value={f.theta_now}
                  valueColor="var(--color-data-water)"
                  zones={[
                    { from: f.theta_wp - 2, to: f.theta_refill, color: "var(--color-data-warn)" },
                    { from: f.theta_refill, to: f.theta_fc, color: "var(--color-data-ok)" },
                    { from: f.theta_fc, to: f.theta_fc + 4, color: "var(--color-data-rain)" },
                  ]}
                  ticks={[
                    { at: f.theta_wp, label: "PWP" },
                    { at: f.theta_refill, label: "R" },
                    { at: f.theta_fc, label: "FC" },
                  ]}
                  ariaLabel={`VWC ${fmt(f.theta_now, 1)} %, PWP ${fmt(f.theta_wp, 0)}, refill ${fmt(f.theta_refill, 1)}, FC ${fmt(f.theta_fc, 0)}`}
                  digits={0}
                />
              </div>
              <p className="mt-auto text-[11px] text-text-3">
                {t("m.rootDepth")} {fmt(f.root_depth_m, 2)} m · p {fmt(f.p, 2)} · {t("m.kc")} {fmt(f.kc, 2)}
              </p>
            </div>
          );
        }}
      </Async>
    </Widget>
  );
}
