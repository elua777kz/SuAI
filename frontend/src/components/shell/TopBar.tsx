import { Bell, CloudCog, Languages, Menu, Search } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useActivity, useHealth, useMeta, useSensors } from "../../api/hooks";
import { cx } from "../../lib/cx";
import { fmtDateTime } from "../../lib/format";
import { LANGS, useT } from "../../lib/i18n";
import { usePrefs } from "../../lib/prefs";
import { useSelection } from "../../lib/selection";
import { statusTone } from "../../lib/tone";
import { Select } from "../ui/Controls";
import { Popover } from "../ui/Popover";
import { Dot, StatusLabel } from "../ui/Status";
import { LogoMark } from "./Logo";
import { NAV } from "./nav";

export function DataSourceIndicator() {
  const { t } = useT();
  const meta = useMeta();
  if (!meta.data) return null;
  const demo = meta.data.mode === "demo";
  return (
    <div
      className={cx(
        "flex min-h-8 items-center gap-2 rounded-md border px-2 text-xs",
        demo ? "border-data-warn/40 text-data-warn" : "border-border text-text-2",
      )}
      title={meta.data.data_notice ?? undefined}
    >
      <span className="tlabel !text-current">{demo ? t("top.demo") : "LIVE"}</span>
      <span className="hidden text-text-3 2xl:inline">{demo ? t("top.scenarioClock") : t("top.liveClock")}</span>
      <span className="num hidden text-text-1 md:inline">{fmtDateTime(meta.data.now)}</span>
    </div>
  );
}

function HealthMenu() {
  const { t } = useT();
  const h = useHealth();
  const status = h.data?.status ?? "unknown";
  const tone = statusTone(status);
  const weather = h.data?.components.find((c) => c.name === "weather_provider");
  return (
    <>
      <Popover
        label={t("top.weatherSync")}
        buttonClassName="hidden xl:flex"
        trigger={
          <>
            <CloudCog size={15} strokeWidth={1.5} aria-hidden />
            <span className="num text-xs">{h.data?.latest_weather_sync ? fmtDateTime(h.data.latest_weather_sync) : "—"}</span>
          </>
        }
      >
        {() => (
          <div className="p-3 text-sm">
            <div className="tlabel mb-2">{t("top.weatherSync")}</div>
            {weather ? <StatusLabel status={weather.status} /> : "—"}
            <p className="mt-1 text-xs text-text-3">{weather?.detail}</p>
          </div>
        )}
      </Popover>
      <Popover
        label={t("top.systemHealth")}
        trigger={
          <>
            <Dot tone={tone} className="size-2" />
            <span className="hidden text-xs sm:inline">{t(`status.${status}`)}</span>
          </>
        }
      >
        {() => (
          <div className="p-3">
            <div className="tlabel mb-2">{t("top.systemHealth")}</div>
            <ul className="flex flex-col">
              {h.data?.components.map((c) => (
                <li key={c.name} className="flex items-center justify-between gap-3 border-b border-border/60 py-1.5 last:border-0">
                  <span className="text-sm text-text-2">{t(`health.${c.name}`)}</span>
                  <StatusLabel status={c.status} />
                </li>
              ))}
            </ul>
            <Link to="/settings" className="mt-2 block text-xs text-text-3 hover:text-text-1">
              v{h.data?.version} · {h.data?.mode}
            </Link>
          </div>
        )}
      </Popover>
    </>
  );
}

function Notifications() {
  const { t } = useT();
  const { farm } = useSelection();
  const q = useActivity({ farmId: farm?.id, limit: 60 });
  const items = (q.data ?? []).filter((a) => a.level !== "info").slice(0, 8);
  const crit = items.filter((a) => a.level === "critical").length;
  return (
    <Popover
      label={`${t("top.notifications")} (${items.length})`}
      trigger={
        <span className="relative">
          <Bell size={16} strokeWidth={1.5} aria-hidden />
          {items.length > 0 && (
            <span className={cx("num absolute -right-2 -top-1.5 min-w-4 rounded-full px-1 text-center text-[9px] leading-4 text-bg-0", crit ? "bg-data-crit" : "bg-data-warn")}>{items.length}</span>
          )}
        </span>
      }
    >
      {(close) => (
        <div>
          <div className="tlabel border-b border-border px-3 py-2">{t("top.notifications")}</div>
          {items.length === 0 ? (
            <p className="p-3 text-sm text-text-3">{t("top.noNotifications")}</p>
          ) : (
            <ul className="max-h-80 overflow-y-auto">
              {items.map((a) => (
                <li key={a.id} className="flex gap-2.5 border-b border-border/60 px-3 py-2 last:border-0">
                  <StatusLabel status={a.level} compact className="mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-sm text-text-1">{t(`log.${a.code}`, a.params as Record<string, string>)}</p>
                    <p className="num text-[11px] text-text-3">{fmtDateTime(a.ts)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <Link to="/logs" onClick={close} className="block border-t border-border px-3 py-2 text-xs text-text-2 hover:text-text-1">
            {t("top.viewAll")} →
          </Link>
        </div>
      )}
    </Popover>
  );
}

function LanguageMenu() {
  const { t, lang } = useT();
  const { set } = usePrefs();
  return (
    <Popover
      label={t("top.language")}
      trigger={
        <>
          <Languages size={15} strokeWidth={1.5} aria-hidden />
          <span className="num text-xs">{LANGS.find((l) => l.code === lang)?.short}</span>
        </>
      }
      panelClassName="!w-44"
    >
      {(close) => (
        <ul className="p-1" role="listbox" aria-label={t("top.language")}>
          {LANGS.map((l) => (
            <li key={l.code}>
              <button
                type="button"
                role="option"
                aria-selected={l.code === lang}
                onClick={() => {
                  set({ lang: l.code });
                  close();
                }}
                className={cx("flex w-full items-center justify-between rounded-sm px-2.5 py-1.5 text-sm", l.code === lang ? "bg-border text-text-1" : "text-text-2 hover:bg-border/60")}
              >
                {l.label}
                <span className="num text-[10px] text-text-3">{l.short}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Popover>
  );
}

function SearchBox() {
  const { t } = useT();
  const nav = useNavigate();
  const { fields } = useSelection();
  const sensors = useSensors();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [idx, setIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [];
    const pages = NAV.map((n) => ({ label: t(n.key), sub: "", to: n.to }));
    const f = fields.map((x) => ({ label: `${x.code} · ${x.name}`, sub: t(`crop.${x.crop}`), to: `/fields/${x.id}` }));
    const se = (sensors.data ?? []).map((x) => ({ label: x.code, sub: `${x.depth_cm} cm · ${t(`status.${x.status}`)}`, to: `/sensors?sensor=${x.code}` }));
    return [...f, ...se, ...pages].filter((r) => `${r.label} ${r.sub}`.toLowerCase().includes(s)).slice(0, 8);
  }, [q, fields, sensors.data, t]);
  const go = (to: string) => {
    nav(to);
    setQ("");
    setOpen(false);
    inputRef.current?.blur();
  };
  return (
    <div className="relative min-w-0 flex-1 md:max-w-xs">
      <label className="flex min-h-8 items-center gap-2 rounded-md border border-border bg-bg-1 px-2.5 focus-within:border-border-strong">
        <Search size={14} strokeWidth={1.5} className="shrink-0 text-text-3" aria-hidden />
        <span className="sr-only">{t("top.searchLabel")}</span>
        <input
          ref={inputRef}
          value={q}
          role="combobox"
          aria-expanded={open && results.length > 0}
          aria-controls="search-results"
          aria-autocomplete="list"
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
            setIdx(0);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") setIdx((i) => Math.min(results.length - 1, i + 1));
            else if (e.key === "ArrowUp") setIdx((i) => Math.max(0, i - 1));
            else if (e.key === "Enter" && results[idx]) go(results[idx].to);
            else if (e.key === "Escape") setOpen(false);
            else return;
            e.preventDefault();
          }}
          placeholder={t("top.search")}
          className="min-w-0 flex-1 bg-transparent py-1 text-sm text-text-1 outline-none placeholder:text-text-3"
        />
        <kbd className="num hidden rounded-xs border border-border px-1 text-[10px] text-text-3 xl:inline">/</kbd>
      </label>
      {open && q && (
        <ul id="search-results" role="listbox" className="absolute left-0 right-0 top-10 z-40 rounded-md border border-border-strong bg-surface-2 p-1 shadow-[0_12px_32px_rgb(0_0_0/0.55)]">
          {results.length === 0 && <li className="px-2.5 py-2 text-sm text-text-3">{t("top.noResults")}</li>}
          {results.map((r, i) => (
            <li key={r.to + r.label} role="option" aria-selected={i === idx}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => go(r.to)}
                className={cx("flex w-full items-center justify-between gap-3 rounded-sm px-2.5 py-1.5 text-left text-sm", i === idx ? "bg-border text-text-1" : "text-text-2")}
              >
                <span className="truncate">{r.label}</span>
                <span className="shrink-0 text-xs text-text-3">{r.sub}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function TopBar({ onMenu }: { onMenu: () => void }) {
  const { t } = useT();
  const { farms, farm, fields, field, setFarm, setField } = useSelection();
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-bg-0/95 backdrop-blur-none">
      <div className="flex h-14 items-center gap-2 px-3 md:px-5">
        <button type="button" onClick={onMenu} aria-label={t("nav.openMenu")} className="grid size-9 place-items-center rounded-md text-text-2 hover:bg-surface-2 lg:hidden">
          <Menu size={18} strokeWidth={1.5} />
        </button>
        <Link to="/" className="lg:hidden" aria-label="SuAI">
          <LogoMark size={26} />
        </Link>
        <div className="hidden items-center gap-2 lg:flex">
          <Select label={t("top.farm")} value={farm?.id ?? 0} onChange={setFarm} options={farms.map((f) => ({ value: f.id, label: f.name }))} className="w-44 xl:w-52" />
          <Select
            label={t("top.field")}
            value={field?.id ?? 0}
            onChange={setField}
            options={fields.map((f) => ({ value: f.id, label: `${f.code} · ${f.name}` }))}
            className="w-40 xl:w-48"
          />
        </div>
        <SearchBox />
        <div className="ml-auto flex shrink-0 items-center gap-1">
          <div className="hidden sm:block">
            <DataSourceIndicator />
          </div>
          <HealthMenu />
          <Notifications />
          <LanguageMenu />
        </div>
      </div>
      <div className="flex items-center gap-2 border-t border-border/60 px-3 py-2 lg:hidden">
        <Select label={t("top.farm")} value={farm?.id ?? 0} onChange={setFarm} options={farms.map((f) => ({ value: f.id, label: f.name }))} className="min-w-0 flex-1" />
        <Select label={t("top.field")} value={field?.id ?? 0} onChange={setField} options={fields.map((f) => ({ value: f.id, label: f.code }))} className="w-24 shrink-0" />
        <div className="shrink-0 sm:hidden">
          <DataSourceIndicator />
        </div>
      </div>
    </header>
  );
}
