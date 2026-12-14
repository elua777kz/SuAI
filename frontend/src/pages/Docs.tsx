import type { ReactNode } from "react";
import { useMeta } from "../api/hooks";
import { PageHeader } from "../components/ui/Controls";
import { BentoGrid, Widget } from "../components/ui/Widget";
import { useT } from "../lib/i18n";

function Def({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[88px_1fr] gap-3 border-b border-border/40 py-1.5 last:border-0">
      <dt className="num text-text-1">{term}</dt>
      <dd className="text-text-2">{children}</dd>
    </div>
  );
}

const GLOSSARY: [string, string][] = [
  ["ET₀", "Reference evapotranspiration of a hypothetical grass surface, FAO-56 Penman–Monteith, mm/day."],
  ["Kc", "Crop coefficient for the current growth stage (FAO-56 Table 12, single-coefficient approach)."],
  ["ETc", "Crop evapotranspiration = Kc × ET₀; adjusted ETc multiplies by the stress coefficient Ks."],
  ["Zr", "Effective rooting depth, grown linearly from Zr,min to Zr,max over the development stage."],
  ["θFC / θWP", "Volumetric water content at field capacity / permanent wilting point (FAO-56 Table 19)."],
  ["TAW", "Total available water in the root zone = 1000 (θFC − θWP) Zr, mm."],
  ["RAW", "Readily available water = p × TAW; depletion beyond RAW starts water stress."],
  ["Dr", "Root-zone depletion below field capacity, mm. 0 = full; TAW = wilting point."],
  ["Ks", "Water-stress coefficient: 1 when Dr ≤ RAW, falls linearly to 0 at TAW."],
  ["VWC", "Volumetric water content measured by soil sensors, %."],
];

export default function Docs() {
  const { t } = useT();
  const meta = useMeta();
  return (
    <>
      <PageHeader title={t("nav.docs")} sub={t("page.docs.sub")} />
      <BentoGrid>
        <Widget title={t("docs.provenance")} span={6}>
          <div className="flex flex-col gap-2 text-sm leading-6 text-text-2">
            {meta.data?.mode === "demo" ? (
              <p className="text-data-warn">{meta.data.data_notice}</p>
            ) : (
              <p>Live mode: weather from Open-Meteo, sensor readings from authenticated ingestion.</p>
            )}
            <p>Every value carries its source: sensor, model (water balance), flow meter or manual log. Weather is labelled with the provider and the synchronization time.</p>
            <p>Missing data is never filled with zeros. Charts break lines at gaps and heatmaps hatch hours without data.</p>
            <p>
              Weather data in live mode: <a className="text-data-water underline-offset-2 hover:underline" href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>, licensed CC BY 4.0.
            </p>
          </div>
        </Widget>
        <Widget title={t("docs.kinds")} span={6}>
          <dl className="text-sm">
            <Def term="FAO-56">Deterministic agronomic calculations. They drive every irrigation recommendation and are reproducible from the inputs.</Def>
            <Def term="ML">Experimental statistical forecast of ET₀, shown in indigo, with validation against a persistence baseline. It never changes a recommendation.</Def>
            <Def term="Text">Explanations assembled from fixed templates. No language model is used in this release.</Def>
          </dl>
        </Widget>
        <Widget title={t("docs.glossary")} span={8}>
          <dl className="text-sm">
            {GLOSSARY.map(([k, v]) => (
              <Def key={k} term={k}>
                {v}
              </Def>
            ))}
          </dl>
        </Widget>
        <Widget title={t("docs.units")} span={4}>
          <dl className="text-sm">
            <Def term="mm">Water depth over the field; 1 mm on 1 ha = 10 m³.</Def>
            <Def term="m³">Gross volume delivered, including application losses.</Def>
            <Def term="%">Volumetric water content (VWC) or relative humidity.</Def>
            <Def term="MJ/m²">Daily incoming shortwave radiation.</Def>
            <Def term="m/s">Wind speed, converted to 2 m height.</Def>
            <Def term="dBm">Radio signal strength of a sensor.</Def>
          </dl>
        </Widget>
        <Widget title={t("docs.references")} span={12}>
          <ul className="flex flex-col gap-1 text-sm text-text-2">
            <li>Allen R.G., Pereira L.S., Raes D., Smith M. (1998). Crop evapotranspiration — Guidelines for computing crop water requirements. FAO Irrigation and Drainage Paper 56. Rome: FAO.</li>
            <li>Repository documentation: docs/methodology.md, docs/design-system.md, docs/frontend-architecture.md, docs/accessibility.md.</li>
          </ul>
        </Widget>
      </BentoGrid>
    </>
  );
}
