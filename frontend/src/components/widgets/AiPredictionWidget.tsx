import { useNavigate } from "react-router-dom";
import { useAiAnalysis, useField } from "../../api/hooks";
import { fmt, fmtVolume, fmtWeekday } from "../../lib/format";
import { useT } from "../../lib/i18n";
import { Async } from "../ui/States";
import { StatusLabel } from "../ui/Status";
import { KV, Widget, type Span } from "../ui/Widget";

/** Experimental ML forecast, shown side by side with the deterministic FAO-56 forecast. */
export function AiPredictionWidget({ fieldId, span = 4 }: { fieldId?: number | null; span?: Span }) {
  const { t } = useT();
  const nav = useNavigate();
  const q = useAiAnalysis(fieldId);
  const f = useField(fieldId);
  return (
    <Widget
      title={`${t("w.aiPrediction")}${f.data ? ` · ${f.data.code}` : ""}`}
      span={span}
      meta={<span className="tlabel !text-data-ai">ML · experimental</span>}
      menu={[{ label: t("nav.ai"), onSelect: () => nav("/ai") }]}
    >
      <Async q={q}>
        {(a) => {
          const pts = a.predictions.filter((p) => p.demand_ml_m3 !== null || p.demand_physical_m3 !== null);
          const maxV = Math.max(1, ...pts.flatMap((p) => [p.demand_ml_m3 ?? 0, p.demand_physical_m3 ?? 0]));
          const m1 = a.metrics[0];
          return (
            <div className="flex flex-1 flex-col gap-3">
              <div className="flex flex-col gap-1.5" role="table" aria-label={t("m.demand")}>
                <div role="row" className="grid grid-cols-[2.5rem_1fr_7rem] items-center gap-2 text-[10px] text-text-3">
                  <span role="columnheader" />
                  <span role="columnheader" className="flex gap-3">
                    <span className="inline-flex items-center gap-1">
                      <span className="inline-block h-1.5 w-3 rounded-[1px] bg-data-ai" /> ML
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="inline-block h-1.5 w-3 rounded-[1px] bg-text-3" /> FAO-56
                    </span>
                  </span>
                  <span role="columnheader" className="text-right">
                    m³
                  </span>
                </div>
                {pts.map((p) => (
                  <div role="row" key={p.date} className="grid grid-cols-[2.5rem_1fr_7rem] items-center gap-2">
                    <span role="cell" className="num text-xs text-text-2">
                      {fmtWeekday(p.date)}
                    </span>
                    <span role="cell" className="flex flex-col gap-[3px]">
                      <span className="h-1.5 rounded-[1px] bg-data-ai" style={{ width: `${((p.demand_ml_m3 ?? 0) / maxV) * 100}%`, opacity: p.demand_ml_m3 === null ? 0 : 1 }} />
                      <span className="h-1.5 rounded-[1px] bg-text-3" style={{ width: `${((p.demand_physical_m3 ?? 0) / maxV) * 100}%` }} />
                    </span>
                    <span role="cell" className="num whitespace-nowrap text-right text-xs">
                      <span className="text-data-ai">{p.demand_ml_m3 === null ? "—" : fmtVolume(p.demand_ml_m3)}</span>
                      <span className="text-text-3"> / {fmtVolume(p.demand_physical_m3)}</span>
                    </span>
                  </div>
                ))}
              </div>
              <dl>
                <KV k={t("m.validation")} v={<StatusLabel status={a.validation_status} label={t(`val.${a.validation_status}`)} />} />
                <KV k={`${t("m.mae")} ET₀ (1 d)`} v={m1 ? `${fmt(m1.mae, 2)} ${t("common.vs")} ${fmt(m1.baseline_mae, 2)}` : "—"} unit="mm" />
                <KV k={t("m.horizon")} v={`${a.metrics.length} ${t("common.days")}`} />
                <KV k={t("m.modelVersion")} v={`${a.model} ${a.model_version}`} />
              </dl>
              <p className="mt-auto text-[11px] text-text-3">ML ≠ {t("action.irrigate").toLowerCase()} decision · FAO-56 is authoritative</p>
            </div>
          );
        }}
      </Async>
    </Widget>
  );
}
