/** Centralised number, unit and time formatting. All API timestamps are UTC ("Z"). */

export type Lang = "en" | "kk";
const LOCALE: Record<Lang, string> = { en: "en-GB", kk: "kk-KZ" };
/* Browsers ship different ICU subsets: Chromium advertises kk-KZ but has no Kazakh date or number
 * data and silently falls back ("M07 20", "Mon", "12,345.6"). Kazakh output is therefore built from
 * our own tables. Numbers use ru-RU separators, which match the Kazakh convention (12 345,6). */
const NUMBER_LOCALE: Record<Lang, string> = { en: "en-GB", kk: "ru-RU" };
const KK_MONTH_SHORT = ["қаң", "ақп", "нау", "сәу", "мам", "мау", "шіл", "там", "қыр", "қаз", "қар", "жел"];
const KK_MONTH_LONG = ["қаңтар", "ақпан", "наурыз", "сәуір", "мамыр", "маусым", "шілде", "тамыз", "қыркүйек", "қазан", "қараша", "желтоқсан"];
const KK_WEEKDAY = ["жс", "дс", "сс", "ср", "бс", "жм", "сб"]; // Sunday first, as Date.getUTCDay()

let currentLang: Lang = "en";
let currentTz = "Asia/Almaty";
export function setFormatContext(lang: Lang, tz: string) {
  currentLang = lang;
  currentTz = tz;
}
export const locale = () => LOCALE[currentLang];
export const timeZone = () => currentTz;

const nfCache = new Map<string, Intl.NumberFormat>();
function nf(digits: number) {
  const key = `${currentLang}|${digits}`;
  let f = nfCache.get(key);
  if (!f) {
    f = new Intl.NumberFormat(NUMBER_LOCALE[currentLang], { minimumFractionDigits: digits, maximumFractionDigits: digits });
    nfCache.set(key, f);
  }
  return f;
}

export const DASH = "—";

/** Format a number; null/undefined/NaN render as an em dash (missing ≠ zero). */
export function fmt(v: number | null | undefined, digits = 0): string {
  if (v === null || v === undefined || Number.isNaN(v)) return DASH;
  return nf(digits).format(v);
}

/** Compact volume: 12 840 m³ → "12.8k" when large. */
export function fmtVolume(v: number | null | undefined): string {
  if (v === null || v === undefined) return DASH;
  if (Math.abs(v) >= 100_000) return `${fmt(v / 1000, 0)}k`;
  if (Math.abs(v) >= 10_000) return `${fmt(v / 1000, 1)}k`;
  return fmt(v, 0);
}

export function fmtSigned(v: number | null | undefined, digits = 0): string {
  if (v === null || v === undefined) return DASH;
  const s = fmt(Math.abs(v), digits);
  return v > 0 ? `+${s}` : v < 0 ? `−${s}` : s;
}

export function pctChange(cur: number, prev: number): number | null {
  if (!prev) return null;
  return ((cur - prev) / prev) * 100;
}

const dtfCache = new Map<string, Intl.DateTimeFormat>();
function dtf(opts: Intl.DateTimeFormatOptions, tz = timeZone()) {
  const key = `${locale()}|${tz}|${JSON.stringify(opts)}`;
  let f = dtfCache.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(locale(), { timeZone: tz, ...opts });
    dtfCache.set(key, f);
  }
  return f;
}

const toDate = (v: string | Date) => (typeof v === "string" ? new Date(v) : v);
/** Calendar dates from the API ("2026-07-20") are plain dates: format them without TZ shifting. */
const plainDate = (d: string) => new Date(`${d}T12:00:00Z`);

/** Calendar and clock fields of an instant in a time zone (locale-independent). */
function parts(v: Date, tz: string) {
  const f = dtfFixed(tz);
  const o: Record<string, string> = {};
  for (const p of f.formatToParts(v)) o[p.type] = p.value;
  const y = Number(o.year), m = Number(o.month), d = Number(o.day);
  return { y, m, d, hh: o.hour, mm: o.minute, wd: new Date(Date.UTC(y, m - 1, d)).getUTCDay() };
}
const fixedCache = new Map<string, Intl.DateTimeFormat>();
function dtfFixed(tz: string) {
  let f = fixedCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-GB", { timeZone: tz, year: "numeric", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    fixedCache.set(tz, f);
  }
  return f;
}
const pad = (n: number) => String(n).padStart(2, "0");
const kk = () => currentLang === "kk";

export const fmtTime = (v: string | Date) => {
  const p = parts(toDate(v), timeZone());
  return `${p.hh}:${p.mm}`;
};
export const fmtHour = (v: string | Date) => parts(toDate(v), timeZone()).hh;
export const fmtDateTime = (v: string | Date) => {
  if (!kk()) return dtf({ day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(toDate(v));
  const p = parts(toDate(v), timeZone());
  return `${pad(p.d)} ${KK_MONTH_SHORT[p.m - 1]}, ${p.hh}:${p.mm}`;
};
export const fmtDay = (d: string) => {
  if (!kk()) return dtf({ day: "2-digit", month: "short" }, "UTC").format(plainDate(d));
  const p = parts(plainDate(d), "UTC");
  return `${pad(p.d)} ${KK_MONTH_SHORT[p.m - 1]}`;
};
export const fmtWeekday = (d: string) =>
  kk() ? KK_WEEKDAY[plainDate(d).getUTCDay()] : dtf({ weekday: "short" }, "UTC").format(plainDate(d));
export const fmtDayNum = (d: string) => pad(parts(plainDate(d), "UTC").d);
export const fmtFullDate = (d: string) => {
  if (!kk()) return dtf({ day: "numeric", month: "long", year: "numeric" }, "UTC").format(plainDate(d));
  const p = parts(plainDate(d), "UTC");
  return `${p.y} ж. ${p.d} ${KK_MONTH_LONG[p.m - 1]}`;
};

/** Hour of day (0–23) of a UTC timestamp in the active farm time zone. */
export function localHour(v: string | Date): number {
  return Number(parts(toDate(v), timeZone()).hh);
}

export function fmtAge(hours: number | null | undefined): string {
  if (hours === null || hours === undefined) return DASH;
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} min`;
  if (hours < 48) return `${fmt(hours, hours < 10 ? 1 : 0)} h`;
  return `${fmt(hours / 24, 0)} d`;
}

export const COMPASS = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
export const compass = (deg: number) => COMPASS[Math.round(((deg % 360) + 360) % 360 / 22.5) % 16];
