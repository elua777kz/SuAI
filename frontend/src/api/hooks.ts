import { keepPreviousData, useQuery } from "@tanstack/react-query";
import * as T from "./client";
import { getJson } from "./client";

const opts = { placeholderData: keepPreviousData, staleTime: 60_000 } as const;

export const useMeta = () => useQuery({ queryKey: ["meta"], queryFn: () => getJson<T.Meta>("/api/v1/meta"), staleTime: 300_000 });
export const useHealth = () =>
  useQuery({ queryKey: ["health"], queryFn: () => getJson<T.Health>("/api/v1/health"), refetchInterval: 60_000 });
export const useFarms = () => useQuery({ queryKey: ["farms"], queryFn: () => getJson<T.Farm[]>("/api/v1/farms"), ...opts });
export const useFields = (farmId?: number | null) =>
  useQuery({ queryKey: ["fields", farmId ?? "all"], queryFn: () => getJson<T.FieldSummary[]>("/api/v1/fields", { farm_id: farmId }), ...opts });
export const useField = (id?: number | null) =>
  useQuery({ queryKey: ["field", id], queryFn: () => getJson<T.FieldDetail>(`/api/v1/fields/${id}`), enabled: !!id, ...opts });
export const useMoisture = (id?: number | null, hours = 168) =>
  useQuery({
    queryKey: ["moisture", id, hours],
    queryFn: () => getJson<T.Moisture>(`/api/v1/fields/${id}/moisture`, { hours }),
    enabled: !!id,
    ...opts,
  });
export const useWaterBalance = (id?: number | null, days = 30, ahead = 7) =>
  useQuery({
    queryKey: ["balance", id, days, ahead],
    queryFn: () => getJson<T.WaterBalance>(`/api/v1/fields/${id}/water-balance`, { days, ahead }),
    enabled: !!id,
    ...opts,
  });
export const useRecommendation = (id?: number | null) =>
  useQuery({
    queryKey: ["rec", id],
    queryFn: () => getJson<T.Recommendation>(`/api/v1/fields/${id}/recommendation`),
    enabled: !!id,
    ...opts,
  });
export const useHeatmap = (farmId?: number | null, fieldId?: number | null, days = 14) =>
  useQuery({
    queryKey: ["heatmap", farmId, fieldId ?? "all", days],
    queryFn: () => getJson<T.Heatmap>("/api/v1/irrigation/heatmap", { farm_id: farmId, field_id: fieldId, days }),
    enabled: !!farmId,
    ...opts,
  });
export const useEvents = (farmId?: number | null, fieldId?: number | null, days = 14) =>
  useQuery({
    queryKey: ["events", farmId, fieldId ?? "all", days],
    queryFn: () => getJson<T.IrrigationEvent[]>("/api/v1/irrigation/events", { farm_id: farmId, field_id: fieldId, days }),
    ...opts,
  });
export const useWaterAnalytics = (farmId?: number | null, days = 14) =>
  useQuery({
    queryKey: ["analytics", farmId, days],
    queryFn: () => getJson<T.WaterAnalytics>("/api/v1/analytics/water", { farm_id: farmId, days }),
    enabled: !!farmId,
    ...opts,
  });
export const useWeather = (farmId?: number | null, hoursBack = 48, hoursAhead = 72, daysBack = 14) =>
  useQuery({
    queryKey: ["weather", farmId, hoursBack, hoursAhead, daysBack],
    queryFn: () =>
      getJson<T.Weather>("/api/v1/weather", { farm_id: farmId, hours_back: hoursBack, hours_ahead: hoursAhead, days_back: daysBack }),
    enabled: !!farmId,
    ...opts,
  });
export const useSensors = (farmId?: number | null) =>
  useQuery({ queryKey: ["sensors", farmId ?? "all"], queryFn: () => getJson<T.Sensor[]>("/api/v1/sensors", { farm_id: farmId }), ...opts });
export const useAiAnalysis = (fieldId?: number | null) =>
  useQuery({
    queryKey: ["ai", fieldId],
    queryFn: () => getJson<T.AiAnalysis>(`/api/v1/ai/fields/${fieldId}/analysis`),
    enabled: !!fieldId,
    ...opts,
  });
export const useActivity = (p: { farmId?: number | null; fieldId?: number | null; level?: string; category?: string; limit?: number }) =>
  useQuery({
    queryKey: ["activity", p],
    queryFn: () =>
      getJson<T.Activity[]>("/api/v1/activity", {
        farm_id: p.farmId,
        field_id: p.fieldId,
        level: p.level || undefined,
        category: p.category || undefined,
        limit: p.limit ?? 100,
      }),
    ...opts,
  });
export const useOverview = (farmId?: number | null) =>
  useQuery({
    queryKey: ["overview", farmId],
    queryFn: () => getJson<T.Overview>("/api/v1/overview", { farm_id: farmId }),
    enabled: !!farmId,
    ...opts,
  });
export const useOpenApi = () =>
  useQuery({ queryKey: ["openapi"], queryFn: () => getJson<Record<string, unknown>>("/api/openapi.json"), staleTime: Infinity });
