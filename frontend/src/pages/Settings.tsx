import type { ReactNode } from "react";
import { useMeta } from "../api/hooks";
import { PageHeader, Segmented } from "../components/ui/Controls";
import { BentoGrid, KV, Widget } from "../components/ui/Widget";
import { LANGS, useT } from "../lib/i18n";
import { usePrefs } from "../lib/prefs";

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/50 py-3 last:border-0">
      <div>
        <div className="text-sm text-text-1">{label}</div>
        {hint && <div className="text-xs text-text-3">{hint}</div>}
      </div>
      {children}
    </div>
  );
}

export default function Settings() {
  const { t } = useT();
  const { prefs, set } = usePrefs();
  const meta = useMeta();
  const btn = "min-h-8 rounded-md border border-border px-3 text-xs text-text-2 hover:border-border-strong hover:text-text-1";
  return (
    <>
      <PageHeader title={t("nav.settings")} sub={t("page.settings.sub")} />
      <BentoGrid>
        <Widget title={t("set.interface")} span={8}>
          <Row label={t("common.language")}>
            <Segmented label={t("common.language")} value={prefs.lang} onChange={(lang) => set({ lang })} options={LANGS.map((l) => ({ value: l.code, label: l.label }))} />
          </Row>
          <Row label={t("set.time")} hint={t("set.timeHint")}>
            <Segmented
              label={t("set.time")}
              value={prefs.timeDisplay}
              onChange={(timeDisplay) => set({ timeDisplay })}
              options={[
                { value: "farm", label: t("set.farmLocal") },
                { value: "utc", label: "UTC" },
              ]}
            />
          </Row>
          <Row label={t("set.sidebar")}>
            <Segmented
              label={t("set.sidebar")}
              value={prefs.sidebarCollapsed ? "c" : "e"}
              onChange={(v) => set({ sidebarCollapsed: v === "c" })}
              options={[
                { value: "e", label: t("set.expanded") },
                { value: "c", label: t("set.collapsed") },
              ]}
            />
          </Row>
          <Row label={t("set.layout")} hint={prefs.layout ? t("set.customized") : t("set.default")}>
            <button type="button" className={btn} disabled={!prefs.layout} onClick={() => set({ layout: null })}>
              {t("common.reset")}
            </button>
          </Row>
          <Row label={t("set.stored")} hint={t("set.storedHint")}>
            <button
              type="button"
              className={btn}
              onClick={() => set({ lang: "en", sidebarCollapsed: false, farmId: null, fieldId: null, layout: null, timeDisplay: "farm" })}
            >
              {t("set.resetAll")}
            </button>
          </Row>
        </Widget>
        <Widget title={t("set.deployment")} span={4}>
          <dl>
            <KV k={t("common.mode")} v={meta.data?.mode ?? "—"} tone={meta.data?.mode === "demo" ? "warn" : undefined} />
            <KV k={t("set.version")} v={meta.data?.version ?? "—"} />
            <KV k="API" v={meta.data?.api_version ?? "—"} />
          </dl>
          <p className="mt-3 text-xs leading-5 text-text-3">
            Server configuration uses environment variables (SUAI_MODE, SUAI_DATABASE_URL, SUAI_INGEST_KEY). Farm and field records are managed through the database in this release.
          </p>
        </Widget>
      </BentoGrid>
    </>
  );
}
