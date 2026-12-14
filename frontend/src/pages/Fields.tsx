import { useFields } from "../api/hooks";
import { PageHeader, Segmented } from "../components/ui/Controls";
import { Async } from "../components/ui/States";
import { BentoGrid, Widget } from "../components/ui/Widget";
import { FieldsTable } from "../components/widgets/FieldsTable";
import { useT } from "../lib/i18n";
import { useSelection } from "../lib/selection";
import { useState } from "react";

export default function Fields() {
  const { t } = useT();
  const { farms, farm } = useSelection();
  const [scope, setScope] = useState<"farm" | "all">("farm");
  const q = useFields(scope === "farm" ? farm?.id : null);
  return (
    <>
      <PageHeader title={t("nav.fields")} sub={t("page.fields.sub")}>
        <Segmented
          label={t("top.farm")}
          value={scope}
          onChange={setScope}
          options={[
            { value: "farm", label: farm?.name ?? t("top.farm") },
            { value: "all", label: t("common.all") },
          ]}
        />
      </PageHeader>
      <Async q={q}>
        {(fields) => (
          <BentoGrid>
            {(scope === "farm" ? farms.filter((f) => f.id === farm?.id) : farms).map((fm) => (
              <Widget key={fm.id} title={fm.name} span={12}>
                <FieldsTable fields={fields.filter((f) => f.farm_id === fm.id)} />
              </Widget>
            ))}
          </BentoGrid>
        )}
      </Async>
    </>
  );
}
