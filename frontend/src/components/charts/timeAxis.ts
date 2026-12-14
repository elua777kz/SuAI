import { fmtDay, fmtHour, localHour, timeZone } from "../../lib/format";

/** Tick positions for a UTC time series rendered in the farm time zone. */
export function timeTicks(times: Date[], maxTicks: number): { i: number; label: string; major: boolean }[] {
  if (!times.length) return [];
  const spanH = (times[times.length - 1].getTime() - times[0].getTime()) / 3_600_000;
  const daily = spanH > 72;
  const out: { i: number; label: string; major: boolean }[] = [];
  if (daily) {
    const midnights = times.map((t, i) => ({ t, i })).filter(({ t }) => localHour(t) === 0);
    const step = Math.max(1, Math.ceil(midnights.length / maxTicks));
    midnights.forEach(({ t, i }, k) => {
      if (k % step === 0) out.push({ i, label: fmtDay(isoLocalDay(t)), major: true });
    });
    return out;
  }
  const candidates = [3, 6, 12, 24];
  const step = candidates.find((s) => spanH / s <= maxTicks) ?? 24;
  times.forEach((t, i) => {
    const h = localHour(t);
    if (h % step === 0) out.push({ i, label: h === 0 ? fmtDay(isoLocalDay(t)) : fmtHour(t), major: h === 0 });
  });
  return out;
}

/** The farm-local calendar day (YYYY-MM-DD) of a UTC instant. */
export function isoLocalDay(t: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: timeZone(), year: "numeric", month: "2-digit", day: "2-digit" }).format(t);
}

export function niceExtent(values: (number | null | undefined)[], pad = 0.08, floor?: number, ceil?: number): [number, number] {
  const v = values.filter((x): x is number => x !== null && x !== undefined && Number.isFinite(x));
  if (!v.length) return [0, 1];
  let lo = Math.min(...v);
  let hi = Math.max(...v);
  if (lo === hi) {
    lo -= 1;
    hi += 1;
  }
  const p = (hi - lo) * pad;
  lo -= p;
  hi += p;
  if (floor !== undefined) lo = Math.max(lo, floor);
  if (ceil !== undefined) hi = Math.min(hi, ceil);
  return [lo, hi];
}
