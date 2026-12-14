import { useState } from "react";
import { useActivity } from "../api/hooks";
import { FilterRow, PageHeader, Segmented, Select } from "../components/ui/Controls";
import { Async } from "../components/ui/States";
import { StatusLabel } from "../components/ui/Status";
import { Widget } from "../components/ui/Widget";
import { fmtDateTime } from "../lib/format";
import { useT } from "../lib/i18n";
import { useSelection } from "../lib/selection";

export default function Logs() {
  const { t } = useT();
  const { farm, fields } = useSelection();
  const [level, setLevel] = useState("");
  const [category, setCategory] = useState("");
  const [fieldId, setFieldId] = useState(0);
  const q = useActivity({ farmId: farm?.id, fieldId: fieldId || null, level, category, limit: 300 });
  return (
    <>
      <PageHeader title={t("nav.logs")} sub={t("page.logs.sub")} />
      <FilterRow className="mb-3">
        <Segmented
          label={t("common.level")}
          value={level}
          onChange={setLevel}
          options={[
            { value: "", label: t("common.all") },
            { value: "info", label: t("status.info") },
            { value: "warning", label: t("status.warning") },
            { value: "critical", label: t("status.critical") },
          ]}
        />
        <Select
          label={t("common.category")}
          value={category}
          onChange={setCategory}
          options={[{ value: "", label: t("common.all") }, ...["irrigation", "sensor", "weather", "system", "ai"].map((c) => ({ value: c, label: t(`cat.${c}`) }))]}
          className="w-44"
        />
        <Select label={t("common.field")} value={fieldId} onChange={setFieldId} options={[{ value: 0, label: t("top.allFields") }, ...fields.map((f) => ({ value: f.id, label: f.code }))]} className="w-36" />
      </FilterRow>
      <Widget title={`${t("nav.logs")} · ${farm?.name ?? ""}`} span={12} meta={q.data && <span className="num">{q.data.length}</span>}>
        <Async q={q} empty={(d) => d.length === 0}>
          {(items) => (
            <div className="-mx-3.5 overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border">
                    {[t("common.time"), t("common.level"), t("common.category"), t("common.field"), t("common.event")].map((h) => (
                      <th key={h} scope="col" className="tlabel whitespace-nowrap px-3 py-2 text-left font-normal">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {items.map((a) => (
                    <tr key={a.id} className="border-b border-border/40 last:border-0">
                      <td className="num whitespace-nowrap px-3 py-1.5 text-text-3">{fmtDateTime(a.ts)}</td>
                      <td className="px-3 py-1.5">
                        <StatusLabel status={a.level} label={t(`status.${a.level}`)} />
                      </td>
                      <td className="px-3 py-1.5 text-text-2">{t(`cat.${a.category}`)}</td>
                      <td className="num px-3 py-1.5 text-text-2">{fields.find((f) => f.id === a.field_id)?.code ?? "—"}</td>
                      <td className="px-3 py-1.5 text-text-1">{t(`log.${a.code}`, a.params as Record<string, string>)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Async>
      </Widget>
    </>
  );
}
