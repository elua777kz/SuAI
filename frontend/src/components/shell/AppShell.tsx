import { X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { cx } from "../../lib/cx";
import { useT } from "../../lib/i18n";
import { Logo } from "./Logo";
import { NAV } from "./nav";
import { NavList, Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { MoreHorizontal } from "lucide-react";

function MobileDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useT();
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    panel.current?.querySelector<HTMLElement>("button,a")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab" && panel.current) {
        const els = [...panel.current.querySelectorAll<HTMLElement>("a,button")];
        const first = els[0];
        const last = els[els.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          last.focus();
          e.preventDefault();
        } else if (!e.shiftKey && document.activeElement === last) {
          first.focus();
          e.preventDefault();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      prev?.focus();
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label={t("nav.primary")}>
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div ref={panel} className="absolute inset-y-0 left-0 flex w-[min(280px,85vw)] flex-col border-r border-border bg-bg-1">
        <div className="flex h-14 items-center justify-between border-b border-border px-4">
          <Logo />
          <button type="button" onClick={onClose} aria-label={t("nav.closeMenu")} className="grid size-9 place-items-center rounded-md text-text-2 hover:bg-surface-2">
            <X size={18} strokeWidth={1.5} />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <NavList onNavigate={onClose} />
        </nav>
      </div>
    </div>
  );
}

function BottomNav({ onMore }: { onMore: () => void }) {
  const { t } = useT();
  return (
    <nav aria-label={t("nav.primary")} className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-bg-1 pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="grid grid-cols-5">
        {NAV.filter((n) => n.primary).map((n) => (
          <li key={n.to}>
            <NavLink
              to={n.to}
              end={n.to === "/"}
              className={({ isActive }) => cx("flex min-h-14 flex-col items-center justify-center gap-1 text-[10px]", isActive ? "text-data-water" : "text-text-3")}
            >
              <n.icon size={18} strokeWidth={1.5} aria-hidden />
              <span className="max-w-full truncate px-1">{t(n.key).split(" ")[0]}</span>
            </NavLink>
          </li>
        ))}
        <li>
          <button type="button" onClick={onMore} className="flex min-h-14 w-full flex-col items-center justify-center gap-1 text-[10px] text-text-3">
            <MoreHorizontal size={18} strokeWidth={1.5} aria-hidden />
            {t("nav.more")}
          </button>
        </li>
      </ul>
    </nav>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [drawer, setDrawer] = useState(false);
  const loc = useLocation();
  useEffect(() => setDrawer(false), [loc.pathname]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "/" && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement)) {
        document.querySelector<HTMLInputElement>('input[role="combobox"]')?.focus();
        e.preventDefault();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  return (
    <div className="flex min-h-dvh bg-bg-0">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-md focus:bg-surface-2 focus:px-3 focus:py-2">
        Skip to content
      </a>
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar onMenu={() => setDrawer(true)} />
        <main id="main" tabIndex={-1} className="min-w-0 flex-1 px-3 pb-24 pt-4 outline-none md:px-5 md:pt-5 lg:pb-8">
          {children}
        </main>
      </div>
      <BottomNav onMore={() => setDrawer(true)} />
      <MobileDrawer open={drawer} onClose={() => setDrawer(false)} />
    </div>
  );
}
