import type { Activity } from "../../api/client";
import { fmtDateTime } from "../../lib/format";
import { useT } from "../../lib/i18n";
import { StatusLabel } from "../ui/Status";

export function ActivityList({ items, max }: { items: Activity[]; max?: number }) {
  const { t } = useT();
  const list = max ? items.slice(0, max) : items;
  if (!list.length) return <p className="text-sm text-text-3">{t("common.noData")}</p>;
  return (
    <ol className="-my-1 flex flex-col">
      {list.map((a) => (
        <li key={a.id} className="grid grid-cols-[auto_1fr] gap-x-2.5 border-b border-border/50 py-2 last:border-0">
          <StatusLabel status={a.level} compact className="mt-0.5" />
          <div className="min-w-0">
            <p className="text-sm text-text-1">{t(`log.${a.code}`, a.params as Record<string, string>)}</p>
            <p className="num text-[11px] text-text-3">
              {fmtDateTime(a.ts)} · {t(`cat.${a.category}`)}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
