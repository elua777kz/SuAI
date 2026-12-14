import { ExternalLink } from "lucide-react";
import { useState } from "react";
import { useMeta, useOpenApi } from "../api/hooks";
import { PageHeader, Segmented } from "../components/ui/Controls";
import { Async } from "../components/ui/States";
import { BentoGrid, KV, Widget } from "../components/ui/Widget";
import { useT } from "../lib/i18n";

type Op = { method: string; path: string; summary: string; tag: string; params: string[]; auth: boolean };

function operations(spec: Record<string, unknown>): Op[] {
  const paths = (spec.paths ?? {}) as Record<string, Record<string, { summary?: string; tags?: string[]; parameters?: { name: string; in: string }[] }>>;
  const out: Op[] = [];
  for (const [p, ops] of Object.entries(paths))
    for (const [m, o] of Object.entries(ops)) {
      const params = (o.parameters ?? []).filter((x) => x.in !== "header").map((x) => x.name);
      const auth = (o.parameters ?? []).some((x) => x.in === "header" && x.name.toLowerCase() === "x-api-key");
      out.push({ method: m.toUpperCase(), path: p, summary: o.summary ?? "", tag: o.tags?.[0] ?? "", params, auth });
    }
  return out;
}

function Code({ children }: { children: string }) {
  return (
    <pre className="num overflow-x-auto rounded-md border border-border bg-bg-0 p-3 text-[12px] leading-5 text-text-2">
      <code>{children}</code>
    </pre>
  );
}

export default function DeveloperApi() {
  const { t } = useT();
  const spec = useOpenApi();
  const meta = useMeta();
  const [method, setMethod] = useState<"" | "GET" | "POST">("");
  const base = `${window.location.origin}/api/v1`;
  return (
    <>
      <PageHeader title={t("nav.api")} sub={t("page.api.sub")}>
        <a href="/api/docs" target="_blank" rel="noreferrer" className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-border px-3 text-xs text-text-2 hover:text-text-1">
          OpenAPI / Swagger UI <ExternalLink size={12} aria-hidden />
        </a>
      </PageHeader>
      <BentoGrid>
        <Widget title={t("api.endpoint")} span={4}>
          <dl>
            <KV k="Base URL" v={<span className="break-all">{base}</span>} />
            <KV k={t("set.version")} v={meta.data ? `${meta.data.api_version} · ${meta.data.version}` : "—"} />
            <KV k={t("common.mode")} v={meta.data?.mode ?? "—"} tone={meta.data?.mode === "demo" ? "warn" : undefined} />
            <KV k="Format" v="JSON · UTC ISO-8601" />
            <KV k="Units" v="mm · m³ · % VWC · °C · m/s" />
          </dl>
        </Widget>
        <Widget title={t("api.ingestion")} span={8}>
          <p className="mb-2 text-sm text-text-2">
            Readings are pushed per sensor code. Requests need the <span className="num text-text-1">X-API-Key</span> header matching the server's <span className="num text-text-1">SUAI_INGEST_KEY</span>; ingestion is disabled (503) when no key is configured.
          </p>
          <Code>{`curl -X POST ${base}/sensors/F-01-SM10/readings \\
  -H "X-API-Key: $SUAI_INGEST_KEY" -H "Content-Type: application/json" \\
  -d '{"readings":[{"ts":"2026-07-20T09:00:00Z","vwc_pct":27.4,"battery_pct":81,"signal_dbm":-71}]}'`}</Code>
        </Widget>
        <Widget
          title={t("api.endpoints")}
          span={12}
          meta={spec.data && <span className="num">{operations(spec.data).length}</span>}
          actions={
            <Segmented
              label="Method"
              value={method}
              onChange={setMethod}
              options={[
                { value: "", label: t("common.all") },
                { value: "GET", label: "GET" },
                { value: "POST", label: "POST" },
              ]}
            />
          }
        >
          <Async q={spec}>
            {(s) => (
              <div className="-mx-3.5 overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      {["Method", "Path", "Query", "Description"].map((h) => (
                        <th key={h} scope="col" className="tlabel px-3 py-2 text-left font-normal">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {operations(s)
                      .filter((o) => !method || o.method === method)
                      .map((o) => (
                        <tr key={o.method + o.path} className="border-b border-border/40 last:border-0">
                          <td className={`num px-3 py-1.5 text-xs ${o.method === "GET" ? "text-data-water" : "text-data-warn"}`}>{o.method}</td>
                          <td className="num whitespace-nowrap px-3 py-1.5 text-text-1">
                            {o.path}
                            {o.auth && <span className="ml-2 text-[10px] text-text-3">X-API-Key</span>}
                          </td>
                          <td className="num px-3 py-1.5 text-xs text-text-3">{o.params.join(", ") || "—"}</td>
                          <td className="px-3 py-1.5 text-text-2">{o.summary}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </Async>
        </Widget>
      </BentoGrid>
    </>
  );
}
