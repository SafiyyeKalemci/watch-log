import { describe, expect, it } from "vitest";
import { buildJournal, HEATMAP_WEEKS, hasMore, heatmapStart, type JournalEntry } from "../journal-build";
import type { MoodKey } from "../moods";

const TODAY = "2026-12-08"; // a Tuesday

let nextId = 1;
function entry(watched_at: string, over: Partial<JournalEntry> = {}): JournalEntry {
  const id = nextId++;
  return {
    id,
    title_id: 1,
    kind: "season",
    season: id,
    watched_at,
    rating: null,
    mood: null,
    note: null,
    long_note: null,
    at_cinema: false,
    cinema_name: null,
    created_at: `${watched_at}T20:00:0${id % 10}Z`,
    titles: { title: "Reply 1988", poster_path: null },
    episodes: 10,
    minutes: 600,
    ...over,
  };
}

const days = (j: ReturnType<typeof buildJournal>) => j.heatmap.flatMap((w) => w.days);
const day = (j: ReturnType<typeof buildJournal>, date: string) => days(j).find((d) => d.date === date)!;

describe("heatmap layout", () => {
  const journal = buildJournal([], TODAY, []);

  it("has 53 full weeks (about a year) starting on a Monday", () => {
    expect(journal.heatmap).toHaveLength(HEATMAP_WEEKS);
    expect(journal.heatmap.every((w) => w.days.length === 7)).toBe(true);
    expect(journal.heatmap[0].days[0].date).toBe(heatmapStart(TODAY));
    expect(heatmapStart(TODAY)).toBe("2025-12-08"); // a Monday, 52 weeks before this week's Monday
  });

  it("ends with the current week, later days marked as future", () => {
    const lastWeek = journal.heatmap.at(-1)!.days;
    expect(lastWeek[0].date).toBe("2026-12-07");
    expect(lastWeek[1]).toMatchObject({ date: TODAY, state: "empty" });
    expect(lastWeek.slice(2).every((d) => d.state === "future")).toBe(true);
  });

  it("labels a week only when its month changes", () => {
    const labels = journal.heatmap.map((w) => w.label).filter(Boolean);
    expect(labels).toEqual(["Ara", "Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"]);
  });

  it("drops the first month name when it would run into the next one", () => {
    // 30 Dec 2026: the map starts on 29 Dec 2025, a week before January
    const labels = buildJournal([], "2026-12-30", []).heatmap.map((w) => w.label);
    expect(labels[0]).toBe("");
    expect(labels[1]).toBe("Oca");
  });
});

describe("day colors", () => {
  it("uses the latest entry that has a mood", () => {
    const j = buildJournal(
      [
        entry("2026-12-05", { mood: "joy" }),
        entry("2026-12-05", { mood: "melancholy" }),
        entry("2026-12-05", { mood: null }),
      ],
      TODAY,
      [],
    );
    expect(day(j, "2026-12-05")).toMatchObject({ state: "mood", mood: "melancholy" });
    expect(day(j, "2026-12-05").entries).toHaveLength(3);
  });

  it("marks a day with entries but no mood as watched", () => {
    const j = buildJournal([entry("2026-12-05")], TODAY, []);
    expect(day(j, "2026-12-05")).toMatchObject({ state: "watched", mood: null });
  });
});

describe("stats", () => {
  it("counts days, films, seasons, their episodes and hours", () => {
    const j = buildJournal(
      [
        entry("2026-12-01"),
        entry("2026-12-02", { episodes: 16, minutes: 1440 }),
        entry("2026-12-03", { kind: "movie", season: null, episodes: null, minutes: 125 }),
        entry("2026-12-05", { episodes: null, minutes: null }), // TMDB unknown: counted, but adds no time
        entry("2026-12-05"),
      ],
      TODAY,
      [],
    );
    // 600 + 1440 + 125 + 600 = 2765 minutes, about 46 hours
    expect(j.stats).toEqual({
      days: 4,
      films: 1,
      cinema: 0,
      series: 1,
      seasons: 4,
      episodes: 36,
      filmHours: 2, // 125 minutes
      seriesHours: 44, // 2640 minutes
      hours: 46,
    });
  });
});

describe("seasons finished together", () => {
  it("show as one line in the recent list and the day panel", () => {
    const j = buildJournal(
      [entry("2026-12-07", { season: 1, mood: "joy" }), entry("2026-12-07", { season: 2, mood: "joy" })],
      TODAY,
      [],
    );
    expect(j.recent).toHaveLength(1);
    expect(j.recent[0].seasons).toEqual([1, 2]);
    expect(day(j, "2026-12-07").entries.map((e) => e.seasons)).toEqual([[1, 2]]);
    expect(day(j, "2026-12-07").tooltip).toContain("Reply 1988 (1.–2. sezon)");
  });
});

describe("month page", () => {
  it("only counts this month and ranks its moods", () => {
    const moods: MoodKey[] = ["uncanny", "uncanny", "calm"];
    const j = buildJournal(
      [entry("2026-11-30", { mood: "joy" }), ...moods.map((m, i) => entry(`2026-12-0${i + 1}`, { mood: m }))],
      TODAY,
      [],
    );
    // ICU versions differ on capitalisation; the page capitalises it anyway
    expect(j.month.name.toLocaleLowerCase("tr-TR")).toBe("aralık");
    expect(j.month.seasons).toBe(3);
    expect(j.month.days).toBe(3);
    expect(j.month.moods.map((m) => [m.key, m.count])).toEqual([
      ["uncanny", 2],
      ["calm", 1],
    ]);
  });
});

describe("recent entries and the opening day", () => {
  it("lists the last seven days, newest first", () => {
    const j = buildJournal([entry("2026-12-01"), entry("2026-12-02"), entry("2026-12-07")], TODAY, []);
    expect(j.recent.map((e) => e.watched_at)).toEqual(["2026-12-07", "2026-12-02"]);
  });

  it("opens on today when there is something today", () => {
    expect(buildJournal([entry("2026-12-02"), entry(TODAY)], TODAY, []).selectedDay).toBe(TODAY);
  });

  it("otherwise opens on the latest day with an entry", () => {
    expect(buildJournal([entry("2026-11-20"), entry("2026-12-02")], TODAY, []).selectedDay).toBe("2026-12-02");
  });

  it("opens on today when the journal is empty", () => {
    expect(buildJournal([], TODAY, []).selectedDay).toBe(TODAY);
  });
});

describe("hasMore", () => {
  it("is true for a long note or a short note too long to show whole", () => {
    expect(hasMore({ note: "kısa", long_note: null })).toBe(false);
    expect(hasMore({ note: null, long_note: "uzun bir yazı" })).toBe(true);
    expect(hasMore({ note: "a".repeat(141) })).toBe(true);
    expect(hasMore({ note: "a".repeat(140) })).toBe(false);
  });
});
