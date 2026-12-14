import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { NavLink } from "react-router-dom";
import { useMeta } from "../../api/hooks";
import { cx } from "../../lib/cx";
import { useT } from "../../lib/i18n";
import { usePrefs } from "../../lib/prefs";
import { Logo } from "./Logo";
import { NAV } from "./nav";

const GROUPS = ["operate", "analyse", "system"] as const;

export function NavList({ collapsed, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const { t } = useT();
  return (
    <div className="flex flex-col gap-4">
      {GROUPS.map((g) => (
        <div key={g}>
          {collapsed ? <div className="mx-auto mb-2 h-px w-6 bg-border" /> : <div className="tlabel mb-1.5 px-3 !text-[10px]">{t(`nav.group.${g}`)}</div>}
          <ul className="flex flex-col gap-0.5">
            {NAV.filter((n) => n.group === g).map((n) => (
              <li key={n.to}>
                <NavLink
                  to={n.to}
                  end={n.to === "/"}
                  onClick={onNavigate}
                  title={collapsed ? t(n.key) : undefined}
                  className={({ isActive }) =>
                    cx(
                      "group relative flex min-h-9 items-center gap-3 rounded-md text-sm transition-colors duration-[var(--duration-fast)]",
                      collapsed ? "mx-auto w-10 justify-center" : "px-3",
                      isActive ? "bg-surface-2 text-text-1" : "text-text-2 hover:bg-surface/80 hover:text-text-1",
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && <span aria-hidden className="absolute -left-2 top-2 bottom-2 w-0.5 rounded-full bg-data-water" />}
                      <n.icon size={17} strokeWidth={1.5} aria-hidden className={isActive ? "text-data-water" : "text-text-3 group-hover:text-text-2"} />
                      {collapsed ? <span className="sr-only">{t(n.key)}</span> : <span className="truncate">{t(n.key)}</span>}
                    </>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function Sidebar() {
  const { t } = useT();
  const { prefs, set } = usePrefs();
  const meta = useMeta();
  const collapsed = prefs.sidebarCollapsed;
  return (
    <aside
      aria-label={t("nav.primary")}
      className={cx(
        // The column stretches with the page (continuous border/background); the content stays pinned.
        "hidden shrink-0 border-r border-border bg-bg-1 transition-[width] duration-[var(--duration-base)] ease-[var(--ease-out)] lg:block",
        collapsed ? "w-16" : "w-[228px]",
      )}
    >
      <div className="sticky top-0 flex h-dvh flex-col">
      <div className={cx("flex h-14 items-center border-b border-border", collapsed ? "justify-center" : "px-4")}>
        <Logo collapsed={collapsed} />
      </div>
      <nav className={cx("flex-1 overflow-y-auto py-4", collapsed ? "px-2" : "px-3")}>
        <NavList collapsed={collapsed} />
      </nav>
      <div className={cx("flex items-center border-t border-border py-2", collapsed ? "flex-col gap-2 px-2" : "gap-2 px-3")}>
        {!collapsed && meta.data && (
          <div className="num min-w-0 flex-1 truncate text-[10px] text-text-3">
            v{meta.data.version} · API {meta.data.api_version}
          </div>
        )}
        <button
          type="button"
          onClick={() => set({ sidebarCollapsed: !collapsed })}
          aria-label={collapsed ? t("nav.expand") : t("nav.collapse")}
          aria-expanded={!collapsed}
          title={collapsed ? t("nav.expand") : t("nav.collapse")}
          className="grid size-8 place-items-center rounded-md text-text-3 hover:bg-surface-2 hover:text-text-1"
        >
          {collapsed ? <PanelLeftOpen size={16} strokeWidth={1.5} /> : <PanelLeftClose size={16} strokeWidth={1.5} />}
        </button>
      </div>
      </div>
    </aside>
  );
}
