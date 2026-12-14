import type { components } from "./schema";

/** Types generated from the backend OpenAPI contract (npm run gen:api). */
export type Schemas = components["schemas"];
export type Meta = Schemas["Meta"];
export type Health = Schemas["Health"];
export type Farm = Schemas["FarmOut"];
export type FieldSummary = Schemas["FieldSummary"];
export type FieldDetail = Schemas["FieldDetail"];
export type Sensor = Schemas["SensorOut"];
export type Moisture = Schemas["MoistureOut"];
export type WaterBalance = Schemas["WaterBalanceOut"];
export type BalanceDay = Schemas["BalanceDayOut"];
export type Recommendation = Schemas["RecommendationOut"];
export type Heatmap = Schemas["HeatmapOut"];
export type IrrigationEvent = Schemas["IrrigationEventOut"];
export type WaterAnalytics = Schemas["WaterAnalyticsOut"];
export type Weather = Schemas["WeatherOut"];
export type WeatherHour = Schemas["WeatherHourOut"];
export type WeatherDay = Schemas["WeatherDayOut"];
export type AiAnalysis = Schemas["AiAnalysisOut"];
export type Activity = Schemas["ActivityOut"];
export type Overview = Schemas["OverviewOut"];

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

const BASE = import.meta.env.VITE_API_BASE ?? "";

export async function getJson<T>(path: string, params?: Record<string, string | number | undefined | null>): Promise<T> {
  const url = new URL(BASE + path, window.location.origin);
  for (const [k, v] of Object.entries(params ?? {})) if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) {
    let detail = res.statusText;
    try {
      detail = (await res.json()).detail ?? detail;
    } catch {
      /* non-JSON error */
    }
    throw new ApiError(res.status, String(detail));
  }
  return res.json() as Promise<T>;
}
