import { Download, Table2, LineChart as LineIcon } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { downloadCsv } from "../../lib/csv";
import { useT } from "../../lib/i18n";

export type Column<R> = { key: keyof R & string; label: string; format?: (v: R[keyof R], row: R) => ReactNode; align?: "left" | "right" };

/**
 * Wraps every chart: an accessible text summary, a chart ⇄ table toggle (tooltips never
 * gate a value), and CSV export of exactly the rows the chart draws.
 */
export function ChartFrame<R extends Record<string, unknown>>({
  summary,
  rows,
  columns,
  csvName,
  children,
  legend,
  tableMaxHeight = 260,
}: {
  summary: string;
  rows: R[];
  columns: Column<R>[];
  csvName?: string;
  children: ReactNode;
  legend?: ReactNode;
  tableMaxHeight?: number;
}) {
  const { t } = useT();
  const [view, setView] = useState<"chart" | "table">("chart");
  const sid = useId();
  return (
    <figure className="m-0 flex min-w-0 flex-1 flex-col gap-2" aria-describedby={sid}>
      <figcaption id={sid} className="sr-only">
        {summary}
      </figcaption>
      <div className="flex min-h-6 items-center gap-2">
        <div className="min-w-0 flex-1">{legend}</div>
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={() => setView(view === "chart" ? "table" : "chart")}
            aria-pressed={view === "table"}
            title={view === "chart" ? t("common.table") : t("common.chart")}
            aria-label={view === "chart" ? t("common.table") : t("common.chart")}
            className="grid size-7 place-items-center rounded-sm text-text-3 hover:bg-surface-2 hover:text-text-1"
          >
            {view === "chart" ? <Table2 size={14} strokeWidth={1.5} /> : <LineIcon size={14} strokeWidth={1.5} />}
          </button>
          {csvName && (
            <button
              type="button"
              onClick={() => downloadCsv(csvName, rows)}
              title={t("common.csv")}
              aria-label={t("common.csv")}
              className="grid size-7 place-items-center rounded-sm text-text-3 hover:bg-surface-2 hover:text-text-1"
            >
              <Download size={14} strokeWidth={1.5} />
            </button>
          )}
        </div>
      </div>
      {view === "chart" ? (
        children
      ) : (
        <div className="overflow-auto rounded-sm border border-border" style={{ maxHeight: tableMaxHeight }}>
          <table className="w-full border-collapse text-xs">
            <thead className="sticky top-0 bg-surface-2">
              <tr>
                {columns.map((c) => (
                  <th key={c.key} scope="col" className={`tlabel whitespace-nowrap px-2 py-1.5 font-normal ${c.align === "left" ? "text-left" : "text-right"}`}>
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className="border-t border-border/60">
                  {columns.map((c) => (
                    <td key={c.key} className={`num whitespace-nowrap px-2 py-1 ${c.align === "left" ? "text-left text-text-2" : "text-right text-text-1"}`}>
                      {c.format ? c.format(r[c.key], r) : r[c.key] === null || r[c.key] === undefined ? "—" : String(r[c.key])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </figure>
  );
}

export function Legend({ items }: { items: { label: string; color: string; kind?: "line" | "dash" | "box" | "band" | "hatch" | "dot" }[] }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-text-2">
      {items.map((it) => (
        <li key={it.label} className="inline-flex items-center gap-1.5">
          <svg width="14" height="8" aria-hidden className="shrink-0">
            {it.kind === "dash" ? (
              <line x1="0" x2="14" y1="4" y2="4" stroke={it.color} strokeWidth="2" strokeDasharray="3 2" />
            ) : it.kind === "box" ? (
              <rect x="2" y="0" width="10" height="8" rx="1.5" fill={it.color} />
            ) : it.kind === "band" ? (
              <rect x="0" y="0" width="14" height="8" fill={it.color} opacity="0.18" stroke={it.color} strokeOpacity="0.5" />
            ) : it.kind === "hatch" ? (
              <>
                <rect x="0.5" y="0.5" width="13" height="7" fill="none" stroke="var(--color-text-4)" />
                <path d="M2 8 8 0M7 8 13 0" stroke="var(--color-text-4)" />
              </>
            ) : it.kind === "dot" ? (
              <circle cx="7" cy="4" r="3" fill={it.color} />
            ) : (
              <line x1="0" x2="14" y1="4" y2="4" stroke={it.color} strokeWidth="2" />
            )}
          </svg>
          {it.label}
        </li>
      ))}
    </ul>
  );
}
