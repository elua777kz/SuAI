/* Semantic tone → class maps. Tailwind only generates classes it can see literally,
 * so tones are never interpolated into class names. */
export type Tone = "water" | "ok" | "ai" | "warn" | "crit" | "rain" | "off" | "neutral";

export const TEXT: Record<Tone, string> = {
  water: "text-data-water",
  ok: "text-data-ok",
  ai: "text-data-ai",
  warn: "text-data-warn",
  crit: "text-data-crit",
  rain: "text-data-rain",
  off: "text-text-3",
  neutral: "text-text-1",
};
export const BG: Record<Tone, string> = {
  water: "bg-data-water",
  ok: "bg-data-ok",
  ai: "bg-data-ai",
  warn: "bg-data-warn",
  crit: "bg-data-crit",
  rain: "bg-data-rain",
  off: "bg-data-off",
  neutral: "bg-text-2",
};
export const VAR: Record<Tone, string> = {
  water: "var(--color-data-water)",
  ok: "var(--color-data-ok)",
  ai: "var(--color-data-ai)",
  warn: "var(--color-data-warn)",
  crit: "var(--color-data-crit)",
  rain: "var(--color-data-rain)",
  off: "var(--color-data-off)",
  neutral: "var(--color-text-2)",
};

/** Map any domain status to a semantic tone. */
export function statusTone(s: string | null | undefined): Tone {
  switch (s) {
    case "optimal":
    case "online":
    case "ok":
    case "validated":
    case "no_action":
    case "info":
      return "ok";
    case "attention":
    case "stale":
    case "degraded":
    case "warning":
    case "monitor":
    case "dry":
    case "not_better_than_baseline":
      return "warn";
    case "critical":
    case "down":
      return "crit";
    case "irrigate":
    case "excessive":
      return "water";
    case "offline":
    case "unknown":
    case "insufficient_data":
      return "off";
    default:
      return "neutral";
  }
}
