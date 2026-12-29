import { describe, expect, it } from "vitest";
import {
  addMonths,
  buildMonth,
  buildYear,
  halfYear,
  monthDays,
  monthTitle,
  readPeriod,
  type SummaryEntry,
  type SummaryShow,
} from "../summary-build";

const TODAY = "2026-12-20";

let nextId = 1;
function film(watched_at: string, over: Partial<SummaryEntry> = {}): SummaryEntry {
  const id = nextId++;
  return {
    id,
    title_id: 100 + id,
    kind: "movie",
    season: null,
    watched_at,
    rating: null,
    mood: null,
    note: null,
    long_note: null,
    at_cinema: false,
    cinema_name: null,
    created_at: `${watched_at}T20:00:00Z`,
    titles: { title: `Film ${id}`, poster_path: null, type: "movie", genres: ["Dram"] },
    episodes: null,
    minutes: 120,
    ...over,
  };
}
function season(watched_at: string, n: number, over: Partial<SummaryEntry> = {}): SummaryEntry {
  return film(watched_at, {
    title_id: 1,
    kind: "season",
    season: n,
    episodes: 16,
    minutes: 1440,
    titles: { title: "Reply 1988", poster_path: null, type: "tv", genres: ["Komedi"] },
    ...over,
  });
}

describe("periods", () => {
  it("reads a month or a year from the URL", () => {
    expect(readPeriod("2026-12")).toEqual({ kind: "month", month: "2026-12" });
    expect(readPeriod("2026")).toEqual({ kind: "year", year: 2026 });
    expect(readPeriod("2026-13")).toBeNull();
    expect(readPeriod("abc")).toBeNull();
  });

  it("moves across years and lists every day", () => {
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2026-01", -1)).toBe("2025-12");
    expect(monthDays("2026-02")).toHaveLength(28);
    expect(monthDays("2028-02").at(-1)).toBe("2028-02-29");
    expect(monthTitle("2026-12").toLocaleLowerCase("tr-TR")).toBe("aralık 2026");
  });

  it("puts a month in its half of the year", () => {
    expect(halfYear("2026-12")).toEqual(["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"]);
    expect(halfYear("2026-06")[0]).toBe("2026-01");
  });
});

describe("buildMonth", () => {
  const entries = [
    film("2026-12-02", { at_cinema: true, mood: "warmth", note: "salon doluydu" }),
    season("2026-12-10", 1, { mood: "melancholy" }),
    season("2026-12-10", 2, { mood: "melancholy" }),
    film("2026-12-15", { mood: "melancholy" }),
  ];
  const m = buildMonth(entries, "2026-12", TODAY, "2026-03-01");

  it("puts films and series side by side", () => {
    expect(m.totals).toMatchObject({
      films: 2,
      cinema: 1,
      filmHours: 4,
      series: 1,
      seasons: 2,
      episodes: 32,
      seriesHours: 48,
      hours: 52,
      days: 3,
    });
  });

  it("lays out the calendar from Monday", () => {
    expect(m.days).toHaveLength(31);
    expect(m.offset).toBe(1); // 1 December 2026 is a Tuesday
    expect(m.days[9]).toMatchObject({ date: "2026-12-10", state: "mood", mood: "melancholy" });
    expect(m.days[25].state).toBe("future");
    expect(m.initialDay).toBe("2026-12-15");
  });

  it("lists what was finished, seasons together, newest first", () => {
    expect(m.finished.map((f) => f.label)).toEqual(["film", "1.–2. sezon", "sinemada"]);
  });

  it("shows the latest note and ranks moods", () => {
    expect(m.note).toMatchObject({ text: "salon doluydu" });
    expect(m.moods[0]).toMatchObject({ key: "melancholy", count: 3 });
  });

  it("stops the arrows at the first entry and at this month", () => {
    expect(m).toMatchObject({ soFar: true, prev: "2026-11", next: null });
    expect(buildMonth([], "2026-03", TODAY, "2026-03-01")).toMatchObject({ soFar: false, prev: null, next: "2026-04" });
    expect(buildMonth([], "2026-03", TODAY, null).prev).toBeNull();
  });
});

describe("buildYear", () => {
  const shows: SummaryShow[] = [
    { title_id: 1, status: "completed", rating: 9, finished_at: "2026-11-30", titles: { title: "Reply 1988", poster_path: null } },
    { title_id: 2, status: "completed", rating: 10, finished_at: "2025-05-01", titles: { title: "Eski dizi", poster_path: null } },
  ];
  const entries = [
    film("2026-01-03", { rating: 6, mood: "joy" }),
    film("2026-11-02", { rating: 8, at_cinema: true, mood: "uncanny" }),
    season("2026-11-20", 1, { mood: "melancholy" }),
    season("2026-11-30", 2, { mood: "melancholy" }),
  ];
  const y = buildYear(entries, 2026, TODAY, "2025-04-01", shows);

  it("adds up the year and says it isn't over", () => {
    expect(y.soFar).toBe(true);
    expect(y.totals).toMatchObject({ films: 2, cinema: 1, series: 1, seasons: 2, episodes: 32 });
  });

  it("colors each month by its most common mood", () => {
    expect(y.months).toHaveLength(12);
    expect(y.months[0]).toMatchObject({ mood: "joy", count: 1 });
    expect(y.months[10]).toMatchObject({ mood: "melancholy", count: 3 });
    expect(y.months[5]).toMatchObject({ mood: null, count: 0 });
    expect(y.busiestMonth?.toLocaleLowerCase("tr-TR")).toBe("kasım");
  });

  it("ranks films and series of this year only", () => {
    expect(y.topRated.map((r) => [r.title, r.rating])).toEqual([
      ["Reply 1988", 9],
      ["Film " + (nextId - 3), 8],
      ["Film " + (nextId - 4), 6],
    ]);
    expect(y.finishedSeries.map((s) => s.title)).toEqual(["Reply 1988"]);
  });

  it("keeps the small notes and the cinema tickets", () => {
    expect(y.topGenre).toBe("Dram"); // a tie keeps the first one seen
    expect(y.first?.date).toBe("2026-01-03");
    expect(y.tickets).toHaveLength(1);
    expect(y).toMatchObject({ prev: 2025, next: null, years: [2025, 2026] });
  });
});
