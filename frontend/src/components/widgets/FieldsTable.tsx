import { Link } from "react-router-dom";
import type { FieldSummary } from "../../api/client";
import { cx } from "../../lib/cx";
import { fmt } from "../../lib/format";
import { useT } from "../../lib/i18n";
import { StatusLabel } from "../ui/Status";

/** Depletion relative to TAW with the RAW threshold marked. */
export function DepletionBar({ dr, raw, taw }: { dr: number; raw: number; taw: number }) {
  const p = (v: number) => `${Math.min(100, (v / (taw || 1)) * 100)}%`;
  const over = dr > raw;
  return (
    <div className="relative h-1.5 w-full min-w-14 rounded-[1px] bg-surface-2" aria-hidden>
      <div className={cx("absolute inset-y-0 left-0 rounded-[1px]", over ? "bg-data-warn" : "bg-data-water")} style={{ width: p(dr) }} />
      <div className="absolute -top-0.5 -bottom-0.5 w-px bg-text-1" style={{ left: p(raw) }} />
    </div>
  );
}

function DrValue({ f }: { f: FieldSummary }) {
  return (
    <span className="num shrink-0 text-xs">
      <span className={f.depletion_mm > f.raw_mm ? "text-data-warn" : "text-text-1"}>{fmt(f.depletion_mm, 0)}</span>
      <span className="text-text-3">/{fmt(f.raw_mm, 0)} mm</span>
    </span>
  );
}

const ksTone = (ks: number) => (ks < 0.85 ? "text-data-crit" : ks < 1 ? "text-data-warn" : "text-text-1");

export function FieldsTable({ fields }: { fields: FieldSummary[] }) {
  const { t } = useT();
  return (
    <>
      {/* phones and tablets: stacked rows */}
      <ul className="-my-1 flex flex-col lg:hidden">
        {fields.map((f) => (
          <li key={f.id} className="border-b border-border/50 py-2.5 last:border-0">
            <Link to={`/fields/${f.id}`} className="flex items-center justify-between gap-2">
              <span className="min-w-0">
                <span className="num text-sm text-text-1">{f.code}</span>
                <span className="ml-2 text-xs text-text-3">
                  {t(`crop.${f.crop}`)} · {t(`stage.${f.stage}`)}
                </span>
              </span>
              <StatusLabel status={f.status} />
            </Link>
            <div className="mt-2 flex items-center gap-3">
              <span className="num w-14 shrink-0 text-xs text-text-1">{fmt(f.theta_now, 1)} %</span>
              <DepletionBar dr={f.depletion_mm} raw={f.raw_mm} taw={f.taw_mm} />
              <DrValue f={f} />
              <span className={cx("num w-10 shrink-0 text-right text-xs", ksTone(f.ks))}>{fmt(f.ks, 2)}</span>
            </div>
          </li>
        ))}
      </ul>
      {/* tablet / desktop: table */}
      <div className="-mx-3.5 hidden overflow-x-auto lg:block">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-border">
              {[t("common.field"), `${t("m.crop")} · ${t("m.stage")}`, t("common.status"), "VWC", "Dr / RAW", "Ks"].map((h, i) => (
                <th key={h} scope="col" className={cx("tlabel whitespace-nowrap px-3 py-2 font-normal", i >= 3 ? "text-right" : "text-left")}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {fields.map((f) => (
              <tr key={f.id} className="border-b border-border/50 last:border-0 hover:bg-surface-2/60">
                <td className="px-3 py-2">
                  <Link to={`/fields/${f.id}`} className="group flex flex-col">
                    <span className="num text-text-1 group-hover:text-data-water">{f.code}</span>
                    <span className="whitespace-nowrap text-xs text-text-3">{f.name}</span>
                  </Link>
                </td>
                <td className="whitespace-nowrap px-3 py-2">
                  <div className="text-text-2">
                    {t(`crop.${f.crop}`)}
                    <span className="num ml-1.5 text-xs text-text-3">{fmt(f.area_ha, 1)} ha</span>
                  </div>
                  <div className="text-xs text-text-3">
                    {t(`stage.${f.stage}`)} <span className="num">· D{f.days_after_planting}</span>
                  </div>
                </td>
                <td className="px-3 py-2">
                  <StatusLabel status={f.status} />
                  {f.status_reasons.length > 0 && <div title={f.status_reasons.map((r) => t(`reason.${r}`)).join(" · ")} className="mt-0.5 max-w-40 truncate text-[11px] text-text-3">{f.status_reasons.map((r) => t(`reason.${r}`)).join(" · ")}</div>}
                </td>
                <td className="num whitespace-nowrap px-3 py-2 text-right">
                  <span className="text-text-1">{fmt(f.theta_now, 1)}</span>
                  <span className="ml-1 text-xs text-text-3">%</span>
                </td>
                <td className="px-3 py-2">
                  <div className="flex items-center justify-end gap-2.5">
                    <div className="hidden w-20 2xl:block">
                      <DepletionBar dr={f.depletion_mm} raw={f.raw_mm} taw={f.taw_mm} />
                    </div>
                    <DrValue f={f} />
                  </div>
                </td>
                <td className={cx("num px-3 py-2 text-right", ksTone(f.ks))}>{fmt(f.ks, 2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
