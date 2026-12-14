import { Link } from "react-router-dom";
import { useFields } from "../api/hooks";
import { PageHeader } from "../components/ui/Controls";
import { Async } from "../components/ui/States";
import { StatusLabel } from "../components/ui/Status";
import { BentoGrid, KV, Widget } from "../components/ui/Widget";
import { fmt } from "../lib/format";
import { useT } from "../lib/i18n";
import { useSelection } from "../lib/selection";

export default function Farms() {
  const { t } = useT();
  const { farms, farm: current, setFarm } = useSelection();
  const all = useFields(null);
  return (
    <>
      <PageHeader title={t("nav.farms")} sub={t("page.farms.sub")} />
      <BentoGrid>
        {farms.map((farm) => {
          const fs = (all.data ?? []).filter((f) => f.farm_id === farm.id);
          const counts = ["optimal", "attention", "critical"].map((s) => fs.filter((f) => f.status === s).length);
          return (
            <Widget
              key={farm.id}
              title={farm.name}
              span={6}
              meta={farm.is_demo && <span className="tlabel !text-data-warn">{t("top.demo")}</span>}
              actions={
                current?.id === farm.id ? (
                  <span className="tlabel !text-data-water">●</span>
                ) : (
                  <button type="button" onClick={() => setFarm(farm.id)} className="-my-1 rounded-sm border border-border px-2 py-0.5 text-xs text-text-2 hover:border-border-strong hover:text-text-1">
                    {t("common.open")}
                  </button>
                )
              }
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <dl>
                  <KV k={t("m.location")} v={farm.region} />
                  <KV k="Lat / Lon" v={`${fmt(farm.latitude, 3)}, ${fmt(farm.longitude, 3)}`} />
                  <KV k={t("m.elevation")} v={fmt(farm.elevation_m)} unit="m" />
                  <KV k={t("m.area")} v={fmt(farm.total_area_ha, 1)} unit="ha" />
                  <KV k="TZ" v={farm.timezone} />
                </dl>
                <div>
                  <div className="mb-2 flex gap-3 text-xs">
                    {counts.map((c, i) => (
                      <span key={i} className="num">
                        <StatusLabel status={["optimal", "attention", "critical"][i]} label={String(c)} />
                      </span>
                    ))}
                  </div>
                  <Async q={all}>
                    {() => (
                      <ul className="flex flex-col">
                        {fs.map((f) => (
                          <li key={f.id} className="flex items-center justify-between gap-2 border-b border-border/50 py-1.5 last:border-0">
                            <Link to={`/fields/${f.id}`} className="min-w-0 truncate text-sm text-text-2 hover:text-text-1">
                              <span className="num text-text-1">{f.code}</span> {t(`crop.${f.crop}`)} <span className="num text-xs text-text-3">{fmt(f.area_ha, 1)} ha</span>
                            </Link>
                            <StatusLabel status={f.status} compact />
                          </li>
                        ))}
                      </ul>
                    )}
                  </Async>
                </div>
              </div>
            </Widget>
          );
        })}
      </BentoGrid>
      <p className="mt-3 text-[11px] text-text-3">{t("farms.noBoundaries")}</p>
    </>
  );
}
