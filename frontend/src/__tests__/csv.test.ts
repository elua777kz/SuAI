import { describe, expect, it } from "vitest";
import { toCsv } from "../lib/csv";

describe("toCsv", () => {
  it("writes a header and leaves missing values empty", () => {
    expect(toCsv([{ day: "2026-07-20", et0: 6.9, rain: null }])).toBe("day,et0,rain\n2026-07-20,6.9,");
  });
  it("quotes commas, quotes and newlines", () => {
    expect(toCsv([{ a: 'x,"y"\nz' }])).toBe('a\n"x,""y""\nz"');
  });
  it("returns empty string for no rows", () => {
    expect(toCsv([])).toBe("");
  });
});
