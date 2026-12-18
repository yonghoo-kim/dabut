import { describe, it, expect } from "vitest";
import { lunarDateLabel } from "./lunar-date";

describe("lunarDateLabel", () => {
  it("formats an ordinary day as lunar month.day", () => {
    // 2026-12-18 solar -> 2026 lunar 11월 10일 (verified against the library directly).
    expect(lunarDateLabel(new Date(2026, 11, 18))).toBe("11.10");
  });

  it("formats the first day of a lunar month as '음<월>월'", () => {
    // 2026-12-09 solar -> 2026 lunar 11월 1일.
    expect(lunarDateLabel(new Date(2026, 11, 9))).toBe("음11월");
  });

  it("returns null for a date outside the library's supported range", () => {
    expect(lunarDateLabel(new Date(900, 0, 1))).toBeNull();
  });
});
