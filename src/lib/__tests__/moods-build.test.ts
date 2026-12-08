import { describe, expect, it } from "vitest";
import { buildMoods, defaultMood, type MoodRow } from "../moods-build";
import type { MoodKey } from "../moods";

const series = { id: 2, type: "tv" as const, title: "Reply 1988", year: 2015, poster_path: null, genres: ["Dram", "Komedi"] };
const film = { id: 1, type: "movie" as const, title: "Her Şey Ortada", year: 2026, poster_path: null, genres: ["Belgesel"] };

let id = 0;
function row(titles: MoodRow["titles"], watched_at: string | null, mood: MoodKey | null, note: string | null = null): MoodRow {
  id++;
  return {
    id,
    title_id: titles.id,
    kind: titles.type === "tv" ? "episode" : "movie",
    season: titles.type === "tv" ? 1 : null,
    episode: titles.type === "tv" ? id : null,
    watched_at,
    mood,
    note,
    created_at: `${watched_at ?? "2026-01-01"}T20:00:00Z`,
    titles,
  };
}

// Newest first, as the query returns them
const rows: MoodRow[] = [
  row(series, "2026-12-07", "melancholy", "aile sahneleri yine ağlattı"),
  row(film, "2026-12-01", "uncanny", "Elizabeth'i hiç çözemedim"),
  row(series, "2026-11-30", "melancholy"),
  row(series, "2026-11-29", "joy"),
  row(film, "2025-11-25", "uncanny"),
  row(series, null, null),
];

const moods = buildMoods(rows);
const of = (key: MoodKey) => moods.find((m) => m.key === key)!;

describe("buildMoods", () => {
  it("returns all seven moods, empty ones included", () => {
    expect(moods).toHaveLength(7);
    expect(of("calm")).toMatchObject({ titleCount: 0, entryCount: 0, titles: [], notes: [] });
  });

  it("counts titles and entries per mood", () => {
    expect(of("melancholy")).toMatchObject({ titleCount: 1, entryCount: 2 });
    expect(of("uncanny")).toMatchObject({ titleCount: 1, entryCount: 2 });
  });

  it("shows how much of a series left the mood", () => {
    expect(of("melancholy").titles[0]).toMatchObject({ title: "Reply 1988", count: 2, total: 4 });
  });

  it("keeps the newest notes written with the mood", () => {
    expect(of("melancholy").notes.map((n) => n.note)).toEqual(["aile sahneleri yine ağlattı"]);
    expect(of("melancholy").notes[0].label).toBe("Reply 1988 · 1×1");
  });

  it("finds the month and genre the mood shows up in most", () => {
    expect(of("melancholy").topMonth).toBe("2026-12"); // first of the tied months, newest first
    expect(of("uncanny").topGenre).toBe("Belgesel");
  });

  it("opens on the mood with the most entries", () => {
    expect(defaultMood(moods)).toBe("melancholy");
    expect(defaultMood(buildMoods([]))).toBe("melancholy"); // first in the palette
  });
});
