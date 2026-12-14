import { describe, expect, it } from "vitest";
import spec from "../../openapi.json";
import { DICTS, translate } from "../lib/i18n";

describe("i18n", () => {
  const en = DICTS.en as Record<string, string>;
  const kk = DICTS.kk as Record<string, string>;

  it("has the same keys in English and Kazakh", () => {
    expect(Object.keys(kk).sort()).toEqual(Object.keys(en).sort());
  });

  it("has no empty translations", () => {
    for (const [k, v] of [...Object.entries(en), ...Object.entries(kk)]) expect(v.trim(), k).not.toBe("");
  });

  it("keeps interpolation placeholders consistent", () => {
    const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    for (const k of Object.keys(en)) expect(ph(kk[k]), k).toBe(ph(en[k]));
  });

  it("interpolates parameters and renders missing ones as a dash", () => {
    expect(translate("en", "log.battery_low", { sensor: "F-01-SM60", pct: null })).toContain("—");
  });

  it("translates every enum value the API can return", () => {
    type Prop = { enum?: string[]; anyOf?: { enum?: string[] }[] };
    const schemas = (spec as unknown as { components: { schemas: Record<string, { properties?: Record<string, Prop> }> } }).components.schemas;
    const prefix: Record<string, string> = { level: "status", status: "status", moisture_status: "status", validation_status: "val", action: "action", depletion_source: "source" };
    let checked = 0;
    for (const s of Object.values(schemas))
      for (const [prop, def] of Object.entries(s.properties ?? {})) {
        const values = def.enum ?? def.anyOf?.find((x) => x.enum)?.enum;
        if (!values || !prefix[prop]) continue;
        for (const v of values) {
          checked++;
          expect(en[`${prefix[prop]}.${v}`], `${prefix[prop]}.${v}`).toBeTruthy();
        }
      }
    expect(checked).toBeGreaterThan(20);
  });
});
