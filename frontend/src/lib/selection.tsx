/* Global farm / field selection shared by the top bar and all pages. */
import { createContext, useContext, useEffect, useMemo, type ReactNode } from "react";
import type { Farm, FieldSummary } from "../api/client";
import { useFarms, useFields } from "../api/hooks";
import { setFormatContext } from "./format";
import { usePrefs } from "./prefs";

type Sel = {
  farms: Farm[];
  farm: Farm | null;
  fields: FieldSummary[];
  field: FieldSummary | null;
  setFarm: (id: number) => void;
  setField: (id: number) => void;
  loading: boolean;
  error: unknown;
};

const Ctx = createContext<Sel>({ farms: [], farm: null, fields: [], field: null, setFarm: () => {}, setField: () => {}, loading: true, error: null });

export function SelectionProvider({ children }: { children: ReactNode }) {
  const { prefs, set } = usePrefs();
  const farmsQ = useFarms();
  const farms = farmsQ.data ?? [];
  const farm = farms.find((f) => f.id === prefs.farmId) ?? farms[0] ?? null;
  const fieldsQ = useFields(farm?.id);
  const fields = useMemo(() => (fieldsQ.data ?? []).filter((f) => f.farm_id === farm?.id), [fieldsQ.data, farm?.id]);
  const field = fields.find((f) => f.id === prefs.fieldId) ?? fields[0] ?? null;

  const tz = prefs.timeDisplay === "utc" ? "UTC" : farm?.timezone ?? "Asia/Almaty";
  setFormatContext(prefs.lang, tz); // synchronous so the very first render formats correctly
  useEffect(() => setFormatContext(prefs.lang, tz), [prefs.lang, tz]);

  const value = useMemo<Sel>(
    () => ({
      farms,
      farm,
      fields,
      field,
      setFarm: (id) => set({ farmId: id, fieldId: null }),
      setField: (id) => set({ fieldId: id }),
      loading: farmsQ.isLoading || fieldsQ.isLoading,
      error: farmsQ.error ?? fieldsQ.error,
    }),
    [farms, farm, fields, field, set, farmsQ.isLoading, fieldsQ.isLoading, farmsQ.error, fieldsQ.error],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useSelection = () => useContext(Ctx);
