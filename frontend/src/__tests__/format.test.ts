import { beforeEach, describe, expect, it } from "vitest";
import { compass, DASH, fmt, fmtAge, fmtDateTime, fmtDay, fmtFullDate, fmtSigned, fmtWeekday, fmtTime, fmtVolume, localHour, pctChange, setFormatContext } from "../lib/format";

describe("format", () => {
  beforeEach(() => setFormatContext("en", "Asia/Almaty"));

  it("renders missing values as a dash, never as zero", () => {
    expect(fmt(null)).toBe(DASH);
    expect(fmt(undefined)).toBe(DASH);
    expect(fmt(Number.NaN)).toBe(DASH);
    expect(fmt(0)).toBe("0");
    expect(fmtVolume(null)).toBe(DASH);
  });

  it("keeps fixed decimals for tabular alignment", () => {
    expect(fmt(22.5, 1)).toBe("22.5");
    expect(fmt(22, 1)).toBe("22.0");
    expect(fmt(12345.6, 1)).toBe("12,345.6");
  });

  it("compacts large volumes", () => {
    expect(fmtVolume(7104)).toBe("7,104");
    expect(fmtVolume(86240)).toBe("86.2k");
    expect(fmtVolume(149299)).toBe("149k");
  });

  it("uses a true minus sign", () => {
    expect(fmtSigned(-2.34, 1)).toBe("−2.3");
    expect(fmtSigned(1.2, 1)).toBe("+1.2");
    expect(fmtSigned(0)).toBe("0");
  });

  it("returns null percentage change without a base", () => {
    expect(pctChange(5, 0)).toBeNull();
    expect(pctChange(150, 100)).toBe(50);
  });

  it("formats UTC timestamps in the farm time zone", () => {
    expect(fmtTime("2026-07-20T09:00:00Z")).toBe("14:00");
    expect(localHour("2026-07-20T09:00:00Z")).toBe(14);
    setFormatContext("en", "UTC");
    expect(fmtTime("2026-07-20T09:00:00Z")).toBe("09:00");
  });

  it("does not shift plain calendar dates", () => {
    setFormatContext("en", "Pacific/Honolulu");
    expect(fmtDay("2026-07-20")).toContain("20");
  });

  it("formats sensor age", () => {
    expect(fmtAge(0.02)).toBe("1 min");
    expect(fmtAge(5.33)).toBe("5.3 h");
    expect(fmtAge(49)).toBe("2 d");
    expect(fmtAge(null)).toBe(DASH);
  });

  it("maps wind direction to compass points", () => {
    expect(compass(0)).toBe("N");
    expect(compass(359)).toBe("N");
    expect(compass(90)).toBe("E");
    expect(compass(-45)).toBe("NW");
  });

  it("formats Kazakh dates without relying on browser ICU data", () => {
    setFormatContext("kk", "Asia/Almaty");
    expect(fmtDay("2026-07-20")).toBe("20 шіл");
    expect(fmtWeekday("2026-07-20")).toBe("дс");
    expect(fmtFullDate("2026-04-28")).toBe("2026 ж. 28 сәуір");
    expect(fmtDateTime("2026-07-20T09:00:00Z")).toBe("20 шіл, 14:00");
  });

  it("uses Kazakh number separators", () => {
    setFormatContext("kk", "Asia/Almaty");
    expect(fmt(12345.6, 1).replace(/\s/g, " ")).toBe("12 345,6");
  });
});
