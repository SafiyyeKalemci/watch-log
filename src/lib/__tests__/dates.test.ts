import { describe, expect, it } from "vitest";
import { addDays, longDate, monthShort, todayIn, weekdayIndex } from "../dates";

describe("addDays", () => {
  it("moves across month and year boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDays("2028-03-01", -1)).toBe("2028-02-29"); // leap year
  });

  it("is not shifted by daylight saving time", () => {
    // Europe switches clocks on these days; we only ever count whole days in UTC
    expect(addDays("2026-03-28", 1)).toBe("2026-03-29");
    expect(addDays("2026-10-24", 2)).toBe("2026-10-26");
  });
});

describe("weekdayIndex", () => {
  it("starts the week on Monday", () => {
    expect(weekdayIndex("2026-12-07")).toBe(0); // Monday
    expect(weekdayIndex("2026-12-13")).toBe(6); // Sunday
  });
});

describe("Turkish labels", () => {
  it("formats months and long dates in Turkish", () => {
    expect(monthShort("2026-06-15")).toBe("Haz");
    expect(longDate("2026-12-08")).toBe("8 Aralık, Salı");
  });
});

describe("todayIn", () => {
  it("returns a YYYY-MM-DD date", () => {
    expect(todayIn("Europe/Istanbul")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
