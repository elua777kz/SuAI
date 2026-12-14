import { describe, expect, it } from "vitest";
import { niceExtent } from "../components/charts/timeAxis";

describe("niceExtent", () => {
  it("ignores missing values and pads the range", () => {
    const [lo, hi] = niceExtent([5, null, 7, undefined]);
    expect(lo).toBeLessThan(5);
    expect(hi).toBeGreaterThan(7);
  });
  it("respects floor and ceiling so scales stay honest", () => {
    const [lo, hi] = niceExtent([0, 100], 0.1, 0, 100);
    expect(lo).toBe(0);
    expect(hi).toBe(100);
  });
});

describe("timeTicks", () => {
  it("labels local midnight with the local calendar day, not the UTC day", async () => {
    const { setFormatContext } = await import("../lib/format");
    const { timeTicks } = await import("../components/charts/timeAxis");
    setFormatContext("en", "Asia/Almaty");
    // 5 days of hourly samples starting 2026-07-15T00:00+05:00 (= 07-14T19:00Z)
    const start = Date.UTC(2026, 6, 14, 19);
    const times = Array.from({ length: 24 * 5 }, (_, i) => new Date(start + i * 3_600_000));
    const ticks = timeTicks(times, 10);
    expect(ticks[0].i).toBe(0);
    expect(ticks[0].label).toContain("15");
  });
});
