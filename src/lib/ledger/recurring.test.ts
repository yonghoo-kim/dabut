import { describe, expect, it } from "vitest";
import { firstRecurringDueDate, recurringDueDate } from "./recurring";

describe("recurringDueDate", () => {
  it("clamps to the month's last day", () => {
    expect(recurringDueDate(2026, 2, 31)).toBe("2026-02-28");
    expect(recurringDueDate(2028, 2, 30)).toBe("2028-02-29");
    expect(recurringDueDate(2026, 4, 31)).toBe("2026-04-30");
    expect(recurringDueDate(2026, 1, 5)).toBe("2026-01-05");
  });
});

describe("firstRecurringDueDate", () => {
  it("uses this month when the day is today or later", () => {
    expect(firstRecurringDueDate({ year: 2026, month: 12, day: 2 }, 2)).toBe("2026-12-02");
    expect(firstRecurringDueDate({ year: 2026, month: 12, day: 2 }, 25)).toBe("2026-12-25");
  });
  it("rolls to next month (and year) when the day has passed", () => {
    expect(firstRecurringDueDate({ year: 2026, month: 12, day: 2 }, 1)).toBe("2027-01-01");
    expect(firstRecurringDueDate({ year: 2026, month: 1, day: 31 }, 30)).toBe("2026-02-28");
  });
});
