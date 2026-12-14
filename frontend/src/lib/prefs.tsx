/* Interface preferences persisted in localStorage. No server-side user data. */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Lang } from "./format";

export type DashboardLayout = { order: string[]; hidden: string[] };

export type Prefs = {
  lang: Lang;
  sidebarCollapsed: boolean;
  farmId: number | null;
  fieldId: number | null;
  layout: DashboardLayout | null;
  timeDisplay: "farm" | "utc";
};

const KEY = "suai.prefs.v1";
const DEFAULTS: Prefs = { lang: "en", sidebarCollapsed: false, farmId: null, fieldId: null, layout: null, timeDisplay: "farm" };

function load(): Prefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULTS;
    const p = { ...DEFAULTS, ...JSON.parse(raw) } as Prefs;
    if (p.lang !== "en" && p.lang !== "kk") p.lang = "en";
    return p;
  } catch {
    return DEFAULTS;
  }
}

const Ctx = createContext<{ prefs: Prefs; set: (p: Partial<Prefs>) => void }>({ prefs: DEFAULTS, set: () => {} });

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Prefs>(load);
  const set = useCallback((p: Partial<Prefs>) => setPrefs((cur) => ({ ...cur, ...p })), []);
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(prefs));
    } catch {
      /* storage unavailable (private mode) — preferences stay in memory */
    }
    document.documentElement.lang = prefs.lang;
  }, [prefs]);
  const value = useMemo(() => ({ prefs, set }), [prefs, set]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const usePrefs = () => useContext(Ctx);
